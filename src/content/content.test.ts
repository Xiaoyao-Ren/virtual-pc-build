import { gpuPlacements } from './am5/gpu'
import { gpuInitialFlags, powerInitialFlags } from './am5/flags'
import { caseFlagGroups, casePlacements } from './am5/case'
import baselineSteps from './__fixtures__/am5-steps-f852c9e.json'
import { anchored } from '../engine/__fixtures__/anchored'
import { removeCooler } from './am5/cooler'
import { coolerSteps } from './am5/steps'
import { describe, expect, it } from 'vitest'
import { applyAction, assemblyLockReason, createInitialState } from '../engine/apply'
import { screwContent } from '../engine/__fixtures__/screw'
import { evalCond } from '../engine/cond'
import { handleNode } from '../engine/handles'
import { releaseActions } from '../engine/holds'
import { targetPoses } from '../engine/poses'
import { eligibleStages, pickStage } from '../interaction/gesture'
import { trackPose } from '../interaction/pose-math'
import { startTracks } from '../scene/gesture-session'
import { isStepDone, nextStep } from '../engine/guide'
import { activeMistakes } from '../engine/mistakes'
import { bootPost, matchesPostCondition } from './__fixtures__/am5-post'
import { evaluatePost } from '../engine/post'
import { completeState, demoState, stateForStep } from '../engine/presets'
import type { Action, BuildState, Content } from '../engine/types'
import { am5Content } from './am5'
import { makeDimmInteractions, openDimmLatches } from './am5/dimm-interactions'
import { dimmInitialFlags, dimmNames, dimmSlot, type DimmName } from './am5/flags'
import { dimmLiftNode, leverHingeNode, leverOut, leverReleased, leverSwingNode, plateFlat, plateHingeNode,
  plateResting, plateRestingBare } from './am5/poses'
import { latchEnds, makeDimmSlot } from './am5/slots'
import { validateContent } from './validate'

it('requires positive whole turn distances', () => {
  const c = structuredClone(screwContent)
  const stage = c.gestures[0]
  for (const distance of [0.5, 0, -1, Infinity]) {
    stage.distance = distance
    expect(validateContent(c).join('\n')).toContain(stage.id + '.distance')
  }
  stage.distance = 2
  expect(validateContent(c)).toEqual([])
})

it('permits switching gesture modes on one handle only across mutually exclusive conditions', () => {
  const c = structuredClone(screwContent)
  c.steps = [] // turn1 is reachable by hand, outside the guide solution replay.
  c.gestures = [c.gestures[0], { ...c.gestures[2], turn: undefined }]
  expect(validateContent(c)).toEqual([])
  c.gestures[0].when = { any: [c.gestures[0].when, c.gestures[1].when] }
  const issues = validateContent(c).join('\n')
  expect(issues).toContain(c.gestures[0].id)
  expect(issues).toContain(c.gestures[1].id)
})

it('checks mixed gesture guards against slot occupancy and exclusive placement', () => {
  const c = structuredClone(screwContent)
  c.parts.push({ id: 'insert', kind: 'insert', model: 'insert', name: '插件', slotKinds: ['socket'] })
  c.slots = ['left', 'right'].map(id => ({ id, host: 'board', kind: 'socket' }))
  const [turn, pull] = c.gestures
  c.gestures = [turn, pull]
  delete pull.turn
  turn.when = { placed: 'insert', in: 'left' }
  pull.when = { any: [{ occupied: 'right' }, { not: { occupied: 'left' } }] }
  expect(validateContent(c)).toEqual([])
  pull.when = { occupied: 'left' }
  expect(validateContent(c).join('\n')).toContain(pull.id)
})

it('preserves every pre-bench step entry with the motherboard mounted at home', () => {
  for (const [step, expected] of Object.entries(baselineSteps)) {
    const { placements: { motherboard, ...placements }, flags } = stateForStep(am5Content, step)
    expect(motherboard, step).toEqual({ slot: 'desk.board', rotation: 0 })
    expect(placements, step).toEqual({ ...casePlacements, ...gpuPlacements, ...expected.placements })
    expect(flags, step).toEqual(Object.assign({}, am5Content.initialFlags, ...caseFlagGroups, gpuInitialFlags, powerInitialFlags, expected.flags))
  }
})

it('only matches anchored guards in a slot, including a different compatible mount', () => {
  const c = structuredClone(screwContent)
  c.parts.push(...anchored.parts.filter(part => part.id !== 'board'))
  c.parts[0] = { ...anchored.parts[1] }
  c.slots = structuredClone(anchored.slots)
  c.initialPlacements = structuredClone(anchored.initialPlacements)
  const [turn, pull] = c.gestures
  c.gestures = [turn, pull]
  delete pull.turn
  turn.when = { all: [] }
  pull.when = { not: { placed: 'board' } }
  expect(validateContent(c)).toEqual([])
  pull.when = { all: [{ occupied: 'root.b' }, { not: { occupied: 'root.a' } }] }
  expect(validateContent(c).join('\n')).toContain(pull.id)
})

it.each(['missing', 'undefined'] as const)('reports invalid anchored placements (%s) with mixed gestures', invalid => {
  const c = structuredClone(am5Content)
  const turn = c.gestures.find(stage => stage.turn)!
  c.gestures.push({ ...turn, id: 'test.linear', turn: undefined, when: { placed: 'motherboard' } })
  if (invalid === 'missing') delete c.initialPlacements!.motherboard
  else Object.assign(c.initialPlacements!, { motherboard: undefined })
  expect(validateContent(c).some(issue => issue.includes('motherboard') && issue.includes('初始'))).toBe(true)
})

it.each(['acceptsPart', 'validRotation', 'rotations', 'absent host'])('reports an undecodable initial state for %s', field => {
  const c = structuredClone(anchored)
  if (field === 'acceptsPart') c.slots[0].acceptsPart = 'chip'
  if (field === 'validRotation') c.slots[0].validRotation = 90
  if (field === 'rotations') c.parts[1].rotations = [180]
  if (field === 'absent host') c.slots[0].host = 'chip'
  expect(validateContent(c).join('\n')).toContain('初始状态')
})

function replay(c: Content, state: BuildState, actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + '：' + result.reason)
    state = result.state
  }
  return state
}

function checkContent(c: Content) {
  it('resolves every ID, condition, action, pose rule and citation', () => {
    expect(validateContent(c)).toEqual([])
  })

  // A stick resting in the open socket is the normal interval before pressing the stick home.
  const allowedTransientAtStepEntry = new Set(['ram.unseated'])
  for (const step of c.steps) {
    it(`enters ${step.id} without unexpected mistake notices`, () => {
      const mistakes = activeMistakes(c, stateForStep(c, step.id))
      expect(mistakes.map(m => m.id).filter(id => !allowedTransientAtStepEntry.has(id))).toEqual([])
    })
    it(`reaches ${step.id} from its entry preset`, () => {
      const start = stateForStep(c, step.id)
      expect(nextStep(c, start)?.id).toBe(step.id)
      expect(isStepDone(step, replay(c, start, step.solution))).toBe(true)
    })
  }
  it('completes every step without mistakes or POST warnings', () => {
    const state = completeState(c)
    expect(nextStep(c, state)?.id).toBe(c.power?.completeBefore)
    expect(activeMistakes(c, state)).toEqual([])
    const post = bootPost(state)
    expect(post.outcome).toBe('ok')
    expect(post.warnings).toEqual([])
  })
  it('enables at most one click action per click handle at every step entry and at completion', () => {
    const dragHandles = new Set(c.gestures.map(stage => stage.handle))
    const nodes = new Set(c.actions.map(handleNode).filter((node): node is string => node !== null && !dragHandles.has(node)))
    const states = [...c.steps.map(step => stateForStep(c, step.id)), completeState(c)]
    for (const state of states) {
      for (const node of nodes) {
        const enabled = c.actions.filter(a => handleNode(a) === node && (!a.requires || evalCond(a.requires, state)))
        expect(enabled.length, node).toBeLessThanOrEqual(1)
      }
    }
  })
  function solutionStates() {
    const states = [completeState(c)]
    for (const step of c.steps) {
      let state = stateForStep(c, step.id)
      states.push(state)
      for (const action of step.solution) {
        state = replay(c, state, [action])
        states.push(state)
      }
    }
    return states
  }
  it('can commit every eligible gesture at each entry, solution action and completion', () => {
    for (const state of solutionStates()) {
      for (const stage of c.gestures) {
        if (stage.action && evalCond(stage.when, state) && !assemblyLockReason(c, state, { type: 'do', action: stage.action })) {
          expect(applyAction(c, state, { type: 'do', action: stage.action }).ok, stage.id).toBe(true)
        }
      }
    }
  })
  it('separates simultaneous directions on each physical handle and region by at least 90 degrees', () => {
    // With the panel slid or the carrier pushed, either continue or reverse the preceding move.
    const perpendicularPairs = new Set([
      'case.glass.close / case.glass.tilt',
      'case.board.pull / case.board.seat',
      'case.board.pull.HANDLE_mb.gripE / case.board.seat.HANDLE_mb.gripE',
    ])
    const observed = new Set<string>()
    for (const state of solutionStates()) {
      const eligible = c.gestures.filter(stage => evalCond(stage.when, state))
      for (const [index, a] of eligible.entries()) {
        for (const b of eligible.slice(index + 1)) {
          if (a.part !== b.part || a.handle !== b.handle || (a.region && b.region && a.region !== b.region)) continue
          if (a.turn && b.turn) {
            expect(a.turn, a.id + ' / ' + b.id).toBe(-b.turn)
            continue
          }
          const dot = a.axis.reduce((sum, component, i) => sum + component * b.axis[i], 0)
          const pair = [a.id, b.id].sort().join(' / ')
          if (perpendicularPairs.has(pair)) {
            expect(dot, pair).toBe(0)
            observed.add(pair)
          } else expect(dot, pair).toBeLessThan(0)
        }
      }
    }
    expect(observed).toEqual(perpendicularPairs)
  })
  for (const mistake of c.mistakes) {
    it(`reproduces mistake ${mistake.id}`, () => {
      expect(activeMistakes(c, demoState(c, mistake.demo))).toContainEqual(mistake)
    })
  }
  for (const rule of c.postRules) {
    it(`reproduces POST rule ${rule.id}`, () => {
      const result = evaluatePost(c, demoState(c, rule.demo))
      if (rule.severity === 'fatal') expect([result.fatal, ...result.checks ?? []]).toContain(rule)
      else expect(result.warnings.map(warning => warning.id)).toContain(rule.id)
    })
  }
}

describe('AM5 content', () => checkContent(am5Content))

it('reports missing reasons for placing, removing and operating a handle', () => {
  const c = structuredClone(am5Content)
  const slot = c.slots.find(slot => slot.requires && slot.removeRequires)!
  const action = c.actions.find(action => action.requires)!
  delete slot.blockedReason
  slot.removeBlockedReason = ' '
  delete action.blockedReason
  const issues = validateContent(c)
  for (const [id, field] of [[slot.id, 'blockedReason'], [slot.id, 'removeBlockedReason'], [action.id, 'blockedReason']]) {
    expect(issues.some(issue => issue.includes(id) && issue.includes(field))).toBe(true)
  }
})

it('reports broken references in nested conditions, replay data, hosts, pose rules and citations', () => {
  const c = structuredClone(am5Content)
  c.sources.push(c.sources[0])
  c.actions[0].host = 'bad-host'
  c.slots[0].removeRequires = { not: { any: [{ placed: 'bad-part', in: ['bad-slot'] }, { flag: 'bad-flag', is: true }] } }
  c.steps[0].solution = [{ type: 'do', action: 'bad-action' }]
  c.steps[0].after = ['bad-step']
  c.postRules[0].demo = { base: 'bad-base', actions: [{ type: 'remove', part: 'bad-demo-part' }] }
  c.mistakes[0].demo.actions.push({ type: 'place', part: 'bad-place-part', slot: 'bad-place-slot', rotation: 0 })
  c.poses.push({ part: 'bad-pose-part', node: 'PIVOT_test', rules: [
    { when: { flag: 'bad-pose-flag', is: true }, pose: {} },
    { when: { all: [] }, pose: {} },
  ] })
  c.mistakes[0].sources = []
  c.actions[0].sources = [{ id: 'bad-citation' }]
  const report = validateContent(c).join('\n')
  for (const id of [c.sources[0].id, 'bad-host', 'bad-part', 'bad-slot', 'bad-flag', 'bad-action', 'bad-step',
    'bad-base', 'bad-demo-part', 'bad-place-part', 'bad-place-slot', 'bad-pose-part', 'bad-pose-flag', c.mistakes[0].id, 'bad-citation']) {
    expect(report).toContain(id)
  }
})

const c = am5Content
const lever = 'HANDLE_mb.socket.lever'
const plate = 'HANDLE_mb.socket.plate'
const act = (action: string): Action => ({ type: 'do', action })
const seatCpu: Action = { type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 }

function drag(state: BuildState, handle: string, expected: string) {
  const stage = pickStage(c, state, handle)
  expect([expected, expected + '.bare']).toContain(stage?.id)
  expect(stage?.action).toBe(expected)
  const end = replay(c, state, [act(expected)])
  const poses = targetPoses(c, end)
  for (const track of stage!.live) expect(track.to).toEqual(poses[stage!.part + ':' + track.node])
  return end
}

function openSocket(state: BuildState) {
  state = drag(state, lever, 'lever.press')
  expect(releaseActions(c, state)).toEqual(['lever.release.toLocked'])
  state = drag(state, lever, 'lever.unhook')
  expect(releaseActions(c, state)).toEqual([])
  state = drag(state, lever, 'lever.raise')
  return drag(state, plate, 'plate.open')
}

it('requires a press, outward unhook and raise before the load plate can open', () => {
  const initial = createInitialState(c)
  for (const id of ['lever.raise', 'lever.unhook', 'plate.open', 'lever.tuck']) {
    expect(applyAction(c, initial, act(id)).ok).toBe(false)
  }
  const pressed = drag(initial, lever, 'lever.press')
  expect(replay(c, pressed, releaseActions(c, pressed).map(act))).toEqual(initial)
  expect(applyAction(c, pressed, act('lever.raise')).ok).toBe(false)
  expect(applyAction(c, initial, seatCpu).ok).toBe(false)
  const open = openSocket(initial)
  expect(isStepDone(c.steps.find(s => s.id === 's.openPlate')!, open)).toBe(true)
  const rotated = applyAction(c, open, { ...seatCpu, rotation: 90 })
  expect(rotated.ok).toBe(false)
  if (!rotated.ok) expect(rotated.reason).toMatch(/豁口.*凸起.*三角/)
})

it('rests the loaded plate on the CPU and flattens it only in the last 30% of the push', () => {
  const open = openSocket(createInitialState(c))
  const loaded = replay(c, open, [seatCpu])
  expect(applyAction(c, loaded, act('lever.pushDown.flatten')).ok).toBe(false)
  const resting = drag(loaded, plate, 'plate.closeOnCpu')
  const flatten = pickStage(c, resting, lever)!
  const track = flatten.live.find(track => track.node === 'PIVOT_mb.socket.plateOpen')!
  const key = 'motherboard:' + track.node
  expect(flatten).toMatchObject({ id: 'lever.pushDown.flatten', resistance: 2 })
  expect(track.range).toEqual([0.7, 1])
  expect(resting.flags['mb.socket.plate.resting']).toBe(true)
  const angle = targetPoses(c, resting)[key].rot![0].deg
  expect(angle).toBeLessThan(0)
  expect(angle).toBeGreaterThan(targetPoses(c, open)[key].rot![0].deg)
  expect(trackPose(track, 0.7)).toEqual(targetPoses(c, resting)[key])
  expect(trackPose(track, 0.85).rot![0].deg).toBeCloseTo(angle / 2)
  const down = drag(resting, lever, 'lever.pushDown.flatten')
  expect(trackPose(track, 1)).toEqual(targetPoses(c, down)[key])
  expect(down.flags).toMatchObject({ 'mb.socket.lever.down': true, 'mb.socket.plate.flat': true, 'mb.socket.coverRaised': false })
  expect(releaseActions(c, down)).toEqual(['lever.release.toResting'])
  const released = replay(c, down, releaseActions(c, down).map(act))
  expect(released.flags).toMatchObject({ 'mb.socket.lever.sprung': true, 'mb.socket.plate.resting': true,
    'mb.socket.coverRaised': false, 'mb.socket.coverStored': false })
  expect(targetPoses(c, released)[key]).toEqual(targetPoses(c, resting)[key])
  expect(activeMistakes(c, released).map(m => m.id)).toContain('cpu.leverLoose')
  const eligible = c.gestures.filter(stage => stage.handle === lever && evalCond(stage.when, released))
  expect(eligible.map(stage => stage.action).sort()).toEqual(['lever.pushDown.retry', 'lever.raise'])
  const retried = replay(c, released, [act('lever.pushDown.retry')])
  expect(retried).toEqual(down)
  expect(drag(retried, lever, 'lever.tuck.popCover').flags['mb.socket.coverRaised']).toBe(true)
})

it('正常重新打开压杆不提示压杆没扣住，压到底松手才提示', () => {
  for (const base of [replay(c, stateForStep(c, 's.glassOn'), removeCooler), stateForStep(c, 's.storeCover')]) {
    let state = base
    for (const id of ['lever.press', 'lever.unhook', 'lever.raise']) {
      state = replay(c, state, [act(id)])
      expect(activeMistakes(c, state).map(m => m.id)).not.toContain('cpu.leverLoose')
    }
  }
  const loose = demoState(c, c.mistakes.find(m => m.id === 'cpu.leverLoose')!.demo)
  expect(loose.flags['mb.socket.lever.sprung']).toBe(true)
  expect(activeMistakes(c, loose).map(m => m.id)).toContain('cpu.leverLoose')
  const poses = targetPoses(c, loose)
  expect(poses['motherboard:' + leverHingeNode]).toEqual(leverReleased)
  expect(poses['motherboard:' + leverSwingNode]).toEqual(leverOut)
})

it.each([
  ['已收盖', 'complete', plateRestingBare], ['已弹盖待收', 's.storeCover', plateRestingBare],
] as const)('%s时，合板、松手回弹与重新下压的轨道衔接当前接触角', (_label, base, restPose) => {
  const opened = openSocket(base === 'complete' ? replay(c, stateForStep(c, 's.glassOn'), removeCooler) : stateForStep(c, base))
  const key = 'motherboard:' + plateHingeNode
  expect(eligibleStages(c, opened, plate).map(stage => stage.action)).toEqual(['plate.closeOnCpu'])
  const resting = drag(opened, plate, 'plate.closeOnCpu')
  expect(targetPoses(c, resting)[key]).toEqual(restPose)

  function pressFromRest(state: BuildState, action: string) {
    const stages = eligibleStages(c, state, lever).filter(stage => stage.action === action)
    expect(stages).toHaveLength(1)
    const track = startTracks(stages[0], targetPoses(c, state)).find(track => track.key === key)!
    expect(track.from).toEqual(restPose)
    const [start, end] = track.range ?? [0, 1]
    expect(trackPose(track, start)).toEqual(restPose)
    expect(trackPose(track, (start + end) / 2).rot![0].deg).toBeCloseTo(restPose.rot![0].deg / 2)
    expect(trackPose(track, end)).toEqual(plateFlat)
    return replay(c, state, [act(action)])
  }
  const down = pressFromRest(resting, 'lever.pushDown.flatten')
  const sprung = replay(c, down, releaseActions(c, down).map(act))
  expect(sprung.flags).toMatchObject({ 'mb.socket.lever.sprung': true, 'mb.socket.plate.resting': true })
  expect(targetPoses(c, sprung)[key]).toEqual(restPose)
  expect(pressFromRest(sprung, 'lever.pushDown.retry')).toEqual(down)
})

it('保护盖弹出后直接重新合板，手势终点和静止角都使用无盖角', () => {
  const loaded = stateForStep(c, 's.closePlate')
  const key = 'motherboard:' + plateHingeNode
  expect(eligibleStages(c, loaded, plate).map(stage => stage.id)).toEqual(['plate.closeOnCpu'])
  const covered = drag(loaded, plate, 'plate.closeOnCpu')
  expect(targetPoses(c, covered)[key]).toEqual(plateResting)
  const down = drag(covered, lever, 'lever.pushDown.flatten')
  const popped = drag(down, lever, 'lever.tuck.popCover')
  const reopened = openSocket(popped)
  expect(reopened.flags).toMatchObject({ 'mb.socket.coverRaised': true, 'mb.socket.coverStored': false })
  expect(eligibleStages(c, reopened, plate).map(stage => stage.id)).toEqual(['plate.closeOnCpu.bare'])
  const bare = drag(reopened, plate, 'plate.closeOnCpu')
  expect(targetPoses(c, bare)[key]).toEqual(plateRestingBare)
})

it('directs the moving handles toward or away from the board at their actual starting angles', () => {
  const stage = (id: string) => c.gestures.find(stage => stage.id === id)!
  // Rotation about the lever's outer (Y) pivot does not change the vertical component.
  function vertical(id: string, state: BuildState) {
    const { axis: [, y, z], handle } = stage(id)
    const hinge = handle === lever ? 'PIVOT_mb.socket.leverOpen' : 'PIVOT_mb.socket.plateOpen'
    const rotation = targetPoses(c, state)['motherboard:' + hinge].rot![0]
    expect(rotation.axis).toBe('x')
    const radians = rotation.deg * Math.PI / 180
    return y * Math.cos(radians) - z * Math.sin(radians)
  }
  const locked = createInitialState(c)
  const released = replay(c, locked, ['lever.press', 'lever.unhook'].map(act))
  const raised = replay(c, released, [act('lever.raise')])
  const opened = replay(c, raised, [act('plate.open')])
  expect(vertical('lever.press', locked)).toBeLessThan(0)
  expect(stage('lever.unhook').axis[0]).toBeGreaterThan(0)
  expect(stage('lever.tuck').axis[0]).toBeLessThan(0)
  expect(vertical('lever.raise', released)).toBeGreaterThan(0)
  for (const state of [released, raised]) expect(vertical('lever.pushDown', state)).toBeLessThan(0)
  expect(vertical('plate.open', raised)).toBeGreaterThan(0)
  expect(vertical('plate.closeOnCpu', opened)).toBeLessThan(0)
})

it('retains the cover when locking an empty socket and keeps a stored cover off during rework', () => {
  const open = openSocket(createInitialState(c))
  const flat = drag(open, plate, 'plate.closeEmpty')
  expect(flat.flags['mb.socket.plate.flat']).toBe(true)
  const down = drag(flat, lever, 'lever.pushDown')
  const sprung = replay(c, down, releaseActions(c, down).map(act))
  expect(sprung.flags).toMatchObject({ 'mb.socket.lever.sprung': true, 'mb.socket.plate.flat': true })
  expect(activeMistakes(c, sprung).map(m => m.id)).not.toContain('cpu.leverLoose')
  expect(eligibleStages(c, sprung, lever).map(stage => stage.action).sort()).toEqual(['lever.pushDown', 'lever.raise'])
  const empty = drag(down, lever, 'lever.tuck')
  expect(empty.flags['mb.socket.coverRaised']).toBe(false)
  expect(applyAction(c, empty, act('mb.socket.storeCover')).ok).toBe(false)
  const loose = stateForStep(c, 's.lockLever')
  expect(applyAction(c, loose, act('mb.socket.storeCover')).ok).toBe(false)
  const locked = drag(drag(loose, lever, 'lever.pushDown.flatten'), lever, 'lever.tuck.popCover')
  expect(applyAction(c, locked, { type: 'remove', part: 'cpu' }).ok).toBe(false)
  expect(targetPoses(c, locked)['motherboard:PIVOT_mb.socket.coverRaised'].pos![1]).toBeGreaterThan(0)
  const stored = replay(c, locked, [act('mb.socket.storeCover')])
  const rework = replay(c, stored, ['lever.press', 'lever.unhook', 'lever.pushDown'].map(act))
  expect(replay(c, rework, releaseActions(c, rework).map(act)).flags)
    .toMatchObject({ 'mb.socket.plate.resting': true, 'mb.socket.coverStored': true })
  const removed = replay(c, openSocket(stored), [{ type: 'remove', part: 'cpu' }])
  const resting = drag(replay(c, removed, [seatCpu]), plate, 'plate.closeOnCpu')
  const relocked = drag(drag(resting, lever, 'lever.pushDown.flatten'), lever, 'lever.tuck')
  expect(relocked.flags['mb.socket.coverStored']).toBe(true)
  expect(targetPoses(c, relocked)['motherboard:PIVOT_mb.socket.coverStored'].visible).toBe(false)
})

it('keeps exactly one position in each group in all presets, demos and every intermediate solution state', () => {
  expect(c.oneHot.map(group => [...group].sort())).toEqual(expect.arrayContaining([
    ['down', 'locked', 'open', 'pressed', 'released', 'sprung'].map(p => 'mb.socket.lever.' + p),
    ['flat', 'open', 'resting'].map(p => 'mb.socket.plate.' + p),
  ]))
  const states = [completeState(c), ...[...c.mistakes, ...c.postRules].map(r => demoState(c, r.demo))]
  for (const step of c.steps) {
    let state = stateForStep(c, step.id)
    states.push(state)
    for (const action of step.solution) {
      state = replay(c, state, [action])
      states.push(state)
    }
  }
  for (const state of states) {
    for (const group of c.oneHot) expect(group.filter(flag => state.flags[flag])).toHaveLength(1)
  }
})

it('labels each socket gesture, assigns its sound and checks its action requirements', () => {
  const expected = ['lever.press', 'lever.unhook', 'lever.raise', 'plate.open', 'plate.closeOnCpu',
    'plate.closeEmpty', 'lever.pushDown.flatten', 'lever.pushDown.retry', 'lever.pushDown', 'lever.tuck.popCover', 'lever.tuck']
  const sounds: Record<string, string> = { 'lever.unhook': 'click', 'lever.tuck': 'snap', 'lever.tuck.popCover': 'snap' }
  for (const id of expected) {
    const stage = c.gestures.find(stage => stage.id === id)!
    expect(stage.action).toBe(id)
    expect(stage.label).toMatch(/[\u3400-\u9fff]/)
    const requires = c.actions.find(action => action.id === id)?.requires
    expect(stage.when).toEqual(id === 'plate.closeOnCpu'
      ? { all: [requires, { flag: 'mb.socket.coverRaised', is: false }] }
      : requires)
    expect(stage.sound).toBe(sounds[id])
    expect(stage.resistance ?? 1).toBe(id.startsWith('lever.pushDown') ? 2 : id === 'lever.press' ? 1.5 : 1)
    expect(stage.live.length).toBeGreaterThan(0)
  }
})

it('accepts either stick first and checks seating in all four slots independently of the CPU', () => {
  const c = am5Content
  for (const slot of c.slots.filter(slot => slot.kind === 'dimm')) {
    const place: Action = { type: 'place', part: 'ram2', slot: slot.id, rotation: 0 }
    const initial = createInitialState(c)
    const name = slot.id.split('.').at(-1)!
    expect(latchEnds[slot.id]).toEqual(['a'])
    expect(applyAction(c, initial, place)).toMatchObject({ ok: false, reason: '先打开内存槽的卡扣' })
    const open = replay(c, initial, [act(`latch.${name}.open`)])
    expect(applyAction(c, open, { ...place, rotation: 180 }).ok).toBe(false)
    const loose = replay(c, open, [place])
    const mistakes = (s: BuildState) => activeMistakes(c, s).map(m => m.id)
    expect(loose.flags).toMatchObject({ [slot.id + '.seatA']: false, [slot.id + '.seatB']: false })
    expect(mistakes(loose)).toEqual(['ram.unseated'])
    const seated = replay(c, loose, [act(`dimm.${name}.press`)])
    expect(mistakes(seated)).toEqual(name === 'A2' ? [] : ['ram.singleDimm'])
    expect(applyAction(c, seated, { type: 'remove', part: 'ram2' }).ok).toBe(false)
  }

  let swapped = stateForStep(c, 's.ram')
  for (const step of c.steps.filter(step => step.id === 's.ram' || step.id === 's.ramB2').reverse()) {
    swapped = replay(c, swapped, step.solution.map(a =>
      a.type === 'place' ? { ...a, part: a.part === 'ram1' ? 'ram2' : 'ram1' } : a))
  }
  expect(nextStep(c, swapped)?.id).toBe('s.m2Loosen')
  for (const step of c.steps.slice(c.steps.findIndex(step => step.id === 's.m2Loosen'))) swapped = replay(c, swapped, step.solution)
  expect(nextStep(c, swapped)).toBeNull()
  const post = evaluatePost(c, swapped)
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('links each Hardware Tea citation to the episode that teaches the operation', () => {
  const c = am5Content
  const community = new Map(c.sources.filter(source => source.title.startsWith('「社区教程」')).map(source => [source.id, source.url]))
  expect(community.get('community.hardwareTea.cpu')).toBe('https://www.bilibili.com/video/BV1hg411J7Zv/')
  expect(community.get('community.hardwareTea.ram')).toBe('https://www.bilibili.com/video/BV1fD4y1h7aK/')
  for (const id of ['s.openLever', 's.openPlate', 's.placeCpu', 's.closePlate', 's.lockLever', 's.storeCover']) {
    const sources = c.steps.find(step => step.id === id)!.sources.map(ref => ref.id)
    expect(sources).toContain('community.hardwareTea.cpu')
    expect(sources.some(id => id === 'asus.cpuOpen' || id === 'asus.cpuLock')).toBe(true)
  }
  expect(c.mistakes.find(mistake => mistake.id === 'ram.unseated')!.sources.map(ref => ref.id)).toContain('community.hardwareTea.ram')
  for (const step of c.steps.filter(step => step.id === 's.ram' || step.id === 's.ramB2')) {
    expect(step.sources.map(ref => ref.id)).toEqual(expect.arrayContaining([
      'asus.ramSlots', 'asus.ramSeat', 'community.hardwareTea.ram', 'asus.ramFAQ',
    ]))
  }
})

it('keeps first-boot training in the learner guide and checks both ends of each DIMM', () => {
  const c = am5Content
  for (const id of ['s.ram', 's.ramB2']) {
    const step = c.steps.find(step => step.id === id)!
    expect(step.body).toContain('垂直放入')
    expect(step.body).toMatch(/同时均匀下压.*卡扣自动合上后，立即检查这根内存的两端都已到底、上沿平正/)
    expect(step.variantNote).toMatch(/阻力异常就停手.*DDR4 不能装入/)
    expect(step.variantNote).toMatch(/单端和双端活动卡扣.*本板只有靠板顶的一端/)
    expect(step.variantNote).toMatch(/握住内存两端边缘.*垂直主板.*直直取出/)
    const placed = replay(c, stateForStep(c, id), step.solution.slice(0, 2))
    const name = id === 's.ram' ? 'A2' : 'B2'
    expect(step.solution.slice(2)).toEqual([act(`dimm.${name}.press`)])
    expect(isStepDone(step, replay(c, placed, [act(`latch.${name}.close`)]))).toBe(false)
    expect(isStepDone(step, replay(c, placed, [act(`dimm.${name}.press`)]))).toBe(true)
  }
  const finalStep = c.steps.find(step => step.id === 's.ramB2')!
  expect(finalStep.variantNote).toContain('双条首选 A2、B2')
  expect(finalStep.variantNote).toContain('内存训练')
  expect(finalStep.sources.map(ref => ref.id)).toEqual(expect.arrayContaining(['asus.trainingFAQ', 'community.rogTraining']))
  const post = bootPost(completeState(c))
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('stops POST until both CPU retainers are closed, including when only the plate is marked open', () => {
  const c = am5Content
  const complete = replay(c, stateForStep(c, 's.glassOn'), removeCooler)
  const unlocked = replay(c, complete, ['lever.press', 'lever.unhook', 'lever.raise'].map(act))
  const open = drag(unlocked, plate, 'plate.open')
  const plateOnly = { ...open, flags: { ...open.flags, 'mb.socket.lever.open': false, 'mb.socket.lever.locked': true } }
  for (const state of [unlocked, open, plateOnly]) {
    const post = bootPost(state)
    expect(post.outcome).toBe('paused')
    expect(post.checks).toContainEqual(expect.objectContaining({ id: 'post.cpuNotLocked' }))
    expect(post.led).toBeUndefined()
  }
  const fixed = replay(c, open, ['plate.closeOnCpu', 'lever.pushDown.flatten', 'lever.tuck'].map(act))
  const restored = replay(c, fixed, [act('cooler.paste.wipe'), ...coolerSteps.filter(step =>
    ['s.coolerPaste', 's.coolerTower', 's.coolerSprings', 's.coolerFan', 's.coolerClips', 's.coolerPlug'].includes(step.id)).flatMap(s => s.solution)])
  const post = bootPost(restored)
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('allows the CPU installation sequence after installing RAM first without a loose-lever notice', () => {
  const c = am5Content
  let state = createInitialState(c)
  for (const id of ['s.ram', 's.openLever', 's.openPlate', 's.placeCpu', 's.closePlate', 's.lockLever']) {
    const step = c.steps.find(step => step.id === id)!
    state = replay(c, state, step.solution)
    expect(activeMistakes(c, state).map(m => m.id)).not.toContain('cpu.leverLoose')
  }
})

const dimmBody = 'HANDLE_dimm.body'

function looseDimm(name: DimmName, part = 'ram1') {
  return replay(c, stateForStep(c, 's.ram'), [
    ...openDimmLatches(name), { type: 'place', part, slot: dimmSlot(name), rotation: 0 },
  ])
}

it('任何位置按内存都一次整根到底，卡扣自动合上', () => {
  for (const name of dimmNames) {
    const slot = dimmSlot(name)
    const loose = looseDimm(name)
    const id = `dimm.${name}.press`
    const stages = c.gestures.filter(stage => stage.action === id && evalCond(stage.when, loose))
    expect(stages).toHaveLength(1)
    const [stage] = stages
    expect(stage).toMatchObject({ part: 'ram1', handle: dimmBody, guideRegions: ['end-a', 'end-b'],
      axis: [0, -1, 0], distance: 0.025, resistance: 2, sound: 'snap',
      label: '两手按住两头，整根往下压到底', wrongHint: '按住内存条，朝主板均匀用力压到底。' })
    expect(stage.region).toBeUndefined()
    for (const region of ['end-a', 'middle', 'end-b'] as const) {
      expect(eligibleStages(c, loose, dimmBody, region, 'ram1')).toEqual([stage])
    }
    expect(stage.live.map(track => track.node)).toEqual([dimmLiftNode, 'PIVOT_' + slot + '.latchOpen'])
    expect(stage.live[1].range).toEqual([0.65, 1])
    const seated = replay(c, loose, [act(id)])
    expect(seated.flags).toMatchObject({ [slot + '.seatA']: true, [slot + '.seatB']: true, [slot + '.latchOpen']: false })
    expect(activeMistakes(c, seated).map(m => m.id)).toEqual(name === 'A2' ? [] : ['ram.singleDimm'])
    expect(applyAction(c, seated, act(id)).ok).toBe(false)
  }
})

it('安装过程不会产生单端到底且卡扣合上的状态', () => {
  const slot = dimmSlot('A2')
  const actions = c.actions.filter(a => (a.id.startsWith('dimm.A2.') || a.id.startsWith('latch.A2.')) &&
    !a.id.endsWith('.open.eject')).map(a => act(a.id))
  for (const part of ['ram1', 'ram2']) {
    actions.push({ type: 'place', part, slot, rotation: 0 }, { type: 'remove', part })
  }
  let frontier = [stateForStep(c, 's.ram')]
  const seen = new Set(frontier.map(state => JSON.stringify(state)))
  let reachedSeated = false
  for (let depth = 1; depth <= 6; depth++) {
    const next: BuildState[] = []
    for (const state of frontier) for (const action of actions) {
      const result = applyAction(c, state, action)
      if (!result.ok) continue
      const key = JSON.stringify(result.state)
      if (seen.has(key)) continue
      seen.add(key)
      next.push(result.state)
      if (evalCond({ occupied: slot }, result.state)) {
        const flags = result.state.flags
        expect(flags[slot + '.seatA']).toBe(flags[slot + '.seatB'])
        reachedSeated ||= flags[slot + '.seatA']
      }
    }
    frontier = next
  }
  expect(reachedSeated).toBe(true)
})

it('取出时卡扣端被顶起，不提示犯错；再按回整根到底', () => {
  const ejected = replay(c, completeState(c), [act('latch.A2.open.eject')])
  expect(ejected.flags).toMatchObject({ 'mb.dimm.A2.seatA': false, 'mb.dimm.A2.seatB': false })
  expect(activeMistakes(c, ejected).filter(m => m.id.startsWith('ram.'))).toEqual([])
  const stage = pickStage(c, ejected, dimmBody, 'middle', 'ram1')!
  expect(stage.action).toBe('dimm.A2.press')
  expect(stage.live.map(track => track.node)).toEqual(['PIVOT_dimm.lift', 'PIVOT_mb.dimm.A2.latchOpen'])
  expect(replay(c, ejected, [act('dimm.A2.press')])).toEqual(completeState(c))
  const removed = replay(c, ejected, [{ type: 'remove', part: 'ram1' }])
  expect(removed.flags).toMatchObject({ 'mb.dimm.A2.seatA': false, 'mb.dimm.A2.seatB': false })
})

it('卡扣合着时按内存不动并提示先掰开卡扣', () => {
  for (const name of dimmNames) {
    const loose = looseDimm(name)
    const handle = 'HANDLE_' + dimmSlot(name) + '.latch'
    const close = pickStage(c, loose, handle)!
    expect(close).toMatchObject({ action: `latch.${name}.close`, axis: [-1, 0, 0] })
    expect(close.sound).toBeUndefined()
    const jammed = replay(c, loose, [act(close.action!)])
    const latchKey = 'motherboard:' + close.live[0].node
    expect(close.live[0].to).toEqual(targetPoses(c, jammed)[latchKey])
    const angle = close.live[0].to.rot![0].deg
    expect(angle).toBeGreaterThan(-25)
    expect(angle).toBeLessThan(0)
    const stages = eligibleStages(c, jammed, dimmBody, undefined, 'ram1')
    expect(stages).toHaveLength(1)
    expect(stages[0]).toMatchObject({ live: [], wrongHint: '内存还没到位。向外打开活动卡扣，重新对准缺口，两端均匀压到底，再检查固定端。' })
    expect(stages[0].action).toBeUndefined()
    expect(activeMistakes(c, jammed).map(m => m.id)).toEqual(['ram.manualLatch.' + name])
    expect(matchesPostCondition('post.unseatedRam', jammed)).toBe(true)
    expect(applyAction(c, jammed, act(`dimm.${name}.press`))).toMatchObject({ ok: false, state: jammed,
      reason: `先打开 ${name} 槽的卡扣，放好内存，再把整根内存压到底。` })
    const open = pickStage(c, jammed, handle)!
    expect(open).toMatchObject({ action: `latch.${name}.open`, axis: [1, 0, 0], sound: 'click' })
    expect(open.live[0].from).toEqual(close.live[0].to)
    expect(replay(c, jammed, [act(open.action!)])).toEqual(loose)
  }
})

it('routes a body gesture to the stick under the pointer when both are still loose', () => {
  const state = replay(c, createInitialState(c), [
    act('latch.A2.open'), { type: 'place', part: 'ram2', slot: 'mb.dimm.A2', rotation: 0 },
    act('latch.B1.open'), { type: 'place', part: 'ram1', slot: 'mb.dimm.B1', rotation: 0 },
  ])
  for (const [part, slot] of [['ram1', 'B1'], ['ram2', 'A2']]) {
    const stage = pickStage(c, state, 'HANDLE_dimm.body', 'end-a', part)
    expect(stage).toMatchObject({ part, action: 'dimm.' + slot + '.press' })
  }
  const stages = c.gestures.filter(stage => stage.handle.includes('dimm'))
  expect(stages.length).toBeGreaterThan(0)
  for (const stage of stages) expect(stage.label).toMatch(/[\u3400-\u9fff]/)
})

it('requires both latches to be open and closes both on a whole-stick press', () => {
  const slot = makeDimmSlot('A2', ['a', 'b'])
  const { actions, gestures } = makeDimmInteractions('A2', ['a', 'b'])
  const dual = { ...c, slots: [slot], actions, gestures, initialFlags: dimmInitialFlags('A2', ['a', 'b']) }
  const place: Action = { type: 'place', part: 'ram1', slot: slot.id, rotation: 0 }
  for (const first of ['a', 'b'] as const) {
    const other = first === 'a' ? 'b' : 'a'
    const latch = (end: 'a' | 'b') => 'HANDLE_' + slot.id + (end === 'a' ? '.latch' : '.latchB')
    let state = createInitialState(dual)
    function pull(end: 'a' | 'b') {
      const stage = pickStage(dual, state, latch(end))!
      state = replay(dual, state, [act(stage.action!)])
    }
    const opening = pickStage(dual, state, latch(first))!
    // Upright +Y must tilt toward board -Z at a, +Z at b (common board X pivot axis).
    expect(opening.live[0].to.rot).toEqual([{ axis: 'x', deg: first === 'a' ? -25 : 25 }])
    pull(first)
    expect(applyAction(dual, state, place)).toMatchObject({ ok: false, reason: '先打开内存槽的卡扣' })
    pull(other)
    state = replay(dual, state, [place])
    const press = pickStage(dual, state, dimmBody, 'middle', 'ram1')!
    expect(press.live.filter(track => track.part === 'motherboard').map(track => track.node)).toEqual([
      'PIVOT_mb.dimm.A2.latchOpen', 'PIVOT_mb.dimm.A2.latchOpenB',
    ])
    pull(first)
    expect(applyAction(dual, state, act('dimm.A2.press')).ok).toBe(false)
    pull(first)
    state = replay(dual, state, [act('dimm.A2.press')])
    expect(state.flags).toMatchObject({ 'mb.dimm.A2.latchOpen': false, 'mb.dimm.A2.latchOpenB': false })
    pull(first)
    expect(state.flags['mb.dimm.A2.seat' + first.toUpperCase()]).toBe(false)
    expect(state.flags['mb.dimm.A2.seat' + other.toUpperCase()]).toBe(true)
    expect(applyAction(dual, state, { type: 'remove', part: 'ram1' }).ok).toBe(false)
    pull(other)
    expect(applyAction(dual, state, { type: 'remove', part: 'ram1' }).ok).toBe(true)
  }
})

it('isolates the unlocked CPU in its POST demo', () => {
  const demo = c.postRules.find(rule => rule.id === 'post.cpuNotLocked')!.demo
  expect(demo.base).toBe('complete')
  const state = demoState(c, demo)
  const post = evaluatePost(c, state)
  expect(post.fatal?.id).toBe('post.noCooler')
  expect(post.checks?.map(rule => rule.id)).toContain('post.cpuNotLocked')
  expect(post.warnings).toEqual([])
})

it('identifies an action that writes only part of a oneHot group', () => {
  const content = structuredClone(c)
  const action = content.actions.find(action => action.id === 'lever.press')!
  delete action.set['mb.socket.lever.open']
  expect(validateContent(content).some(issue => issue.includes(action.id) && issue.includes('mb.socket.lever.open'))).toBe(true)
})

it('reports missing pose fallbacks, including conditional or compound final rules', () => {
  const content = structuredClone(c)
  content.poses.push(
    { part: 'motherboard', node: 'empty-rules', rules: [] },
    { part: 'motherboard', node: 'conditional-last', rules: [{ when: { all: [{ placed: 'cpu' }] }, pose: {} }] },
    { part: 'motherboard', node: 'extra-key', rules: [{ when: { all: [], any: [] }, pose: {} }] },
  )
  const report = validateContent(content).join('\n')
  for (const node of ['empty-rules', 'conditional-last', 'extra-key']) expect(report).toContain(node)
})

it('reports invalid gesture parameters, references and hold-only actions', () => {
  const content = structuredClone(c)
  const stage = {
    id: 'invalid-drag', part: 'missing-part', handle: ' ', when: { flag: 'missing-when', is: true },
    action: 'missing-action', axis: [0, 1, 0] as [number, number, number], distance: 0, resistance: -1,
    wrongHint: '', live: [[0.5, 0.5], [0.9, 0.1], [-0.1, 0.8], [0.2, 1.1]].map(([start, end], i) =>
      ({ part: 'missing-track-part', node: 'bad-track-' + i, from: {}, to: {}, range: [start, end] as [number, number] })),
  }
  content.gestures.push(stage, { ...stage, id: 'release-on-drag', action: 'mb.socket.storeCover' })
  content.holds.push({ when: { flag: 'bad-hold-flag', is: true }, releaseAction: 'missing-release' },
    { when: { all: [] }, releaseAction: 'mb.socket.storeCover' })
  const report = validateContent(content).join('\n')
  for (const field of ['missing-part', 'handle', 'missing-action', 'missing-when', 'distance', 'resistance',
    'missing-track-part', 'bad-track-0', 'bad-track-1', 'bad-track-2', 'bad-track-3', 'missing-release', 'bad-hold-flag', 'mb.socket.storeCover']) {
    expect(report).toContain(field)
  }
})

it('validates guide regions and keeps arrow placement independent of hit regions', () => {
  const content = structuredClone(c)
  const stage = content.gestures[0]
  stage.guideRegions = ['end-a', 'middle', 'end-b']
  expect(validateContent(content)).toEqual([])
  stage.region = 'middle'
  expect(validateContent(content).join('\n')).toContain(stage.id + '.guideRegions')
  delete stage.region
  // @ts-expect-error Invalid content can also reach the runtime validator.
  stage.guideRegions = ['end-a', 'outside']
  expect(validateContent(content).join('\n')).toContain(stage.id + '.guideRegions')
})

it('checks oneHot members against initial flags and requires exactly one true', () => {
  const content = structuredClone(c)
  Object.assign(content.initialFlags, { on1: true, on2: true, off1: false })
  content.actions[0].set.onlyWritten = false
  content.oneHot.push(['on1', 'onlyWritten'], ['off1'], ['on1', 'on2'])
  const report = validateContent(content).join('\n')
  for (const flag of ['onlyWritten', 'off1', 'on2']) expect(report).toContain(flag)
})

it('animates only the installed module and its latch while pressing, ejecting and reseating', () => {
  for (const part of ['ram1', 'ram2']) {
    let state = looseDimm('A2', part)
    for (const [handle, owner] of [
      [dimmBody, part], ['HANDLE_mb.dimm.A2.latch', 'motherboard'], [dimmBody, part],
    ]) {
      const stage = pickStage(c, state, handle, undefined, owner)!
      const before = targetPoses(c, state)
      state = replay(c, state, [act(stage.action!)])
      const after = targetPoses(c, state)
      const keys = stage.live.map(track => (track.part ?? stage.part) + ':' + track.node)
      const changed = Object.keys(after).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
      expect(keys.sort()).toEqual(changed.sort())
      for (const track of stage.live) {
        const key = (track.part ?? stage.part) + ':' + track.node
        expect(track.from).toEqual(before[key])
        expect(track.to).toEqual(after[key])
      }
    }
  }
})

it('reports a gesture that becomes eligible while its action is blocked mid-solution', () => {
  const c = structuredClone(am5Content)
  const stage = c.gestures.find(stage => stage.action === 'lever.raise')!
  stage.when = c.gestures.find(stage => stage.action === 'lever.unhook')!.when
  expect(validateContent(c).some(issue => issue.includes(stage.id) && issue.includes('requires'))).toBe(true)
})
