import { Matrix4, Object3D, Vector3 } from 'three'
import { bindPose } from '../../scene/pose-node'
import { caseModel } from './case'
import { stateForStep } from '../../engine/presets'
import { nextStep, isStepDone } from '../../engine/guide'
import { activeMistakes } from '../../engine/mistakes'
import { bootPost, matchesPostCondition } from '../__fixtures__/am5-post'
import { expect, it } from 'vitest'
import { am5Content as c } from './index'
import { applyAction, canLift, createInitialState } from '../../engine/apply'
import { eligibleStages } from '../../interaction/gesture'
import { targetPoses } from '../../engine/poses'
import { doAction as act, put, turns } from './cooler'
import { turnScrews } from './m2'
import type { Action, BuildState } from '../../engine/types'

const holes = ['F', 'J', 'M', 'C', 'L', 'A', 'G', 'K']
function run(state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return state
}
const loosenGlass = ['T', 'B'].flatMap(end => turns('glass.screw' + end, 1, 0))
const takeGlass = [...loosenGlass, act('case.glass.slide'), act('case.glass.tilt'), put('glassPanel', 'bench.glassDesk')]
const stageBoard = [...takeGlass, put('motherboard', 'case.tray')]
const seatBoard = [...stageBoard, act('case.board.push'), act('case.board.seat')]

it('interlocks the glass, staged board and eight independent screws in both directions', () => {
  const initial = createInitialState(c)
  let state = initial
  const deny = (action: Action, reason: string) =>
    expect(applyAction(c, state, action)).toMatchObject({ ok: false, reason, state })
  deny(put('motherboard', 'case.tray'), '先拆下玻璃侧板')
  deny(put('glassPanel', 'bench.glassDesk'), '先拧松两枚手拧螺丝，把侧板向机尾滑出并倾出')
  expect(applyAction(c, run(state, ...loosenGlass.slice(0, -1)), act('case.glass.slide')).ok).toBe(false)
  state = run(state, ...stageBoard)
  expect(state.flags['case.board.staged']).toBe(true)
  expect(targetPoses(c, state)['glassPanel:PIVOT_glass.panel'].rot).toEqual([{ axis: 'x', deg: 0 }])
  deny(put('mbScrews', 'mb.screws'), '先让主板落平在螺丝柱上')
  deny(put('glassPanel', 'case.side'), '先让主板落平在螺丝柱上')
  state = run(state, act('case.board.push'))
  deny(put('glassPanel', 'case.side'), '先让主板落平在螺丝柱上')
  deny(put('motherboard', 'desk.board'), '先把主板抬起并向机头拉出')
  state = run(state, act('case.board.seat'))
  expect(state.flags['case.board.seated']).toBe(true)
  deny(put('motherboard', 'desk.board'), '先把主板抬起并向机头拉出')
  state = run(state, put('mbScrews', 'mb.screws'))
  for (const hole of holes) {
    state = run(state, ...turns('mbScrew.' + hole, 1, 2))
    const stop = eligibleStages(c, state, 'HANDLE_mbScrew.' + hole, undefined, 'mbScrews').find(s => s.turn === 1)
    expect(stop?.action).toBeUndefined()
    expect(stop?.wrongHint).toBe('已固定，停手。继续用力可能压裂主板 PCB。')
    expect(stop?.sources).toContainEqual(expect.objectContaining({ id: 'asus.mbTighten' }))
  }
  expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: '先拧下主板螺丝' })
  deny(act('case.board.lift'), '先拧下主板螺丝')
  const loosen = holes.flatMap(h => turns('mbScrew.' + h, 1, 0))
  state = run(state, ...loosen.slice(0, -1))
  deny({ type: 'remove', part: 'mbScrews' }, '先把八颗螺丝都拧下来')
  state = run(state, loosen.at(-1)!, { type: 'remove', part: 'mbScrews' }, put('glassPanel', 'case.side'))
  deny(put('motherboard', 'desk.board'), '先拆下玻璃侧板')
  deny(act('case.board.lift'), '先拆下玻璃侧板')
  expect(state.flags['case.glass.tilted']).toBe(true)
  state = run(state, put('glassPanel', 'bench.glassDesk'), act('case.board.lift'), act('case.board.pull'),
    put('motherboard', 'desk.board'), put('glassPanel', 'case.side'),
    act('case.glass.flatten'), act('case.glass.close'), ...['B', 'T'].flatMap(end => turns('glass.screw' + end, 1, 2)))
  expect(state).toEqual(initial)
})

const trayHoles = [...holes, 'H', 'B', 'R', 'S']
const postHandle = 'HANDLE_standoff.body'
const postTurns = (state: BuildState, hole: string) =>
  [0, 1, 2, 3].filter(k => state.flags['case.hole.' + hole + '.turn' + k])

const fitBoard = [put('motherboard', 'case.tray'), act('case.board.push'), act('case.board.seat')]
const dropScrews = put('mbScrews', 'mb.screws')
const openCase = () => stateForStep(c, 's.boardIntoCase')
const uninstallPost = (hole: string): Action[] => [
  ...turns('case.hole.' + hole, 2, 1, 0), { type: 'remove', part: 'standoff.' + hole },
]

it('warns about a tight extra post under a mounted board and clears the warning after repair', () => {
  let state = run(openCase(), put('standoff.spare', 'case.hole.R'), ...turns('case.hole.R', 1, 2, 3))
  expect(activeMistakes(c, state)).toEqual([])
  expect(matchesPostCondition('post.extraStandoff', state)).toBe(false)
  state = run(state, ...fitBoard, dropScrews, ...holes.flatMap(h => turns('mbScrew.' + h, 1, 2)))
  expect(activeMistakes(c, state)).toMatchObject([{ id: 'case.extraStandoff', certainty: 'confirmed',
    hint: '板下有多余金属柱，可能碰到主板背面的引脚或焊点。' }])
  expect(bootPost(state, 's.epsCpu')).toMatchObject({ outcome: 'paused', fatal: { id: 'post.extraStandoff' } })
  state = run(state, ...holes.flatMap(h => turns('mbScrew.' + h, 1, 0)), { type: 'remove', part: 'mbScrews' },
    act('case.board.lift'), act('case.board.pull'), put('motherboard', 'desk.board'),
    ...turns('case.hole.R', 2, 1, 0), { type: 'remove', part: 'standoff.spare' }, ...fitBoard)
  expect(activeMistakes(c, state)).toEqual([])
  const post = bootPost(state, 's.epsCpu')
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('lets only the unsupported F screw spin freely and still passes POST', () => {
  const state = run(openCase(), ...uninstallPost('F'), ...fitBoard, dropScrews,
    ...holes.filter(h => h !== 'F').flatMap(h => turns('mbScrew.' + h, 1, 2)))
  for (const level of [0, 1, 2]) {
    expect(applyAction(c, state, act('mbScrew.F.to' + level))).toMatchObject({
      ok: false, reason: '空转：下面没有螺丝柱，拧不紧', state,
    })
  }
  expect(activeMistakes(c, state)).toMatchObject([{ id: 'case.missingStandoff', certainty: 'confirmed',
    hint: '这个孔下面没有螺丝柱。' }])
  const post = bootPost(state, 's.epsCpu')
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

function fitBoardOverLocator(hole: string) {
  const slot = 'case.hole.' + hole
  return run(openCase(), ...uninstallPost(hole), ...turns('case.hole.H', 2, 1, 0),
    put('standoff.H', slot), ...turns(slot, 1, 2, 3), put('standoff.spare', 'case.hole.H'),
    ...turns('case.hole.H', 1, 2, 3), ...fitBoard, dropScrews)
}

it.each(holes)('blocks every screw turn over a tight locator in %s while counting it as a support', hole => {
  const state = run(fitBoardOverLocator(hole), ...holes.filter(h => h !== hole).flatMap(h => turns('mbScrew.' + h, 1, 2)))
  expect(activeMistakes(c, state).map(rule => rule.id)).toEqual(['case.plainH', 'case.locatorElsewhere'])
  const post = bootPost(state, 's.epsCpu')
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
  const stages = eligibleStages(c, state, 'HANDLE_mbScrew.' + hole, undefined, 'mbScrews')
  expect(stages).toMatchObject([{ certainty: 'hint', live: [], wrongHint: '本演练的定位柱顶端无内牙。请将它移回中央 H 孔。' }])
  expect(stages[0].action).toBeUndefined()
  for (const level of [1, 2, 0]) {
    const result = applyAction(c, state, act('mbScrew.' + hole + '.to' + level))
    expect(result.ok).toBe(false)
    expect(result).toMatchObject({ reason: '本演练的定位柱顶端无内牙。请将它移回中央 H 孔。' })
    expect(result.state).toBe(state)
  }
})

it('lets an older build with screw turns recorded over the locator remove and repair the screw set', () => {
  const state = fitBoardOverLocator('F')
  Object.assign(state.flags, { 'mbScrew.F.turn0': false, 'mbScrew.F.turn2': true })
  const stillHeld = run(state, ...turns('mbScrew.J', 1))
  expect(canLift(c, stillHeld, 'mbScrews').ok).toBe(false)
  const repaired = run(stillHeld, ...turns('mbScrew.J', 0), { type: 'remove', part: 'mbScrews' },
    act('case.board.lift'), act('case.board.pull'), put('motherboard', 'desk.board'),
    ...turns('case.hole.H', 2, 1, 0), { type: 'remove', part: 'standoff.spare' },
    ...turns('case.hole.F', 2, 1, 0), put('standoff.H', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3),
    put('standoff.F', 'case.hole.F'), ...turns('case.hole.F', 1, 2, 3), ...fitBoard, dropScrews)
  expect(repaired.flags['mbScrew.F.turn0']).toBe(true)
  expect(run(repaired, ...turns('mbScrew.F', 1, 2)).flags['mbScrew.F.turn2']).toBe(true)
})

it('adds the H hint to both seating grips when H is empty and accepts a plain replacement there', () => {
  const emptyH = run(openCase(), ...uninstallPost('H'))
  const filledH = run(emptyH, put('standoff.spare', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3))
  expect(eligibleStages(c, filledH, postHandle, undefined, 'standoff.spare')).toMatchObject([{
    action: 'case.hole.H.to2', wrongHint: '这根螺丝柱已经拧紧。',
  }])
  for (const base of [emptyH, filledH]) {
    const state = run(base, ...fitBoard.slice(0, 2))
    for (const handle of ['HANDLE_mb.gripW', 'HANDLE_mb.gripE']) {
      const seats = eligibleStages(c, state, handle).filter(s => s.action === 'case.board.seat')
      expect(seats).toHaveLength(1)
      expect(seats[0].wrongHint).toContain(base === emptyH ? 'H 孔为空' : '普通柱支撑')
    }
    expect(run(state, act('case.board.seat')).flags['case.board.seated']).toBe(true)
  }
})

it('starts with nine tight posts, three empty holes and an ordinary spare', () => {
  const state = createInitialState(c)
  const posts = c.parts.filter(p => p.kind === 'standoff')
  expect(posts).toHaveLength(10)
  expect(posts.filter(p => !state.placements[p.id])).toMatchObject([{ id: 'standoff.spare', name: '螺丝柱', model: 'standoff' }])
  for (const hole of trayHoles) {
    const part = 'standoff.' + hole
    const slot = c.slots.find(s => s.id === 'case.hole.' + hole)!
    expect(slot.kind).toBe('standoff')
    expect(slot.acceptsPart).toBeUndefined()
    expect(c.oneHot).toContainEqual([0, 1, 2, 3].map(k => slot.id + '.turn' + k))
    if (['B', 'R', 'S'].includes(hole)) {
      expect(postTurns(state, hole)).toEqual([0])
      expect(Object.values(state.placements).some(p => p.slot === slot.id)).toBe(false)
      continue
    }
    expect(state.placements[part]).toEqual({ slot: 'case.hole.' + hole, rotation: 0 })
    expect(postTurns(state, hole)).toEqual([3])
    expect(posts.find(p => p.id === part)?.name).toBe(hole === 'H' ? '中央定位柱 H' : '螺丝柱')
  }
})

it('moves a post between holes and seats the board only after every mounted post is tight', () => {
  const part = 'standoff.F', original = 'case.hole.F', other = 'case.hole.B'
  const board = put('motherboard', 'case.tray')
  let state = run(createInitialState(c), ...takeGlass)
  expect(canLift(c, state, part)).toEqual({ ok: false, reason: '先把螺丝柱拧下来' })
  state = run(state, ...turns(original, 2, 1, 0))
  expect(eligibleStages(c, state, postHandle, undefined, part)).toMatchObject([{ action: original + '.to1', dragOff: true }])
  state = run(state, { type: 'remove', part })
  expect(postTurns(state, 'F')).toEqual([0])
  expect(applyAction(c, state, board).ok).toBe(true)
  state = run(state, put(part, other))
  for (const k of [0, 1, 2]) {
    expect(postTurns(state, 'B')).toEqual([k])
    expect(applyAction(c, state, board)).toMatchObject({ ok: false, state, reason: '先把这根螺丝柱拧紧或拧下' })
    const stage = eligibleStages(c, state, postHandle, undefined, part).find(s => s.turn === 1)!
    expect(stage.action).toBe(other + '.to' + (k + 1))
    expect(stage.label).toBe('自备的 5 mm 或 3/16 英寸六角扳手或套筒')
    const pose = targetPoses(c, state)[part + ':' + stage.live[0].node]
    expect(pose).toEqual(stage.live[0].from)
    expect(pose.pos![1]).toBeCloseTo((3 - k) * 0.00079375, 9)
    state = run(state, act(stage.action!))
  }
  expect(run(state, board).placements.motherboard.slot).toBe('case.tray')
  state = run(state, ...turns(other, 2, 1, 0), put(part, original), put('standoff.spare', other))
  expect(postTurns(state, 'B')).toEqual([0])
  expect(postTurns(state, 'F')).toEqual([0])
  expect(eligibleStages(c, state, postHandle, undefined, 'standoff.spare')).toMatchObject([{ action: other + '.to1' }])
})

it('gives the covering part as the reason for placing, removing and turning posts', () => {
  const removeBoard = '先把主板从机箱里拿出来'
  for (const [actions, reason] of [
    [[], '先拆下玻璃侧板'], [stageBoard, removeBoard], [[...stageBoard, act('case.board.push')], removeBoard],
    [seatBoard, removeBoard], [[...seatBoard, put('glassPanel', 'case.side')], removeBoard],
  ] as const) {
    const state = run(createInitialState(c), ...actions)
    const deny = (action: Action) => expect(applyAction(c, state, action)).toMatchObject({ ok: false, reason, state })
    for (const hole of trayHoles) {
      const slot = 'case.hole.' + hole
      deny(act(slot + '.to2'))
      deny(put('standoff.spare', slot))
      const owner = Object.keys(state.placements).find(part => state.placements[part].slot === slot)
      if (owner) {
        deny({ type: 'remove', part: owner })
        expect(eligibleStages(c, state, postHandle, undefined, owner).some(s => s.action)).toBe(false)
      }
    }
  }
})

it.each(['m2.heatsink', 'mb.cooler.hookN', 'mb.cooler.hookS'])('moves %s between the case and the same desk position', id => {
  const isM2 = id === 'm2.heatsink'
  const loosen = isM2 ? turnScrews(-1) : ['E', 'W'].flatMap(side => turns(id + '.screw' + side, 1, 0))
  const handle = isM2 ? 'HANDLE_mb.m2_1.heatsink' : 'HANDLE_' + id
  let state = run(createInitialState(c), ...seatBoard, ...loosen)
  let desk = run(createInitialState(c), ...loosen)
  const root = new Object3D(), pivot = new Object3D()
  root.add(pivot)
  const pose = bindPose(pivot, { root, homeWorld: new Matrix4() })
  const seatedOrigin = new Vector3(...caseModel.position).add(new Vector3(...caseModel.trayOrigin))
  const point = () => pivot.getWorldPosition(new Vector3())
  for (const move of ['lift', 'return']) {
    const action = id + '.' + move
    const stages = eligibleStages(c, state, handle, undefined, 'motherboard').filter(s => s.action === action)
    expect(stages).toHaveLength(1)
    const [stage] = stages
    expect(stage.id).toBe(action + '.inCase')
    expect(stage.live[0].via).toHaveLength(2)
    expect(stage.live[0].via!.every(p => p.pos![1] > 0.215)).toBe(true)
    const [original] = eligibleStages(c, desk, handle, undefined, 'motherboard').filter(s => s.action === action)
    const track = stage.live[0], deskTrack = original.live[0]
    root.position.set(0, 0, 0)
    pose.setTarget(move === 'lift' ? deskTrack.to : deskTrack.from, true)
    const deskEndpoint = point()
    root.position.copy(seatedOrigin)
    pose.setTarget(track.from, true)
    const start = point()
    const axis = new Vector3(...stage.axis).transformDirection(pivot.matrixWorld)
    pose.setTarget(track.to, true)
    const end = point()
    expect((move === 'lift' ? end : start).distanceTo(deskEndpoint)).toBeLessThanOrEqual(1e-6)
    expect(axis.dot(end.sub(start).normalize())).toBeCloseTo(1, 6)
    state = run(state, act(action))
    desk = run(desk, act(action))
  }
})

it('replays the case, PSU, motherboard and GPU steps up to the first front-panel cable', () => {
  const ids = ['s.casePanelScrews', 's.casePanelOff', 's.psuBracketScrews', 's.psuBracketOff', 's.psuBracketOn',
    's.psuScrews', 's.epsPsu', 's.atx24Psu', 's.pciePsu', 's.psuInsert', 's.psuBracketLock', 's.boardIntoCase', 's.boardSeat', 's.mbScrewsPlace', 's.mbScrewsTighten', 's.epsCpu', 's.atx24Mb',
    's.pciScrews', 's.pciCovers', 's.gpuSeat', 's.gpuScrews', 's.pcieGpu']
  const steps = c.steps.slice(c.steps.findIndex(s => s.id === 's.coolerPlug') + 1, c.steps.findIndex(s => s.id === 's.fpPwr'))
  expect(steps.map(s => s.id)).toEqual(ids)
  let state = stateForStep(c, ids[0])
  for (const [i, step] of steps.entries()) {
    const previous = step.id === 's.psuInsert' ? 's.psuScrews' : ids[i - 1] ?? 's.coolerClips'
    const preconnect = { 's.epsCpu': 's.epsPsu', 's.atx24Mb': 's.atx24Psu', 's.pcieGpu': 's.pciePsu' }[step.id]
    expect(step.after).toEqual(preconnect ? [previous, preconnect] : [previous])
    expect(step.framing).toBe(preconnect || step.id === 's.gpuSeat' ? 'board' : 'case')
    expect(step.sources.length).toBeGreaterThan(0)
    expect(stateForStep(c, step.id)).toEqual(state)
    expect(nextStep(c, state)?.id).toBe(step.id)
    state = run(state, ...step.solution)
    expect(isStepDone(step, state)).toBe(true)
  }
  expect(nextStep(c, state)?.id).toBe('s.fpPwr')
  expect(stateForStep(c, 's.fpPwr')).toEqual(state)
  expect(state.placements).toMatchObject({ psu: { slot: 'case.psu', rotation: 0 }, psuBracket: { slot: 'psu.bracket' },
    psuScrews: { slot: 'psu.screws' }, motherboard: { slot: 'case.tray' } })
  expect(state.flags).toMatchObject({ 'case.psu.inserted': true, 'psuBracket.thumbT.turn2': true,
    'psuBracket.thumbB.turn2': true, 'case.board.seated': true })
})

it('区分 North 的八颗固定螺丝与单台样机的中央凸头', () => {
  for (const id of ['case.emptyH', 'case.plainH', 'case.locatorElsewhere']) {
    const rule = c.mistakes.find(mistake => mistake.id === id)
    expect(rule?.certainty).toBe('hint')
    expect(rule?.sources.map(ref => ref.id)).toContain('community.northLocator')
  }
})
