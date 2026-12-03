import { expect, it } from 'vitest'
import { applyAction, createInitialState } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { createAppStore, currentGuideStep } from '../../app/store'
import { demoState, completeState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState, Content } from '../../engine/types'
import { doAction, put } from '../am5/cooler'
import { buildContent } from '../builds'

const flagship = buildContent({ platform: 'z790', gpu: 'rtx5090fe', psu: 'rm1000x' })
function run(c: Content, s: BuildState, ...actions: Action[]) {
  for (const a of actions) {
    const r = applyAction(c, s, a)
    if (!r.ok) throw Error(r.reason)
    s = r.state
  }
  return s
}
it('LB05 requires thread engagement at all four corners before final compression', () => {
  const at = stateForStep(flagship, 's.aioNuts')
  const first = run(flagship, at, doAction('pump.nut1.to1'))
  expect(applyAction(flagship, first, doAction('pump.nut1.to2'))).toMatchObject({
    ok: false,
    reason: expect.stringContaining('对角'),
  })
  const free = createAppStore(flagship, { state: first }, false)
  free.getState().dispatch(doAction('pump.nut1.to2'))
  expect(free.getState().notice).toContain('去对角')
  const hint = flagship.gestures.find(stage => stage.handle === 'HANDLE_pump.nut1' && !stage.action && evalCond(stage.when,first))
  expect(hint?.wrongHint).toBe(free.getState().notice)
  const engaged = run(flagship, first, ...[2, 3, 4].map((i) => doAction('pump.nut' + i + '.to1')))
  run(flagship, engaged, doAction('pump.nut1.to2'), doAction('pump.nut1.to1'))
})
it('LB12 lets the internal fan daisy chain travel with the radiator', () => {
  let s = stateForStep(flagship, 's.aioRadiatorScrews')
  s = run(flagship, s, put('aioFan2Plug', 'rs120.chain'))
  expect(run(flagship, s, put('aioRadiator', 'case.radiatorDesk')).placements.aioFan2Plug.slot).toBe('rs120.chain')
  s = run(flagship, s, put('aioFan1Plug', 'mb.fan.CPU_OPT'))
  expect(applyAction(flagship, s, put('aioRadiator', 'case.radiatorDesk')).ok).toBe(false)
})
it('LB27/28 unlocks the lid before lifting and exposes a closed lid in radiator repair', () => {
  let s = stateForStep(flagship, 's.aioTop')
  expect(applyAction(flagship, s, put('topPanel', 'case.topDesk')).ok).toBe(false)
  s = run(flagship, s, ...flagship.steps.find((x) => x.id === 's.aioTop')!.solution)
  expect(s.placements.topPanel.slot).toBe('case.topDesk')
  s = stateForStep(flagship, 's.aioLid')
  s = run(flagship, s, doAction('rad.short1.to0'), ...flagship.steps.find((x) => x.id === 's.aioLid')!.solution)
  const repair = flagship.postRules.find((r) => r.id === 'post.aioRadiatorMount')!.repairStep
  expect(Array.isArray(repair) && repair.filter((r) => evalCond(r.when, s)).map((r) => r.step)).toContain('s.aioTop')
  const old = completeState(flagship)
  delete old.flags['aio.topSlid']
  expect(deserializeState(flagship, serializeState(old, 'test'), 'test')?.flags['aio.topSlid']).toBe(false)
})
it.each(['ba120', 'nautilus240'] as const)(
  'LB14–16 starts XL %s with FAN1 occupied and enforces access from the steel side',
  (cooler) => {
    const c = buildContent({ chassis: 'northxl', platform: 'am5', cooler, gpu: 'pulse9060xt', psu: 'rm850x' })
    const s = createInitialState(c)
    expect(s.placements.frontFanUpperPlug?.slot).toBe('case.frontFan.chain')
    expect(applyAction(c, s, { type: 'remove', part: 'frontFanUpperPlug' })).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/钢板|背线/),
    })
    expect(c.postRules.find((r) => r.id === 'post.chaFanEmpty')!.explanation).toMatch(/三把/)
  },
)
it('LB10/20 enables trial movement only while the relevant connection is free', () => {
  const at = stateForStep(flagship, 's.aioRadiatorScrews')
  expect(applyAction(flagship, at, doAction('rad.trial')).ok).toBe(true)
  expect(applyAction(flagship, run(flagship, at, doAction('rad.short1.to1')), doAction('rad.trial')).ok).toBe(false)
  expect(applyAction(flagship, at, doAction('rs1.branch')).ok).toBe(true)
  expect(applyAction(flagship, run(flagship, at, put('aioFan2Plug', 'rs120.chain')), doAction('rs1.branch')).ok).toBe(false)
})
it.each([1, 2, 3, 4, 5])('LB16/27 old v%i links restore the factory access flags', (version) => {
  const old = createInitialState(flagship)
  delete old.flags['aio.topSlid']
  delete old.flags['hub.panelOpen']
  delete old.flags['hub.upright']
  const encoded = Buffer.from(JSON.stringify({ v: version, config: 'legacy', ...old })).toString('base64url')
  const restored = deserializeState(flagship, encoded, 'legacy')
  expect(restored?.flags['aio.topSlid']).toBe(false)
  expect(restored?.flags['hub.panelOpen']).toBe(false)
  expect(restored?.flags['hub.upright']).toBe(false)
})
it('LB29 keeps the factory fork inside its shipping shell until the shell is lifted', () => {
  const c = buildContent({ platform: 'am5', chassis: 'north', cooler: 'nautilus240', gpu: 'pulse9060xt', psu: 'rm850x' })
  const s = stateForStep(c, 's.aioCap')
  expect(applyAction(c, s, doAction('aio.removeIntelFork'))).toMatchObject({ ok: false, reason: expect.stringContaining('罩') })
  run(c, s, doAction('aio.uncap'), doAction('aio.removeIntelFork'))
})

it.each(['nm790', 'nm790-dm008'] as const)(
  'LB16 guides the complete FAN1 service and closes the cable side for %s',
  (storage) => {
    const c = buildContent({
      platform: 'z790',
      chassis: 'northxl',
      cooler: 'nautilus360',
      gpu: 'rtx5070fe',
      psu: 'rm850x',
      storage,
    })
    const rule = c.postRules.find((r) => r.id === 'post.chaFanEmpty')!
    const store = createAppStore(c, { state: demoState(c, rule.demo) }, false)
    store.getState().repair(rule.id)
    expect(store.getState().repairRule).toBe(rule)
    const seen: Action[] = []
    for (let i = 0; i < 20 && store.getState().repairRule; i++) {
      const action = currentGuideStep(store.getState())?.solution[0]
      expect(action, 'next service action').toBeDefined()
      const res = store.getState().dispatch(action!)
      expect(res.ok, res.ok ? '' : res.reason).toBe(true)
      seen.push(action!)
    }
    expect(seen).toContainEqual(put('frontFanUpperPlug', 'case.frontFan.chain'))
    expect(store.getState().repairRule).toBeNull()
    const end = store.getState().build
    expect(end.flags[storage === 'nm790' ? 'hub.upright' : 'storage.upright']).toBe(false)
    if (storage === 'nm790') expect(end.flags['hub.panelOpen']).toBe(false)
    else expect(end.placements.sataSteel.slot).toBe('case.steel')
  },
)

it('LB01/07/08/11/13/31 ties instructions and fault text to the selected case and original kit', () => {
  for (const [chassis, cooler, sku] of [
    ['north', 'nautilus240', 'CW-9060088-WW'],
    ['northxl', 'nautilus360', 'CW-9060089-WW'],
  ] as const) {
    const c = buildContent({ platform: 'z790', chassis, cooler, gpu: 'rtx5070fe', psu: 'rm850x' })
    const step = (id: string) => c.steps.find((s) => s.id === 's.' + id)!
    expect(step('aioStand').body).toContain(sku)
    expect(step('aioStand').sources.some((s) => s.note?.includes('背板'))).toBe(true)
    expect(step('aioPumpLead').body).toContain(sku)
    expect(step('aioRadiator').body).toMatch(/试装.*VRM.*EPS/)
    expect(step('aioRadiator').variantNote).toMatch(/接头.*机尾.*高于泵/)
    expect(step('aioRadiatorScrews').body).toMatch(/EPS.*扇叶/)
    expect(step('aioFanLeads').variantNote).toMatch(/K 延长线.*估算/)
    if (chassis === 'north') {
      const rule = c.postRules.find((r) => r.id === 'post.chaFanEmpty')!
      expect(rule.explanation).toMatch(/本演练.*CHA_FAN2/)
      expect(rule.explanation).not.toContain('分开上板')
    }
  }
})

it('LB16 keeps the graphics bracket secured while turning an NVMe-only XL for FAN1 service', () => {
  const s = stateForStep(flagship, 's.gpuScrews')
  const attempt = applyAction(flagship, s, doAction('hub.stand'))
  expect(attempt).toMatchObject({ ok: false, reason: expect.stringContaining('挡板螺丝') })
  const secured = run(flagship, s, ...flagship.steps.find((step) => step.id === 's.gpuScrews')!.solution)
  const stood = run(flagship, secured, doAction('hub.stand'))
  const released = run(flagship, stood, doAction('case.pciScrew2.to1'))
  expect(applyAction(flagship, released, doAction('hub.lower'))).toMatchObject({
    ok: false,
    reason: expect.stringContaining('挡板螺丝'),
  })
})
