import { expect, it } from 'vitest'
import { applyAction } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import { am5Content } from '../am5'
import { doAction, put } from '../am5/cooler'
import { validateContent } from '../validate'
import { withIntelPlatform } from './platform'

const c = withIntelPlatform(am5Content)
it('enforces removing the LGA1700 lever sleeve before the first lock', () => {
  const state = stateForStep(c, 's.intelLeverSleeve')
  expect(applyAction(c, state, doAction('lever.pushDown.flatten')).ok).toBe(false)
  const ready = applyAction(c, state, doAction('intel.removeLeverSleeve'))
  expect(ready.ok).toBe(true)
  expect(applyAction(c, ready.state, doAction('lever.pushDown.flatten')).ok).toBe(true)
  expect(am5Content.initialFlags).not.toHaveProperty('mb.socket.leverSleeveRemoved')
})

it('allows either EPS cable in either board connector and restores swapped placements', () => {
  const state = stateForStep(c, 's.epsCpu')
  const swapped = applyAction(c, state, put('epsCpu2', 'mb.atx12v1'))
  expect(swapped.ok).toBe(true)
  expect(applyAction(c, state, put('pcieGpu', 'mb.atx12v1')).ok).toBe(false)
  const done = applyAction(c, swapped.state, put('epsCpu', 'mb.atx12v2'))
  expect(done.ok).toBe(true)
  expect(evalCond(c.steps.find((s) => s.id === 's.epsCpu2')!.done, done.state)).toBe(true)
  expect(deserializeState(c, serializeState(done.state))).toEqual(done.state)
})

it('replays the Intel installation and both EPS POST repairs', () => {
  expect(validateContent(c)).toEqual([])
  expect(completeState(c).placements.epsCpu2.slot).toBe('mb.atx12v2')
  for (const id of ['post.singleEps', 'post.noEps']) {
    const rule = c.postRules.find((r) => r.id === id)!
    expect(evalCond(rule.when, demoState(c, rule.demo))).toBe(true)
  }
})

it('opens the E21279 page for each M.2 action, AAFP, PANEL and PnP cap return', () => {
  const page = (row: { sources?: { id: string }[] }) => row.sources?.flatMap(ref =>
    c.sources.find(s => s.id === ref.id)?.url.match(/E21279.*#page=(\d+)$/)?.[1] ?? [])
  for (const [id, p] of Object.entries({
    's.m2Loosen': '41', 's.m2Heatsink': '41', 's.m2Pad': '42', 's.m2LatchOpen': '42',
    's.m2Insert': '42', 's.m2Lock': '42', 's.m2Film': '46', 's.m2Return': '46', 's.m2Tighten': '46',
    's.fpHda': '31', 's.fpPwr': '32', 's.fpPled': '32', 's.storeCover': '16',
  })) expect(page(c.steps.find(s => s.id === id)!), id).toContain(p)
  expect(page(c.steps.find(s => s.id === 's.storeCover')!)).toContain('36')
  expect(page(c.postRules.find(r => r.id === 'post.frontAudio')!)).toContain('31')
})

it('keeps the BA120 spacer, slider and rework directions specific to the fitted kit', async () => {
  const { buildContent } = await import('../builds')
  const air = buildContent({ platform: 'z790', gpu: 'dual5060ti', psu: 'rm850x', cooler: 'ba120' })
  const sourceIds = (id: string) => air.postRules.find(r => r.id === id)!.sources.map(r => r.id)
  for (const side of ['E', 'W']) {
    const target = 'mb.cooler.bracket' + side
    expect(applyAction(air, stateForStep(air, 's.baStand'), put('coolerBracket' + side, target))).toMatchObject({
      ok: false, reason: expect.stringContaining('四个蓝色 M 胶柱'),
    })
    expect(am5Content.slots.find(s => s.id === target)?.blockedReason).toContain('红色')
  }
  expect(applyAction(air, stateForStep(air, 's.coolerBrackets'), { type: 'remove', part: 'aioBackplate' })).toMatchObject({
    ok: false, reason: expect.stringMatching(/E 螺丝.*D 支架.*M 胶柱.*板托.*C 背板/),
  })
  expect(air.steps.find(s => s.id === 's.baBackplate')?.body).toMatch(/四角.*推到 1700 位置/)
  expect(air.steps.find(s => s.id === 's.coolerBracketScrews')?.body).toMatch(/预放.*配件包取四颗 E/)
  expect(air.steps.find(s => s.id === 's.rearFanPlug')?.body).toMatch(/CPU 插座左下.*M.2_1 散热片上方/)
  expect(sourceIds('post.coolerOldPaste')).toEqual(expect.arrayContaining(['intel.tim', 'thermalright.ba120se.intel']))
  expect(sourceIds('post.coolerOldPaste').some(id => id.startsWith('amd.'))).toBe(false)
})
