import { expect, it } from 'vitest'
import { createAppStore, currentGuideStep } from '../../app/store'
import { applyAction } from '../../engine/apply'
import { isStepDone, nextStep } from '../../engine/guide'
import { activeMistakes } from '../../engine/mistakes'
import { evaluatePost } from '../../engine/post'
import { stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { offeredActions } from '../__fixtures__/offered-actions'
import { stepGuidance } from '../../scene/step-guidance'
import { am5Content as c } from './index'
import { doAction as act, put } from './cooler'
import { dimmSlot, seatFlag } from './flags'

function run(state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return state
}
const before = (step: string) => stateForStep(c, step)
const step = (id: string) => c.steps.find(s => s.id === id)!
const remove = (part: string): Action => ({ type: 'remove', part })

it.each(['s.m2Pad', 's.rearFan'])('skips %s in one press and restores the choice from v4', id => {
  const store = createAppStore(c, { state: before(id) }, true)
  store.getState().skipOptional()
  const saved = store.getState().build
  const restored = deserializeState(c, serializeState(saved))!
  for (const name of id === 's.m2Pad' ? [id] : [id, 's.rearFanScrews', 's.rearFanPlug']) {
    expect(isStepDone(step(name), restored)).toBe(true)
  }
  expect(nextStep(c, restored)?.id).toBe(id === 's.m2Pad' ? 's.m2LatchOpen' : 's.glassOn')
  if (id === 's.rearFan') {
    expect(nextStep(c, run(restored, step(id).solution[0]))?.id).toBe('s.rearFanScrews')
    const boot = run(restored, ...c.steps.slice(c.steps.indexOf(step('s.glassOn'))).flatMap(s => s.solution))
    expect(nextStep(c, boot)).toBeNull()
    expect(evaluatePost(c, boot)).toMatchObject({ screen: 'bios', warnings: [] })
  }
  store.getState().jumpTo(id)
  expect(isStepDone(step(id), store.getState().build)).toBe(false)
})

it('repairs a v4 six-pin connection by unplugging and placing the whole head once', () => {
  const whole = run(before('s.pcieGpu'), put('pcieGpu', 'gpu.pcie8'))
  expect(isStepDone(step('s.pcieGpu'), whole)).toBe(true)
  const old = deserializeState(c, serializeState({ ...whole, flags: { ...whole.flags, 'pcie.twoSeated': false } }))!
  expect(offeredActions(old, nextStep(c, old)!)).toContainEqual(remove('pcieGpu'))
  expect(run(old, remove('pcieGpu'), put('pcieGpu', 'gpu.pcie8'))).toEqual(whole)
})

it('ejects both DIMM ends level and repairs the actual stick in an occupied slot', () => {
  const base = before('s.glassOn')
  const swapped = { ...base, placements: { ...base.placements, ram1: base.placements.ram2, ram2: base.placements.ram1 } }
  const raised = run(swapped, act('latch.A2.open.eject'))
  expect(raised.flags[seatFlag('A2', 'b')]).toBe(false)
  expect(nextStep(c, raised)?.solution[0]).toEqual(act('dimm.A2.press'))
  const misplaced = run(raised, act('latch.A1.open'), put('ram2', dimmSlot('A1')))
  const store = createAppStore(c, { state: misplaced }, true)
  store.getState().repair('post.unseatedRam')
  expect(currentGuideStep(store.getState())?.solution[0]).toEqual(act('dimm.A1.press'))
})

it('accepts an angled SSD before opening the tail latch and waits to flatten it', () => {
  const inserted = run(before('s.m2Pad'), put('m2ssd', 'mb.m2_1'), act('m2.ssd.insert'))
  expect(applyAction(c, inserted, act('m2.ssd.press')).ok).toBe(false)
  expect(activeMistakes(c, inserted).map(m => m.id)).not.toContain('m2.noPad')
})

it('requires a seating stroke after releasing the PCIe latch on an installed GPU', () => {
  const open = run(before('s.glassOn'), act('pcieLatch.open'))
  expect(applyAction(c, open, act('pcieLatch.close')).ok).toBe(false)
  expect(offeredActions(open, nextStep(c, open)!)).toContainEqual(act('gpu.reseat'))
})

it('keeps the first ATX branch and the staged PSU orientation out of mistake feedback', () => {
  const first = run(before('s.atx24Psu'), put('atx24Psu', 'psu.mb18'))
  expect(activeMistakes(c, first).map(m => m.id)).not.toContain('cables.atx10Missing')
  const staged = run(first, put('psu', 'case.psu', 180))
  expect(activeMistakes(c, staged).map(m => m.id)).not.toContain('psu.fanUp')
  const insertion = run(before('s.psuInsert'), put('psu', 'case.psu', 180))
  expect(nextStep(c, insertion)?.body).toBe(step('s.psuInsert').body)
})

it('tracks the upper and lower front fans independently on two chassis headers', () => {
  const split = run(before('s.rearFan'), put('frontFanUpperPlug', 'mb.fan.CHA_FAN3'))
  expect(isStepDone(step('s.frontFanChain'), split)).toBe(true)
  const one = run(split, remove('frontFanLowerPlug'))
  const powered = { ...one, flags: { ...one.flags, 'power.on': true } }
  const fan = evaluatePost(c, powered).warnings.find(r => r.id === 'post.chaFanEmpty')!
  expect(fan.message).toContain('下前扇')
  expect(fan.message).not.toContain('上前扇')
})

it('guides the missing or swapped centre locator before putting the board into the case', () => {
  const desk = before('s.boardIntoCase')
  const vacant = run(desk, ...[2, 1, 0].map(n => act('case.hole.H.to' + n)), remove('standoff.H'))
  expect(nextStep(c, vacant)?.solution[0]).toEqual(put('standoff.H', 'case.hole.H'))
  const ordinary = run(vacant, put('standoff.spare', 'case.hole.H'))
  expect(nextStep(c, ordinary)?.solution[0]).toEqual(remove('standoff.spare'))
})

it('uses different refusal reasons for the correct housing turned sideways and a wrong cable', () => {
  const state = before('s.pcieGpu')
  expect(applyAction(c, state, put('pcieGpu', 'gpu.pcie8', 180))).toMatchObject({ ok: false, reason: expect.stringContaining('弹扣') })
  expect(applyAction(c, state, put('epsCpu', 'gpu.pcie8'))).toMatchObject({ ok: false, reason: expect.stringContaining('EPS') })
})

it('does not send a desk board to the case covers or glass before explaining the simulated GPU route', () => {
  expect(applyAction(c, before('s.ram'), put('gpu', 'mb.pcie16_1'))).toMatchObject({ ok: false, reason: expect.stringMatching(/^本演练/) })
})

it('opens an empty locked socket before offering a CPU', () => {
  const store = createAppStore(c, { state: before('s.openLever') }, true)
  store.getState().repair('post.noCpu')
  expect(currentGuideStep(store.getState())?.id).toBe('s.openLever')
})

it('guides two occupied non-recommended slots back to A2 and B2 with straight withdrawal cues', () => {
  let state = before('s.ram')
  for (const [part, name] of [['ram2', 'A1'], ['ram1', 'B1']] as const) {
    state = run(state, act('latch.' + name + '.open'), put(part, dimmSlot(name)), act('dimm.' + name + '.press'))
  }
  let moves = 0
  for (let n = 0; n < 16; n++) {
    const guide = nextStep(c, state)!
    if (!['s.ram', 's.ramB2'].includes(guide.id)) break
    const action = offeredActions(state, guide).find(a => applyAction(c, state, a).ok)
    expect(action, guide.id).toBeDefined()
    if (action?.type === 'place') {
      const arrows = stepGuidance(c, state, guide).arrows
      expect(arrows.map(a => a.stage.axis)).toEqual([[0, 1, 0], [0, 1, 0]])
      moves++
    }
    state = run(state, action!)
  }
  expect(moves).toBe(2)
  expect(isStepDone(step('s.ram'), state) && isStepDone(step('s.ramB2'), state)).toBe(true)
})

it('guides a loose extra support before the board drop', () => {
  const loose = run(before('s.boardIntoCase'), put('standoff.spare', 'case.hole.B'), act('case.hole.B.to1'))
  expect(offeredActions(loose, nextStep(c, loose)!)).toContainEqual(act('case.hole.B.to0'))
})

it('selects an empty modular socket even when the other harness took the preferred socket', () => {
  const alternate = run(before('s.epsPsu'), put('pciePsu', 'psu.cpuPcie1'))
  expect(offeredActions(alternate, nextStep(c, alternate)!)).toContainEqual(put('epsPsu', 'psu.cpuPcie2'))
})

it.each([
  ['post.noEps', 'epsPsu'], ['post.no24', 'atx24Psu'], ['post.gpuNoPower', 'pciePsu'],
])('repairs %s when its harness is also missing from the installed PSU', (id, host) => {
  const missing = run(before('s.glassOn'), ...['epsCpu', 'pcieGpu', 'atx24Mb'].map(remove),
    ...['psuBracket.thumbT', 'psuBracket.thumbB'].flatMap(screw => [1, 0].map(n => act(screw + '.to' + n))),
    act('case.psu.pull'), ...(host === 'atx24Psu' ? [remove('atx10')] : []), remove(host), act('case.psu.push'))
  const store = createAppStore(c, { state: missing }, true)
  store.getState().repair(id)
  for (let n = 0; store.getState().repairRule && n < 40; n++) {
    const state = store.getState()
    const guide = currentGuideStep(state)!
    const action = offeredActions(state.build, guide).find(a => applyAction(c, state.build, a).ok)
    expect(action, id + ' ' + guide.id).toBeDefined()
    expect(state.dispatch(action!).ok).toBe(true)
  }
  expect(store.getState().repairRule).toBeNull()
})

it('shows only the connected lead in each ATX repair instruction', () => {
  const first = run(before('s.atx24Psu'), put('atx24Psu', 'psu.mb18'))
  expect(nextStep(c, first)?.body).toMatch(/^把同一根线的 10 针头/)
  const fault = run(before('s.glassOn'), ...['epsCpu', 'pcieGpu', 'atx24Mb'].map(remove),
    ...['psuBracket.thumbT', 'psuBracket.thumbB'].flatMap(screw => [1, 0].map(n => act(screw + '.to' + n))),
    act('case.psu.pull'), remove('atx10'), act('case.psu.push'), put('pcieGpu', 'gpu.pcie8'))
  const store = createAppStore(c, { state: fault }, true)
  store.getState().repair('post.only18')
  const guide = currentGuideStep(store.getState())!
  expect(guide.body).toContain('拔下显卡 6+2 针头')
  expect(guide.body).not.toMatch(/EPS|板端/)
})
