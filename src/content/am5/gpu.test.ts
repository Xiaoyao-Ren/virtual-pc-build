import { expect, it } from 'vitest'
import { applyAction, canLift, createInitialState } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { isStepDone, nextStep } from '../../engine/guide'
import { pickHandleAction } from '../../engine/handles'
import { targetPoses } from '../../engine/poses'
import { demoState, stateForStep } from '../../engine/presets'
import type { Action, BuildState } from '../../engine/types'
import { eligibleStages } from '../../interaction/gesture'
import { boardGrips, boardPhase, caseModel } from './case'
import { doAction as act, put, turns } from './cooler'
import { selectPosition } from './flags'
import { am5Content as c } from './index'

const rows = [2, 3]
const loosen = (i: number) => turns('case.pciScrew' + i, 1, 0)
const tighten = (i: number) => turns('case.pciScrew' + i, 1, 2)
const park = (i: number) => put('pciCover' + i, 'bench.pciCoverDesk' + i)
const placeGpu = put('gpu', 'mb.pcie16_1')
const remove = (part: string): Action => ({ type: 'remove', part })
const grips = ['HANDLE_gpu.gripN', 'HANDLE_gpu.gripS']
const latch = 'HANDLE_mb.pcieLatch'
const beforeGpu = () => stateForStep(c, 's.pciScrews')
const beforeSeat = () => stateForStep(c, 's.gpuSeat')
const refitGlass = [put('glassPanel', 'case.side'), act('case.glass.flatten'), act('case.glass.close')]
const parkGlass = [act('case.glass.slide'), act('case.glass.tilt'), put('glassPanel', 'bench.glassDesk')]

function run(state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return state
}

function blocked(state: BuildState, action: Action, reason: string) {
  expect(applyAction(c, state, action)).toEqual({ ok: false, state, reason })
}

function clickLatch(state: BuildState) {
  return run(state, act(pickHandleAction(c, state, latch)!))
}

it('registers the GPU hardware and four steps with their named work areas', () => {
  expect(c.parts.find(p => p.id === 'gpu')).toMatchObject({ name: 'DUAL RTX 5060 Ti 显卡', slotKinds: ['pcieX16'], rotations: [0], grips })
  expect(c.parts.find(p => p.id === 'gpu')!.carryHeight).toBeGreaterThan(caseModel.rimHeight)
  for (const row of rows) {
    expect(c.parts.find(p => p.id === 'pciCover' + row)).toMatchObject({ name: 'PCI 挡片', anchored: true, slotKinds: ['pciCover'] })
  }
  const afterAtx = c.steps.slice(c.steps.findIndex(s => s.id === 's.atx24Mb') + 1, c.steps.findIndex(s => s.id === 's.gpuScrews') + 1)
  expect(afterAtx.map(({ id, title, framing }) => [id, title, framing])).toEqual([
    ['s.pciScrews', '拧下 PCIEX16_1 对应的两片挡片螺丝', 'case'], ['s.pciCovers', '抽出两片挡片，放到桌上', 'case'],
    ['s.gpuSeat', '打开槽尾卡扣，把显卡对准插槽垂直推到底', 'board'], ['s.gpuScrews', '用原来的两颗螺丝锁住显卡挡板', 'case'],
  ])
})

it('installs the card with the original screws and restores the starting hardware in reverse', () => {
  const initial = beforeGpu()
  const clear = run(initial, ...rows.flatMap(loosen), ...rows.map(park))
  const closed = clickLatch(clear)
  expect(closed.flags['mb.pcieLatch.closed']).toBe(true)
  const staged = run(clickLatch(closed), placeGpu)
  const poses = targetPoses(c, staged)
  expect(poses['gpu:PIVOT_gpu.seat'].pos).toEqual([0, .010, 0])
  expect(poses['motherboard:PIVOT_mb.pcieLatch'].rot).toEqual([{ axis: 'z', deg: -19 }])
  for (const grip of grips) {
    const [push] = eligibleStages(c, staged, grip)
    expect(push).toMatchObject({ action: 'gpu.push', dragOff: true, axis: [0, -1, 0], live: [
      { node: 'PIVOT_gpu.seat' }, { part: 'motherboard', node: 'PIVOT_mb.pcieLatch', range: [.65, 1] },
    ] })
    expect(push.sound).toBe('snap')
  }
  const seated = run(staged, act('gpu.push'))
  expect(seated.flags).toMatchObject({ 'gpu.seated': true, 'mb.pcieLatch.closed': true })
  const complete = run(seated, ...rows.flatMap(tighten), put('pcieGpu', 'gpu.pcie8'))
  expect(complete).toEqual(stateForStep(c, 's.fpPwr'))
  expect(nextStep(c, complete)?.id).toBe('s.fpPwr')
  for (const step of c.steps.slice(0, c.steps.findIndex(s => s.id === 's.fpPwr'))) expect(isStepDone(step, complete), step.id).toBe(true)
  for (const rule of [...c.mistakes, ...c.postRules]) expect(evalCond(rule.when, demoState(c, rule.demo)), rule.id).toBe(true)

  const unlocked = clickLatch(run(complete, remove('pcieGpu'), ...rows.flatMap(loosen)))
  expect(unlocked.flags['gpu.seated']).toBe(true)
  for (const grip of grips) {
    const lift = eligibleStages(c, unlocked, grip).find(stage => stage.action === 'gpu.lift')
    expect(lift).toMatchObject({ action: 'gpu.lift', axis: [0, 1, 0], live: [{ node: 'PIVOT_gpu.seat' }] })
  }
  const raised = run(unlocked, act('gpu.lift'))
  expect(raised).toEqual(staged)
  const restored = run(raised, remove('gpu'), ...rows.map(i => put('pciCover' + i, 'case.pci' + i)), ...rows.flatMap(tighten))
  expect(restored).toEqual(initial)
})

it.each(rows)('only the screw in hole %i holds its cover, including after the covers are swapped', i => {
  const j = i === 2 ? 3 : 2
  const partial = run(beforeGpu(), ...turns('case.pciScrew' + i, 1))
  blocked(partial, park(i), '先拧下这片挡片的螺丝')
  const oneOut = run(partial, ...turns('case.pciScrew' + i, 0), park(i))
  blocked(oneOut, park(j), '先拧下这片挡片的螺丝')
  blocked(oneOut, placeGpu, '先拆下对应的两片 PCI 挡片')
  const swapped = run(oneOut, ...loosen(j), put('pciCover' + j, 'case.pci' + i), ...tighten(i))
  blocked(swapped, park(j), '先拧下这片挡片的螺丝')
})

it.each(rows)('parks screw %i at 16 mm, requires a cover or a seated card to turn it', i => {
  const id = 'case.pciScrew' + i
  const state = beforeSeat()
  expect(targetPoses(c, state)['case:PIVOT_' + id].pos).toEqual([0, .016, 0])
  for (const candidate of [state, run(state, placeGpu)]) {
    expect(applyAction(c, candidate, act(id + '.to1')).ok).toBe(false)
    expect(eligibleStages(c, candidate, 'HANDLE_' + id).filter(s => s.action)).toEqual([])
  }
  const fitted = run(state, placeGpu, act('gpu.push'))
  const [start] = eligibleStages(c, fitted, 'HANDLE_' + id)
  expect(start.turnRadiusPx).toBeGreaterThanOrEqual(50)
  expect(start.live[0].from.pos).toEqual([0, .016, 0])
  const partial = run(fitted, act(id + '.to1'))
  expect(targetPoses(c, partial)['case:PIVOT_' + id].pos![1]).toBeCloseTo(.00079375, 8)
  for (const s of [partial, run(partial, act(id + '.to2'))]) {
    blocked(s, act('gpu.lift'), '先拧下显卡挡板的两颗螺丝')
    blocked(s, remove('gpu'), '先拧下显卡挡板的两颗螺丝')
    for (const grip of grips) expect(eligibleStages(c, s, grip)).toMatchObject([{ wrongHint: '先拧下显卡挡板的两颗螺丝', live: [] }])
  }
})

it('requires releasing the latch before lifting, and lifting before removing the card', () => {
  const seated = run(beforeSeat(), placeGpu, act('gpu.push'))
  for (const a of [act('gpu.lift'), remove('gpu')]) blocked(seated, a, '先按下槽尾卡扣')
  for (const grip of grips) expect(eligibleStages(c, seated, grip)).toMatchObject([{ wrongHint: '先按下槽尾卡扣', live: [] }])
  expect(applyAction(c, clickLatch(seated), remove('gpu')).ok).toBe(false)
})

it('requires an open latch to press, and clear PCI positions to install the card or either cover', () => {
  blocked(beforeGpu(), placeGpu, '先拆下对应的两片 PCI 挡片')
  const staged = run(clickLatch(beforeSeat()), placeGpu)
  blocked(staged, act('gpu.push'), '先打开槽尾卡扣')
  for (const grip of grips) expect(eligibleStages(c, staged, grip)).toMatchObject([{ certainty: 'hint', wrongHint: '先打开槽尾卡扣', live: [] }])
  for (const state of [staged, run(clickLatch(staged), act('gpu.push'))]) {
    for (const i of rows) blocked(state, put('pciCover' + i, 'case.pci' + i), '先拆下显卡')
  }
})

it('requires an open case and a motherboard lying flat in its tray', () => {
  const ready = beforeSeat()
  blocked(run(ready, put('glassPanel', 'case.side')), placeGpu, '先拆下玻璃侧板')
  for (const phase of ['staged', 'pushed'] as const) {
    blocked({ ...ready, flags: { ...ready.flags, ...selectPosition(boardPhase, phase) } },
      placeGpu, '本演练在主板入箱落平后装显卡。')
  }
  blocked({ ...ready, placements: { ...ready.placements, motherboard: { slot: 'desk.board', rotation: 0 } } },
    placeGpu, '本演练在主板入箱落平后装显卡。')
})

it.each([
  ['gpu.push', []],
  ['gpu.lift', [act('gpu.push'), act('pcieLatch.open')]],
  ['pcieLatch.open', [act('gpu.push')]],
  ['gpu.reseat', [act('gpu.push'), act('pcieLatch.open')]],
] as const)('blocks %s after the glass is fitted over the card', (action, setup) => {
  const state = run(beforeSeat(), placeGpu, ...setup, ...refitGlass)
  const reason = '先拆下玻璃侧板'
  blocked(state, act(action), reason)
  if (action.startsWith('pcieLatch')) {
    expect(pickHandleAction(c, state, latch)).toBe(action)
  } else {
    for (const grip of grips) {
      expect(eligibleStages(c, state, grip).every(stage => stage.wrongHint === reason && !stage.live.length)).toBe(true)
    }
    expect(canLift(c, state, 'gpu')).toEqual({ ok: false, reason })
  }
  const accessible = run(state, ...parkGlass)
  expect(applyAction(c, accessible, act(action)).ok).toBe(true)
})

it.each(rows.flatMap(row => [
  { row, operation: 'screw turn', base: 's.pciScrews', action: act('case.pciScrew' + row + '.to1') },
  { row, operation: 'cover lift', base: 's.pciCovers', action: park(row) },
  { row, operation: 'cover place', base: 's.gpuSeat', action: put('pciCover' + row, 'case.pci' + row) },
]))('blocks PCI $row $operation after the glass is fitted', ({ row, operation, base, action }) => {
  const closed = run(stateForStep(c, base), ...refitGlass)
  const reason = '先拆下玻璃侧板'
  blocked(closed, action, reason)
  if (operation === 'screw turn') expect(eligibleStages(c, closed, 'HANDLE_case.pciScrew' + row)).toEqual([])
  if (operation === 'cover lift') expect(canLift(c, closed, 'pciCover' + row)).toEqual({ ok: false, reason })
  expect(applyAction(c, run(closed, ...parkGlass), action).ok).toBe(true)
})

it.each([
  { operation: 'plug', setup: [], action: put('pcieGpu', 'gpu.pcie8') },
  { operation: 'unplug', setup: [put('pcieGpu', 'gpu.pcie8')], action: remove('pcieGpu') },
])('blocks the GPU power $operation until the glass is removed', ({ setup, action }) => {
  const closed = run(stateForStep(c, 's.pcieGpu'), ...setup, ...refitGlass)
  const reason = '先拆下玻璃侧板'
  expect(applyAction(c, closed, action)).toMatchObject({ ok: false, reason })
  expect(applyAction(c, run(closed, ...parkGlass), action).ok).toBe(true)
})

it('lets the user toggle the empty latch on a desk-mounted board while the case is closed', () => {
  const desk = createInitialState(c)
  const closed = clickLatch(desk)
  expect(closed.flags['mb.pcieLatch.closed']).toBe(true)
  expect(clickLatch(closed)).toEqual(desk)
})

it('explains the simulated power route with the board on the desk', () => {
  const desk = run(createInitialState(c), put('pciePsu', 'psu.cpuPcie1'))
  blocked(desk, put('pcieGpu', 'gpu.pcie8'), '本演练在电源入仓、显卡落座后连接显卡供电。')
})

it('returns the guide to GPU seating when unlatched and completes it with a seating stroke', () => {
  const finished = stateForStep(c, 's.glassOn')
  const unlocked = clickLatch(finished)
  expect(unlocked.flags['gpu.seated']).toBe(true)
  expect(nextStep(c, unlocked)?.id).toBe('s.gpuSeat')
  expect(applyAction(c, unlocked, act('pcieLatch.close')).ok).toBe(false)
  const relocked = run(unlocked, act('gpu.reseat'))
  expect(relocked).toEqual(finished)
  expect(nextStep(c, relocked)?.id).toBe('s.glassOn')
})

it.each(['lift', 'pull'])('checks board power, then the card, before board %s or a direct tray move', stroke => {
  const connected = run(beforeSeat(), placeGpu)
  for (const [s, reason] of [[connected, '先拔下主板上的电源线'],
    [run(connected, remove('epsCpu'), remove('atx24Mb')), '先拆下显卡']] as const) {
    const state = { ...s, flags: { ...s.flags, ...selectPosition(boardPhase, stroke === 'lift' ? 'seated' : 'pushed') } }
    blocked(state, act('case.board.' + stroke), reason)
    blocked(state, put('motherboard', 'desk.board'), reason)
    expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason })
    for (const handle of boardGrips) expect(eligibleStages(c, state, handle)).toEqual([])
  }
})
