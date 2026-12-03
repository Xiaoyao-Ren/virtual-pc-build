import { expect, it } from 'vitest'
import { currentGuideStep } from '../../app/store'
import { evalCond } from '../../engine/cond'
import { matchesStepTurn } from '../../engine/guide'
import { buildContent } from '../builds'
import { put, doAction, turns } from '../am5/cooler'
import { applyAction } from '../../engine/apply'
import { evaluatePost } from '../../engine/post'
import { demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState, Content } from '../../engine/types'
import { validateContent } from '../validate'

function replay(c: Content, initial: BuildState, actions: Action[]) {
  return actions.reduce((s, a) => {
    const r = applyAction(c, s, a)
    if (!r.ok) throw new Error(JSON.stringify(a) + ' ' + r.reason)
    return r.state
  }, initial)
}

it.each(['am5', 'z790'] as const)(
  'mounts all three ears and installs and releases the L-shaped support on %s',
  (platform) => {
    const c = buildContent({ platform, gpu: 'pulse9070xt', psu: 'rm850x' })
    expect(validateContent(c)).toEqual([])
    const before = stateForStep(c, 's.pciCovers')
    expect(before.flags['case.pciScrew4.turn0']).toBe(true)
    let open = replay(
      c,
      before,
      ['2', '3'].map((i) => put('pciCover' + i, 'bench.pciCoverDesk' + i)),
    )
    expect(applyAction(c, open, put('gpu', 'mb.pcie16_1')).ok).toBe(false)
    open = replay(c, open, [
      put('pciCover4', 'bench.pciCoverDesk4'),
      put('gpu', 'mb.pcie16_1'),
      doAction('gpu.push'),
      put('gpuSupport', 'gpu.support'),
    ])
    const installed = replay(
      c,
      open,
      ['s.gpuScrews', 's.gpuSupportPad'].flatMap((id) => c.steps.find((s) => s.id === id)!.solution),
    )
    expect(applyAction(c, installed, { type: 'remove', part: 'gpuSupport' }).ok).toBe(false)
    const loose = replay(c, installed, [
      ...turns('support.screw', 1, 0),
      ...[2, 3, 4].flatMap((i) => turns('case.pciScrew' + i, 1, 0)),
      doAction('pcieLatch.open'),
    ])
    expect(applyAction(c, loose, doAction('gpu.lift')).ok).toBe(false)
    expect(
      replay(c, loose, [{ type: 'remove', part: 'gpuSupport' }, doAction('gpu.lift')]).flags['support.adjusted'],
    ).toBe(false)
    const supportWarnings = ['post.unsupportedGpu', 'post.supportPadLoose']
    for (const id of supportWarnings) {
      const post = evaluatePost(c, demoState(c, c.postRules.find((r) => r.id === id)!.demo))
      expect(post.screen).toBe('bios')
      expect(post.warnings.map((r) => r.id)).toContain(id)
    }
  },
)

it.each(['am5', 'z790'] as const)(
  'recognizes either eight-pin lead in either port and repairs each missing lead on %s',
  (platform) => {
    const c = buildContent({ platform, gpu: 'pulse9070xt', psu: 'rm1000x' })
    const start = stateForStep(c, 's.pcieGpu')
    for (const natural of [true, false]) {
      const placements = [
        put(natural ? 'pcieGpu' : 'pcieGpu2', 'gpu.pcie8'),
        put(natural ? 'pcieGpu2' : 'pcieGpu', 'gpu.pcie8b'),
      ]
      const installed = replay(c, start, placements)
      expect(installed.flags).toMatchObject({ 'pcie.twoSeated': true, 'pcie.secondTwoSeated': true })
      expect(deserializeState(c, serializeState(installed))).toEqual(installed)
    }
    for (const [number, id] of ['post.gpuNoPower', 'post.gpuSecondPower'].entries()) {
      const bad = demoState(c, c.postRules.find((r) => r.id === id)!.demo)
      expect(evaluatePost(c, bad)).toMatchObject({ fatal: { id }, screen: 'no-signal' })
      const restored = deserializeState(c, serializeState(bad))!
      expect(restored).toEqual(bad)
      const actions = ['power.switchOff', 'power.acOut'].map(doAction)
      for (const stepId of [
        's.casePanelScrews',
        's.casePanelOff',
        number ? 's.pcieGpu2' : 's.pcieGpu',
        's.glassOn',
        's.acIn',
        's.psuOn',
        's.pressPower',
      ])
        actions.push(...c.steps.find((s) => s.id === stepId)!.solution)
      expect(evaluatePost(c, replay(c, restored, actions))).toMatchObject({ screen: 'bios', outcome: 'ok' })
    }
  },
)

it.each(['rm850x', 'rm1000x'] as const)('checks each end of the 5070 FE native cable with %s', (psu) => {
  const c = buildContent({ platform: 'am5', gpu: 'rtx5070fe', psu })
  expect(validateContent(c)).toEqual([])
  for (const id of ['post.nativePsuPartial', 'post.nativeGpuPartial']) {
    const bad = demoState(c, c.postRules.find((r) => r.id === id)!.demo)
    expect(evaluatePost(c, bad)).toMatchObject({ fatal: { id }, outcome: 'paused' })
  }
  expect(evaluatePost(c, replay(c, stateForStep(c, 's.pressPower'), [doAction('power.button')])).screen).toBe('bios')
})

it.each(['am5', 'z790'] as const)(
  'guides a missing modular lead after swapping the two card-side plugs on %s',
  (platform) => {
    const c = buildContent({ platform, gpu: 'pulse9070xt', psu: 'rm1000x' })
    const rule = c.postRules.find((rule) => rule.id === 'post.gpuNoPower')!
    const incomplete = demoState(c, rule.demo)
    incomplete.placements.pcieGpu = incomplete.placements.pcieGpu2
    delete incomplete.placements.pcieGpu2
    delete incomplete.placements.pciePsu2
    expect(evaluatePost(c, incomplete).fatal?.id).toBe(rule.id)
    let repair = replay(c, incomplete, ['power.switchOff', 'power.acOut'].map(doAction))
    for (let count = 0; count < 100 && evalCond(rule.when, repair); count++) {
      const step = currentGuideStep({ content: c, build: repair, guideOn: true, repairRule: rule })!
      const action = step.solution.find((action) => {
        if (
          action.type === 'place' &&
          repair.placements[action.part]?.slot === action.slot &&
          repair.placements[action.part]?.rotation === action.rotation
        )
          return false
        if (action.type === 'do' && step.turn) {
          const stage = c.gestures.find((g) => g.action === action.action && evalCond(g.when, repair))
          if (stage && !matchesStepTurn(stage, step.turn)) return false
        }
        return applyAction(c, repair, action).ok
      })
      expect(action, step.id).toBeDefined()
      repair = replay(c, repair, [action!])
    }
    expect(evalCond(rule.when, repair)).toBe(false)
    expect(repair.placements.pciePsu2).toBeDefined()
  },
)
