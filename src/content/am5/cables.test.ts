import { expect, it } from 'vitest'
import { applyAction, canLift, createInitialState } from '../../engine/apply'
import { activeMistakes } from '../../engine/mistakes'
import { evalCond } from '../../engine/cond'
import { isStepDone, nextStep } from '../../engine/guide'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { eligibleStages } from '../../interaction/gesture'
import { stepGuidance } from '../../scene/step-guidance'
import { boardGrips, boardPhase, boardScrew, screwHoles } from './case'
import { doAction as act, put, turns } from './cooler'
import { psuScrewIds, psuThumbIds, selectPosition } from './flags'
import { am5Content as c } from './index'

const sockets = [1, 2, 3, 4, 5].map(i => 'psu.cpuPcie' + i)
const cpuEnd = put('epsCpu', 'mb.atx12v1')
const main = put('atx24Psu', 'psu.mb18'), branch = put('atx10', 'psu.mb10'), boardEnd = put('atx24Mb', 'mb.atxPwr')
const gpuEnd = put('pcieGpu', 'gpu.pcie8')
const pcieHead = put('pciePsu', sockets[1])
const twoFlag = 'pcie.twoSeated'
const keying = '键位不对：CPU 供电用 EPS 4+4，显卡用 PCIe 6+2'
const unplugGpuFirst = '先拔下显卡供电线'

const atxSteps = ['s.atx24Psu', 's.atx24Mb']
const beforeFrontPanel = { ...c, steps: c.steps.slice(0, c.steps.findIndex(s => s.id === 's.fpPwr')) }
const beforePcie = { ...c, steps: beforeFrontPanel.steps.filter(step => !['s.pciePsu', 's.pcieGpu'].includes(step.id)) }
const beforeAtx = { ...c, steps: beforePcie.steps.slice(0, beforePcie.steps.findIndex(step => step.id === 's.pciScrews')).filter(step => !atxSteps.includes(step.id)) }
const beforeEps = { ...beforeAtx, steps: beforeAtx.steps.filter(step => !['s.epsPsu', 's.epsCpu'].includes(step.id)) }
const unplug = (part: string): Action => ({ type: 'remove', part })
const unplugFirst = '先拔下主板上的电源线'
const seatFirst = '本演练在电源入仓、主板落平后连接板端供电。'
const withdrawFirst = '本演练把电源抽到仓口或桌上后操作模组端。'
const glassThumbs = ['glass.screwT', 'glass.screwB']
const turnAll = (ids: string[], to: 0 | 2) => ids.flatMap(id => turns(id, 1, to))
const loosenRear = turnAll(psuThumbIds, 0)
const openCase = [...turnAll(glassThumbs, 0), act('case.glass.slide'), act('case.glass.tilt'), put('glassPanel', 'bench.glassDesk')]
const closeCase = [put('glassPanel', 'case.side'), act('case.glass.flatten'), act('case.glass.close'), ...turnAll(glassThumbs, 2)]
const fitFrame = [...turnAll(psuThumbIds, 0), act('psu.bracket.pull'), put('psuBracket', 'psu.bracket'),
  put('psuScrews', 'psu.screws'), ...turnAll(psuScrewIds, 2)]
const stagePsu = put('psu', 'case.psu'), insert = act('case.psu.push'), withdraw = act('case.psu.pull')
const stageBoard = put('motherboard', 'case.tray'), push = act('case.board.push'), seat = act('case.board.seat')

function run(state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return state
}

it.each([
  ['epsCpu', 'mb.atx12v1'], ['atx24Mb', 'mb.atxPwr'],
  ['coolerFanPlug', 'mb.fan.CPU_FAN'], ['coolerFanPlug', 'mb.fan.CPU_OPT'], ['coolerFanPlug', 'mb.fan.AIO_PUMP'],
])('blocks plugging and unplugging %s at %s behind the refitted glass', (part, slot) => {
  const plug = put(part, slot), remove = unplug(part)
  const empty = run(stateForStep(c, 's.glassOn'), remove)
  const connected = run(empty, plug)
  for (const [open, action] of [[empty, plug], [connected, remove]] as const) {
    const closed = run(open, ...closeCase)
    expect(applyAction(c, closed, action)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })
    expect(run(closed, ...openCase, action)).toEqual(run(open, action))
  }
})

it('lets the cooler fan connect to CPU_FAN on the desk while the case is closed', () => {
  const desk = stateForStep(c, 's.coolerPlug')
  expect(desk.placements).toMatchObject({ motherboard: { slot: 'desk.board' }, glassPanel: { slot: 'case.side' } })
  expect(nextStep(c, desk)?.id).toBe('s.coolerPlug')
  const plugged = run(desk, put('coolerFanPlug', 'mb.fan.CPU_FAN'))
  expect(nextStep(c, plugged)?.id).toBe('s.casePanelScrews')
  expect(run(plugged, unplug('coolerFanPlug'))).toEqual(desk)
})

it('explains the glass first when board power also needs the PSU inserted', () => {
  const desk = stateForStep(c, 's.psuInsert')
  const closed = run(desk, stageBoard, push, seat, ...closeCase)
  for (const plug of [cpuEnd, boardEnd]) {
    expect(applyAction(c, closed, plug)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })
    expect(applyAction(c, run(closed, ...openCase), plug)).toMatchObject({ ok: false, reason: seatFirst })
  }
})

it.each([
  { repair: 's.pciePsu', start: () => run(legacyLink(completeState(beforePcie)), unplug('atx24Mb')) },
  { repair: 's.coolerPlug', start: () => run(stateForStep(c, 's.glassOn'), unplug('coolerFanPlug')) },
  { repair: 's.fpPwr', start: () => run(stateForStep(c, 's.glassOn'), unplug('fpPwr')) },
])('guides removal of refitted glass before resuming $repair', ({ repair, start }) => {
  const interrupted = start()
  expect(nextStep(c, interrupted)?.id).toBe(repair)
  let state = run(interrupted, ...closeCase)
  expect(deserializeState(c, serializeState(state))).toEqual(state)
  for (const id of ['s.casePanelScrews', 's.casePanelOff']) {
    const step = nextStep(c, state)
    expect(step?.id).toBe(id)
    state = run(state, ...step!.solution)
  }
  expect(state).toEqual(interrupted)
  expect(nextStep(c, state)?.id).toBe(repair)
})

it.each(sockets)('preconnects %s, routes on insertion, connects the CPU end and reverses to the initial state', slot => {
  const initial = createInitialState(c)
  const preconnected = run(initial, ...openCase, ...fitFrame, put('epsPsu', slot), stagePsu)
  const route = c.parts.find(p => p.id === 'epsCpu')!.tether!.route!
  const activeNodes = (state: BuildState) => route.filter(p => evalCond(p.when, state)).map(p => [p.part, p.node])
  expect(activeNodes(preconnected)).toEqual([])
  const installed = run(preconnected, insert, stageBoard, push, seat, cpuEnd)
  expect(activeNodes(installed)).toEqual(['relief', 'drop', 'lip', 'pass', 'rear', 'rail', 'top']
    .map(clip => ['case', 'ROUTE_case.psu.eps.' + clip]))
  for (const id of ['s.epsPsu', 's.epsCpu']) expect(isStepDone(c.steps.find(s => s.id === id)!, installed)).toBe(true)
  expect(deserializeState(c, serializeState(installed))).toEqual(installed)
  const staged = run(installed, unplug('epsCpu'), act('case.board.lift'), act('case.board.pull'),
    put('motherboard', 'desk.board'), withdraw)
  expect(activeNodes(staged)).toEqual([])
  expect(run(staged, put('psu', 'bench.psuDesk'), unplug('epsPsu'), ...turnAll(psuScrewIds, 0), unplug('psuScrews'),
    put('psuBracket', 'case.psuBracket'), act('psu.bracket.seat'), ...turnAll(psuThumbIds, 2),
    put('glassPanel', 'case.side'), act('case.glass.flatten'), act('case.glass.close'), ...turnAll(glassThumbs, 2))).toEqual(initial)
})

it.each(sockets)('accepts %s at the rear staging position and rejects it after insertion', slot => {
  const staged = run(createInitialState(c), ...fitFrame, stagePsu)
  const plug = put('epsPsu', slot)
  expect(applyAction(c, staged, plug).ok).toBe(true)
  const inserted = run(staged, insert)
  expect(applyAction(c, inserted, plug)).toEqual({ ok: false, state: inserted, reason: withdrawFirst })
})

it.each(sockets)('holds the PSU end in %s until the PSU is withdrawn', slot => {
  const inserted = run(createInitialState(c), ...fitFrame, put('epsPsu', slot), stagePsu, insert)
  const remove = unplug('epsPsu')
  expect(applyAction(c, inserted, remove)).toMatchObject({ ok: false, reason: withdrawFirst })
  expect(run(inserted, withdraw, remove).placements.epsPsu).toBeUndefined()
})

it.each([
  ['PSU on desk, board seated', [...openCase, stageBoard, push, seat]],
  ['PSU staged, board seated', [...openCase, stageBoard, push, seat, ...fitFrame, stagePsu]],
  ['PSU inserted, board on desk', [...fitFrame, stagePsu, insert]],
  ['PSU inserted, board tilted', [...fitFrame, stagePsu, insert, ...openCase, stageBoard, push]],
] as const)('rejects the CPU end and its v3 payload with %s', (_, setup) => {
  const state = run(createInitialState(c), put('epsPsu', sockets[0]), ...setup)
  expect(applyAction(c, state, cpuEnd)).toEqual({ ok: false, state, reason: seatFirst })
  expect(deserializeState(c, serializeState({ ...state, placements: {
    ...state.placements, epsCpu: { slot: 'mb.atx12v1', rotation: 0 },
  } }))).toBeNull()
})

it.each([['push', 'staged'], ['seat', 'pushed'], ['lift', 'seated'], ['pull', 'pushed']] as const)(
  'blocks board %s before screw, phase and occupancy checks', (action, phase) => {
    const state = run(stateForStep(c, 's.glassOn'), unplug('atx24Mb'))
    // Only lift is normally reachable with EPS connected. Exercise each stroke in its own source phase.
    Object.assign(state.flags, selectPosition(boardPhase, phase))
    expect(applyAction(c, state, act('case.board.' + action))).toEqual({ ok: false, state, reason: unplugFirst })
    // With no eligible stroke, a grip's pointer-down falls through to the ordinary pickup check.
    for (const handle of boardGrips) expect(eligibleStages(c, state, handle)).toEqual([])
    expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: unplugFirst })
  })

it.each([
  ['move the board to the desk', put('motherboard', 'desk.board')],
  ['move the PSU to the desk', put('psu', 'bench.psuDesk')],
  ['withdraw the PSU', withdraw],
] as const)('requires unplugging the board before trying to %s', (_, action) => {
  const state = run(stateForStep(c, 's.glassOn'), unplug('atx24Mb'))
  expect(applyAction(c, state, action)).toEqual({ ok: false, state, reason: unplugFirst })
  if (action.type === 'do') for (const handle of ['HANDLE_psu.gripN', 'HANDLE_psu.gripS']) {
    const stages = eligibleStages(c, state, handle)
    expect(stages).toMatchObject([{ wrongHint: unplugFirst, live: [] }])
    expect(stages[0].action).toBeUndefined()
  }
})

it('replays every step and demo with both EPS ends and all three ATX heads in the finished build', () => {
  const complete = stateForStep(c, 's.glassOn')
  expect(complete.placements).toMatchObject({ epsPsu: { slot: expect.stringMatching(/^psu\.cpuPcie[1-5]$/) }, epsCpu: { slot: 'mb.atx12v1' },
    atx24Psu: { slot: 'psu.mb18' }, atx10: { slot: 'psu.mb10' }, atx24Mb: { slot: 'mb.atxPwr' } })
  expect(c.steps.filter(step => !step.firstBoot).every(step => isStepDone(step, complete))).toBe(true)
  for (const rule of [...c.mistakes, ...c.postRules]) expect(evalCond(rule.when, demoState(c, rule.demo)), rule.id).toBe(true)
})

it('keeps a pre-EPS v3 build on its current case step and guides the missing cable after the board work', () => {
  for (const id of ['s.psuBracketLock', 's.boardIntoCase', 's.boardSeat', 's.mbScrewsPlace', 's.mbScrewsTighten']) {
    const saved = stateForStep(beforeEps, id)
    const restored = deserializeState(c, serializeState(saved))
    expect(restored).toEqual(saved)
    expect(nextStep(c, restored!)?.id).toBe(id)
    expect(isStepDone(c.steps.find(s => s.id === 's.epsPsu')!, restored!)).toBe(false)
  }
  expect(nextStep(c, completeState(beforeEps))?.id).toBe('s.epsPsu')
})

it('guides the missing EPS end after PSU withdrawal, then guides reinsertion', () => {
  const inserted = run(stateForStep(c, 's.epsPsu'), stagePsu, insert, ...turnAll(psuThumbIds, 2))
  const staged = run(inserted, ...turnAll(psuThumbIds, 0), withdraw)
  expect(nextStep(c, staged)?.id).toBe('s.epsPsu')
  const withEps = run(staged, put('epsPsu', sockets[0]))
  expect(nextStep(c, withEps)?.id).toBe('s.atx24Psu')
  const withAtx = run(withEps, main, branch)
  expect(nextStep(c, withAtx)?.id).toBe('s.pciePsu')
  expect(nextStep(c, run(withAtx, pcieHead))?.id).toBe('s.psuInsert')
})

it('shows the EPS recovery pull on both grips once the inserted PSU is loose, and no pull on the desk or at staging', () => {
  const desk = stateForStep(c, 's.epsPsu')
  const guide = (state: BuildState) => {
    const step = nextStep(c, state)
    expect(step?.id).toBe('s.epsPsu')
    return stepGuidance(c, state, step)
  }
  expect(guide(desk).arrows).toEqual([])
  const locked = completeState(beforeEps)
  expect(guide(locked).arrows[0].stage.turn).toBe(-1)
  expect(guide(run(locked, ...turns(psuThumbIds[0], 1, 0))).arrows[0].stage.turn).toBe(-1)
  const loose = run(locked, ...turnAll(psuThumbIds, 0))
  expect(guide(loose).arrows.map(({ stage }) => [stage.action, stage.handle])).toEqual([
    ['case.psu.pull', 'HANDLE_psu.gripN'], ['case.psu.pull', 'HANDLE_psu.gripS'],
  ])
  const staged = run(loose, withdraw)
  expect(guide(staged).arrows).toEqual([])
  const wired = run(staged, put('epsPsu', sockets[0]), main, branch)
  expect(nextStep(c, run(wired, insert))?.id).toBe('s.psuBracketLock')
})

it('gives the unplug instruction when a PSU movement reaches the board socket invariant', () => {
  const state = run(stateForStep(c, 's.glassOn'), unplug('atx24Mb'))
  const content = { ...c, actions: c.actions.map(a => a.id === 'case.psu.pull' ? { ...a, blockers: [] } : a) }
  expect(applyAction(content, state, withdraw)).toEqual({ ok: false, state, reason: unplugFirst })
})

it('requires the 4+4 end to be unplugged before lifting its tether host', () => {
  const state = stateForStep(c, 's.glassOn')
  expect(applyAction(c, state, unplug('epsPsu'))).toEqual({ ok: false, state, reason: '先拔下 EPS 4+4 头' })
})

it('preconnects both ATX heads, routes only the board end on insertion, and unplugs in reverse', () => {
  const desk = stateForStep(c, 's.atx24Psu')
  const preconnect = c.steps.find(step => step.id === 's.atx24Psu')!
  const mistake = c.mistakes.find(rule => rule.id === 'cables.atx10Missing')!
  expect(preconnect).toMatchObject({ title: '将 18 针与 10 针分头接到 MOTHERBOARD',
    certainty: 'hint', rework: ['case.psu.pull'] })
  expect(c.steps.find(s => s.id === 's.atx24Mb')?.title).toBe('把 24 针头插进 ATX_PWR，压到底')
  expect(mistake).toMatchObject({ certainty: 'hint', demo: { base: 's.atx24Psu' },
    hint: '主板 24 针线的电源端有两个头，18 针和 10 针都要插。把同一根线的 10 针头插进旁边空座。若电源已入仓，先断电并解除已接的板端和显卡端，再松框抽回仓口。' })
  expect(evalCond(mistake.when, desk)).toBe(false)
  expect(applyAction(c, desk, branch)).toMatchObject({ ok: false, reason: '本演练先插 18 针那一头。真机两头先后都行。' })
  const partial = run(desk, main)
  expect(activeMistakes(c, partial)).not.toContain(mistake)
  expect(isStepDone(preconnect, partial)).toBe(false)
  const prewired = run(partial, branch)
  expect(evalCond(mistake.when, prewired)).toBe(false)
  expect(isStepDone(preconnect, prewired)).toBe(true)
  expect(canLift(c, prewired, 'atx24Psu')).toEqual({ ok: false, reason: '先拔下 10 针头' })
  expect(c.parts.find(p => p.id === 'atx10')!.tether!.route ?? []).toEqual([])
  const route = c.parts.find(p => p.id === 'atx24Mb')!.tether!.route!
  const active = (state: BuildState) => route.filter(p => evalCond(p.when, state)).map(p => p.node)
  const staged = run(prewired, stagePsu)
  expect(active(desk)).toEqual([])
  expect(active(staged)).toEqual([])
  const installed = run(staged, insert, stageBoard, push, seat, boardEnd)
  expect(active(installed)).toEqual([...['relief', 'drop', 'lip', 'pass', 'turn', 'rail'].map(clip => 'ROUTE_case.psu.atx.' + clip),
    'ROUTE_case.grommetUpper'])
  expect(deserializeState(c, serializeState(installed))).toEqual(installed)
  const again = run(installed, unplug('atx24Mb'), act('case.board.lift'), act('case.board.pull'),
    put('motherboard', 'desk.board'), withdraw, put('psu', 'bench.psuDesk'), unplug('atx10'), unplug('atx24Psu'))
  expect(active(again)).toEqual([])
  expect(again).toEqual(desk)
})

it('blocks both PSU sockets deep in the bay, then repairs an 18-only build at staging', () => {
  const staged = run(stateForStep(c, 's.atx24Psu'), stageBoard, push, seat, stagePsu)
  expect(applyAction(c, run(staged, insert), main)).toMatchObject({ ok: false, reason: withdrawFirst })
  const partial = run(staged, main, insert)
  for (const action of [branch, unplug('atx24Psu')]) {
    expect(applyAction(c, partial, action)).toEqual({ ok: false, state: partial, reason: withdrawFirst })
  }
  const onBoard = run(partial, boardEnd)
  expect(canLift(c, onBoard, 'atx24Psu')).toEqual({ ok: false, reason: '先拔下 24 针头' })
  for (const action of [withdraw, put('psu', 'bench.psuDesk'), put('motherboard', 'desk.board')]) {
    expect(applyAction(c, onBoard, action)).toEqual({ ok: false, state: onBoard, reason: unplugFirst })
  }
  for (const [stroke, phase] of [['lift', 'seated'], ['pull', 'pushed'], ['push', 'staged'], ['seat', 'pushed']] as const) {
    const state = { ...onBoard, flags: { ...onBoard.flags, ...selectPosition(boardPhase, phase) } }
    expect(applyAction(c, state, act('case.board.' + stroke))).toMatchObject({ ok: false, reason: unplugFirst })
    expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: unplugFirst })
  }
  const noPullBlocker = { ...c, actions: c.actions.map(a => a.id === 'case.psu.pull' ? { ...a, blockers: [] } : a) }
  expect(applyAction(noPullBlocker, onBoard, withdraw)).toEqual({ ok: false, state: onBoard, reason: unplugFirst })
  const accessible = run(onBoard, unplug('atx24Mb'), withdraw)
  expect(nextStep(c, accessible)?.id).toBe('s.atx24Psu')
  const repaired = run(accessible, branch, insert, boardEnd)
  expect(applyAction(c, repaired, unplug('atx10'))).toEqual({ ok: false, state: repaired, reason: withdrawFirst })
  expect(evalCond(c.mistakes.find(m => m.id === 'cables.atx10Missing')!.when, repaired)).toBe(false)
})

it.each([
  ['PSU on desk', [stageBoard, push, seat]],
  ['PSU staged', [stageBoard, push, seat, stagePsu]],
  ['board on desk', [stagePsu, insert]],
  ['board tilted', [stagePsu, insert, stageBoard, push]],
] as const)('rejects placing the 24-pin head and restoring its v3 link with %s', (_, setup) => {
  const state = run(stateForStep(c, 's.atx24Psu'), main, branch, ...setup)
  expect(applyAction(c, state, boardEnd)).toEqual({ ok: false, state, reason: seatFirst })
  expect(deserializeState(c, serializeState({ ...state, placements: {
    ...state.placements, atx24Mb: { slot: 'mb.atxPwr', rotation: 0 },
  } }))).toBeNull()
})

function legacyBuildWithoutAtxBranch() {
  const desk = run(stateForStep(beforePcie, 's.atx24Psu'), main)
  const remaining = beforePcie.steps.slice(beforePcie.steps.findIndex(s => s.id === 's.psuInsert'))
  return run(desk, ...remaining.flatMap(s => s.solution))
}

it('guides an 18-only repair through unplugging board power and unlocking the PSU', () => {
  const locked = legacyBuildWithoutAtxBranch()
  const arrows = (state: BuildState) => {
    const step = nextStep(c, state)
    expect(step?.id).toBe('s.atx24Psu')
    return stepGuidance(c, state, step).arrows.map(({ stage }) => [stage.action, stage.handle])
  }
  const epsConnected = run(locked, unplug('atx24Mb'))
  expect(arrows(epsConnected)).toEqual([[undefined, 'HANDLE_epsCpu.body']])
  expect(arrows(run(epsConnected, ...turnAll(psuThumbIds, 0)))).toEqual([[undefined, 'HANDLE_epsCpu.body']])
  const unplugged = run(epsConnected, unplug('epsCpu'))
  expect(arrows(unplugged)[0][0]).toBe(psuThumbIds[0] + '.to1')
  const loose = run(unplugged, ...turnAll(psuThumbIds, 0))
  expect(arrows(loose)).toEqual([
    ['case.psu.pull', 'HANDLE_psu.gripN'], ['case.psu.pull', 'HANDLE_psu.gripS'],
  ])
  const staged = run(loose, withdraw)
  expect(arrows(staged)).toEqual([])
  const withAtx = run(staged, branch)
  expect(nextStep(c, withAtx)?.id).toBe('s.pciePsu')
  expect(nextStep(c, run(withAtx, pcieHead))?.id).toBe('s.psuInsert')
})

it('preserves the active case or EPS step in pre-ATX links', () => {
  for (const id of ['s.psuBracketLock', 's.boardIntoCase', 's.boardSeat', 's.mbScrewsPlace', 's.mbScrewsTighten', 's.epsCpu']) {
    const saved = stateForStep(beforeAtx, id), restored = deserializeState(c, serializeState(saved))
    expect(restored).toEqual(saved)
    expect(nextStep(c, restored!)?.id, id).toBe(id)
  }
})

it('keeps the ATX guide through loosening first in a completed pre-ATX build', () => {
  const locked = completeState(beforeAtx)
  const guide = nextStep(c, locked)
  expect(guide).toMatchObject({ id: 's.atx24Psu', body: expect.stringContaining('EPS') })
  const loose = run(locked, ...turnAll(psuThumbIds, 0))
  expect(nextStep(c, loose)?.id).toBe('s.atx24Psu')
  expect(stepGuidance(c, loose, guide).arrows[0].stage.part).toBe('epsCpu')
  const unplugged = run(loose, unplug('epsCpu'))
  expect(nextStep(c, unplugged)?.id).toBe('s.atx24Psu')
  expect(stepGuidance(c, unplugged, guide).arrows.map(({ stage }) => [stage.action, stage.handle])).toEqual([
    ['case.psu.pull', 'HANDLE_psu.gripN'], ['case.psu.pull', 'HANDLE_psu.gripS'],
  ])
  const staged = run(unplugged, withdraw, main)
  expect(nextStep(c, staged)?.id).toBe('s.atx24Psu')
  const withAtx = run(staged, branch)
  expect(nextStep(c, withAtx)?.id).toBe('s.pciePsu')
  expect(nextStep(c, run(withAtx, pcieHead))?.id).toBe('s.psuInsert')
})

it('resumes the legacy EPS step when EPS is unplugged before loosening the PSU in a pre-ATX build', () => {
  const unplugged = run(completeState(beforeAtx), unplug('epsCpu'))
  expect(nextStep(c, unplugged)?.id).toBe('s.epsCpu')
})

// 4b-1 v4 links predate the ordinary two-pin flag. Decode their actual sparse flag shape.
function legacyLink(saved: BuildState) {
  const flags = { ...saved.flags }
  delete flags[twoFlag]
  const restored = deserializeState(c, serializeState({ ...saved, flags }))
  expect(restored).not.toBeNull()
  return restored!
}

it('retains the installed-PSU guide at 4a-2 and intermediate 4b-1 checkpoints', () => {
  const ids = ['s.psuBracketLock', 's.boardIntoCase', 's.boardSeat', 's.mbScrewsPlace', 's.mbScrewsTighten',
    's.epsCpu', 's.atx24Mb', 's.pciScrews', 's.pciCovers', 's.gpuSeat', 's.gpuScrews']
  const before = (id: string) => stateForStep(beforePcie, id)
  const checkpoints = [...ids.map(before), run(before('s.pciScrews'), ...turns('case.pciScrew2', 1)),
    run(before('s.pciCovers'), put('pciCover2', 'bench.pciCoverDesk2')), run(before('s.gpuSeat'), put('gpu', 'mb.pcie16_1')),
    run(before('s.gpuScrews'), ...turns('case.pciScrew2', 1, 2))]
  const halfTight = run(before('s.mbScrewsTighten'), ...screwHoles.flatMap(h => turns(boardScrew(h), 1)))
  const boardStates = ids.slice(0, ids.indexOf('s.pciCovers')).map(id => ({ id, saved: before(id) }))
  boardStates.push({ id: 's.mbScrewsTighten', saved: halfTight })
  for (const { id, saved } of boardStates) {
    // 4a-2 wrote v3 links, before factory covers, latch, PCI screws or either GPU flag existed.
    const placements = { ...saved.placements }
    delete placements.pciCover2
    delete placements.pciCover3
    const flags = Object.fromEntries(Object.entries(saved.flags).filter(([key]) => !/^(pcie\.|gpu\.|mb\.pcieLatch\.|case\.pciScrew)/.test(key)))
    const link = btoa(JSON.stringify({ v: 3, placements, flags })).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
    const restored = deserializeState(c, link)
    expect(restored).not.toBeNull()
    expect(nextStep(c, restored!)?.id).toBe(id)
  }
  expect(checkpoints.map(state => nextStep(c, legacyLink(state))?.id)).toMatchInlineSnapshot(`
    [
      "s.psuBracketLock",
      "s.boardIntoCase",
      "s.boardSeat",
      "s.mbScrewsPlace",
      "s.mbScrewsTighten",
      "s.epsCpu",
      "s.atx24Mb",
      "s.pciScrews",
      "s.pciCovers",
      "s.gpuSeat",
      "s.gpuScrews",
      "s.pciScrews",
      "s.pciCovers",
      "s.gpuSeat",
      "s.gpuScrews",
    ]
  `)
  // Replayed against 9e5e1b8 with both card screws loose, one engaged, and both tight.
  const seat = before('s.gpuScrews'), openLatch = act('pcieLatch.open')
  const finished = completeState(beforePcie)
  const savedNext = (state: BuildState) => nextStep(c, legacyLink(state))?.id
  expect({
    halfTightBoardScrews: savedNext(halfTight),
    openLatchBeforeScrews: savedNext(run(seat, openLatch)),
    openLatchWithOneTurn: savedNext(run(seat, ...turns('case.pciScrew2', 1), openLatch)),
    openLatchAfterTightening: savedNext(run(finished, openLatch)),
    looseFrameMissingAtxBranch: savedNext(run(legacyBuildWithoutAtxBranch(), ...loosenRear)),
  }).toMatchInlineSnapshot(`
    {
      "halfTightBoardScrews": "s.mbScrewsTighten",
      "looseFrameMissingAtxBranch": "s.atx24Psu",
      "openLatchAfterTightening": "s.gpuSeat",
      "openLatchBeforeScrews": "s.gpuSeat",
      "openLatchWithOneTurn": "s.gpuSeat",
    }
  `)
  // 4b-1 offered to relock the loose frame in both saves. Opening them in 4b-2
  // keeps the remaining GPU work or starts the PCIe repair (captured at d5ebfc1).
  expect(savedNext(run(seat, ...loosenRear))).toBe('s.gpuScrews')
  expect(savedNext(run(finished, ...loosenRear))).toBe('s.pciePsu')
})

it('guides three desktop preconnections before insertion, including the old desktop boundary', () => {
  let state = stateForStep(c, 's.epsPsu')
  for (const id of ['s.epsPsu', 's.atx24Psu', 's.pciePsu', 's.psuInsert', 's.psuBracketLock',
    's.boardIntoCase', 's.boardSeat', 's.mbScrewsPlace', 's.mbScrewsTighten', 's.epsCpu', 's.atx24Mb',
    's.pciScrews', 's.pciCovers', 's.gpuSeat', 's.gpuScrews', 's.pcieGpu', 's.fpPwr', 's.fpPled', 's.fpUsb3', 's.fpUsbc', 's.fpHda',
    's.frontFanChain', 's.frontFanHeader', 's.rearFan', 's.rearFanScrews', 's.rearFanPlug']) {
    const step = nextStep(c, state)
    expect(step?.id).toBe(id)
    state = run(state, ...step!.solution)
  }
  expect(nextStep(c, state)?.id).toBe('s.glassOn')
  expect(state).toEqual(stateForStep(c, 's.glassOn'))
  const desk = legacyLink(stateForStep(beforePcie, 's.psuInsert'))
  expect(desk.placements.psu.slot).toBe('bench.psuDesk')
  expect(nextStep(c, desk)).toMatchObject({ id: 's.pciePsu', title: '在桌上把 PCIe 显卡线插进电源 CPU / PCIe 区',
    certainty: 'hint', rework: ['case.psu.pull'] })
})

const unplugAtx = unplug('atx24Mb'), unplugEps = unplug('epsCpu')
it.each([
  { missing: ['atx10'], repair: 's.atx24Psu', reconnect: branch, boardPlugs: [unplugAtx, unplugEps] },
  { missing: ['epsPsu', 'epsCpu'], repair: 's.epsPsu', reconnect: put('epsPsu', sockets[0]), boardPlugs: [unplugAtx] },
])('keeps $repair active while disconnecting a powered GPU and withdrawing the PSU', ({ missing, repair, reconnect, boardPlugs }) => {
  const build = c.steps.filter(step => !step.firstBoot).flatMap(step => step.solution).filter(a => a.type !== 'place' || !missing.includes(a.part))
  let state = run(createInitialState(c), ...build)
  expect(state.flags[twoFlag]).toBe(true)
  const advance = (action: Action, expected: string | undefined) => {
    state = run(state, action)
    expect(nextStep(c, state)?.id, JSON.stringify(action)).toBe(expected)
  }
  const guidance = () => stepGuidance(c, state, nextStep(c, state))
  expect(nextStep(c, state)).toMatchObject({ id: repair, body: expect.stringContaining('按住弹扣') })
  expect(guidance().arrows[0].stage.part).toBe('atx24Mb')
  for (const action of boardPlugs) advance(action, repair)
  expect(applyAction(c, state, withdraw)).toMatchObject({ ok: false, reason: unplugGpuFirst })
  expect(guidance().arrows.map(row => row.stage.handle)).toEqual(['HANDLE_pcieGpu.body', 'HANDLE_pcieGpu.two'])
  advance(unplug('pcieGpu'), repair)
  expect(guidance().arrows[0].stage.turn).toBe(-1)
  for (const action of loosenRear) advance(action, repair)
  expect(guidance().arrows.map(a => a.stage.handle)).toEqual(['HANDLE_psu.gripN', 'HANDLE_psu.gripS'])
  advance(withdraw, repair)
  expect(guidance().arrows).toEqual([])
  advance(reconnect, 's.psuInsert')
  advance(insert, 's.psuBracketLock')
  const lock = turnAll(psuThumbIds, 2)
  lock.forEach((action, i) => advance(action, i === lock.length - 1 ? 's.epsCpu' : 's.psuBracketLock'))
  advance(cpuEnd, 's.atx24Mb')
  advance(boardEnd, 's.pcieGpu')
  advance(gpuEnd, 's.glassOn')
  expect(state).toEqual(stateForStep(c, 's.glassOn'))
})

it.each([
  { order: 'loosen, ATX, EPS', preparation: [...loosenRear, unplugAtx, unplugEps] },
  { order: 'loosen, EPS, ATX', preparation: [...loosenRear, unplugEps, unplugAtx] },
  { order: 'ATX, EPS, loosen', preparation: [unplugAtx, unplugEps, ...loosenRear] },
  { order: 'EPS, ATX, loosen', preparation: [unplugEps, unplugAtx, ...loosenRear] },
])('guides a completed 4b-1 link through every repair action ($order)', ({ preparation }) => {
  let state = legacyLink(completeState(beforePcie))
  const next = () => nextStep(c, state)
  const advance = (action: Action, expected: string | undefined) => {
    state = run(state, action)
    expect(next()?.id, JSON.stringify(action)).toBe(expected)
  }
  expect(next()?.id).toBe('s.pciePsu')
  for (const action of preparation) advance(action, 's.pciePsu')
  expect(stepGuidance(c, state, next()).arrows.map(a => a.stage.action)).toEqual(['case.psu.pull', 'case.psu.pull'])
  advance(withdraw, 's.pciePsu')
  advance(pcieHead, 's.psuInsert')
  advance(insert, 's.psuBracketLock')
  const lock = turnAll(psuThumbIds, 2)
  lock.forEach((action, i) => advance(action, i === lock.length - 1 ? 's.epsCpu' : 's.psuBracketLock'))
  advance(cpuEnd, 's.atx24Mb')
  advance(boardEnd, 's.pcieGpu')
  advance(gpuEnd, 's.fpPwr')
  expect(state).toEqual(completeState(beforeFrontPanel))
})

it('accepts the correct ends and rejects each snapped cross-fit with the exact keying message', () => {
  const state = run(stateForStep(c, 's.pcieGpu'), unplug('epsCpu'))
  for (const [part, slot] of [['epsCpu', 'gpu.pcie8'], ['pcieGpu', 'mb.atx12v1']]) {
    expect(c.parts.find(p => p.id === part)!.slotKinds).toContain(c.slots.find(s => s.id === slot)!.kind)
    expect(applyAction(c, state, put(part, slot))).toEqual({ ok: false, state, reason: keying })
  }
  expect(run(state, cpuEnd, gpuEnd).placements).toMatchObject({ epsCpu: { slot: 'mb.atx12v1' }, pcieGpu: { slot: 'gpu.pcie8' } })
})

it('renders the legacy six-pin mistake until the full head is unplugged and reseated', () => {
  const rule = c.mistakes.find(m => m.id === 'cables.pcie6Only')!
  const empty = stateForStep(c, 's.pcieGpu'), six = demoState(c, rule.demo)
  const full = run(six, unplug('pcieGpu'), gpuEnd)
  expect(run(empty, gpuEnd)).toEqual(full)
  expect(rule.hint).toContain('两半并齐后整头插回')
  expect(evalCond(rule.when, six)).toBe(true)
  expect(evalCond(rule.when, full)).toBe(false)
  expect(eligibleStages(c, six, 'HANDLE_pcieGpu.two')).toEqual([])
  expect(deserializeState(c, serializeState(six))).toEqual(six)
  expect(run(full, unplug('pcieGpu'))).toEqual(empty)
})

it('requires the inserted PSU and seated card for placement and restoring v4 links', () => {
  const staged = run(stateForStep(c, 's.gpuSeat'), put('gpu', 'mb.pcie16_1'))
  const desk = run(staged, act('gpu.push'), unplug('epsCpu'), unplug('atx24Mb'), ...turnAll(psuThumbIds, 0), withdraw, put('psu', 'bench.psuDesk'))
  for (const state of [staged, desk]) {
    expect(applyAction(c, state, gpuEnd)).toEqual({ ok: false, state, reason: '本演练在电源入仓、显卡落座后连接显卡供电。' })
    expect(deserializeState(c, serializeState({ ...state, placements: { ...state.placements, pcieGpu: { slot: 'gpu.pcie8', rotation: 0 } } }))).toBeNull()
  }
  const empty = stateForStep(c, 's.pcieGpu')
  expect(deserializeState(c, serializeState({ ...empty, flags: { ...empty.flags, [twoFlag]: true } }))).toBeNull()
})

it.each([false, true])('holds the card and PSU while card power is connected (two pins down: %s)', twoDown => {
  const wired = run(stateForStep(c, 's.pcieGpu'), gpuEnd)
  wired.flags[twoFlag] = twoDown
  const withoutBoard = run(wired, unplug('epsCpu'), unplug('atx24Mb'))
  for (const [state, reason] of [[wired, unplugFirst], [withoutBoard, unplugGpuFirst]] as const) {
    expect(canLift(c, state, 'psu')).toEqual({ ok: false, reason })
    for (const action of [withdraw, put('psu', 'bench.psuDesk')]) expect(applyAction(c, state, action)).toEqual({ ok: false, state, reason })
    for (const grip of ['HANDLE_psu.gripN', 'HANDLE_psu.gripS']) {
      expect(eligibleStages(c, state, grip)).toMatchObject([{ wrongHint: reason, live: [] }])
    }
  }
  const state = run(withoutBoard, ...turns('case.pciScrew2', 1, 0), ...turns('case.pciScrew3', 1, 0), act('pcieLatch.open'))
  expect(canLift(c, state, 'gpu')).toEqual({ ok: false, reason: unplugGpuFirst })
  for (const action of [act('gpu.lift'), unplug('gpu')]) expect(applyAction(c, state, action)).toEqual({ ok: false, state, reason: unplugGpuFirst })
  for (const grip of ['HANDLE_gpu.gripN', 'HANDLE_gpu.gripS']) {
    expect(eligibleStages(c, state, grip)).toEqual(expect.arrayContaining([expect.objectContaining({ wrongHint: unplugGpuFirst, certainty: 'hint', live: [] })]))
  }
  const bypass = { ...c, actions: c.actions.map(a => a.id === 'gpu.lift' ? { ...a, blockers: [] } : a) }
  expect(applyAction(bypass, state, act('gpu.lift'))).toEqual({ ok: false, state, reason: unplugGpuFirst })
  expect(run(state, unplug('pcieGpu'), act('gpu.lift'), unplug('gpu')).placements.gpu).toBeUndefined()
})

it.each(sockets)('makes the PCIe PSU head in %s accessible on the desk and at staging, routing only after insertion', slot => {
  const route = c.parts.find(p => p.id === 'pcieGpu')!.tether!.route!
  const active = (state: BuildState) => route.filter(point => evalCond(point.when, state)).map(point => point.node)
  const desk = run(createInitialState(c), ...fitFrame, put('pciePsu', slot))
  const staged = run(desk, stagePsu), installed = run(staged, insert)
  for (const state of [desk, staged]) {
    expect(active(state)).toEqual([])
    expect(run(state, unplug('pciePsu'), put('pciePsu', slot))).toEqual(state)
  }
  expect(active(installed)).toEqual(['ROUTE_case.psu.pcie.relief', 'ROUTE_case.psu.pcie.drop', 'ROUTE_case.shroudGpu', 'ROUTE_case.nativeGpuExit'])
  expect(applyAction(c, installed, unplug('pciePsu'))).toEqual({ ok: false, state: installed, reason: withdrawFirst })
  expect(run(installed, withdraw, unplug('pciePsu')).placements.pciePsu).toBeUndefined()
})
