import { expect, it } from 'vitest'
import { applyAction } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { accessibleStep } from '../../engine/guide'
import { evaluatePost } from '../../engine/post'
import { demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { stepGuidance } from '../../scene/step-guidance'
import { buildContent } from '../builds'
import { flagshipSelection } from '../catalog'
import { doAction, put } from '../am5/cooler'
import { validateContent } from '../validate'

const c = buildContent(flagshipSelection)
const run = (state: BuildState, actions: Action[]) => actions.reduce((s,a) => {
  const result = applyAction(c,s,a)
  if (!result.ok) throw Error(JSON.stringify(a) + ' ' + result.reason)
  return result.state
},state)
const step = (id: string) => c.steps.find(step => step.id === id)!
const turnOff = ['power.switchOff','power.acOut'].map(doAction)

it('validates native FE installation and replaces old socket and six-plus-two flags throughout the assembly', () => {
  expect(validateContent(c)).toEqual([])
  expect(JSON.stringify(c)).not.toContain('gpu.pcie8')
  expect(JSON.stringify(c)).not.toContain('pcie.twoSeated')
  expect(JSON.stringify(c)).not.toContain('本卡需一个 PCIe 8 针')
  expect(JSON.stringify(c)).not.toContain('拔下显卡 6+2 针头')
  const state = stateForStep(c, 's.pciePsu')
  expect(applyAction(c,state,put('pciePsu','psu.cpuPcie1')).ok).toBe(false)
  expect(applyAction(c,state,put('pciePsu','psu.12v2x6',180)).ok).toBe(false)
})

it.each([['psu','Psu'],['gpu','Gpu']])('tracks partial, locked, withdrawn and electrically isolated states at the %s end', (side, cap) => {
  const id = 's.pcie'+cap, part = 'pcie'+cap, slot = side+'.12v2x6', flag = 'native.'+side+'Seated'
  const start = stateForStep(c,id), insert = put(part,slot), push = doAction('native.seat'+cap)
  const staged = run(start,[insert])
  expect(evalCond(step(id).done,staged)).toBe(false)
  expect(stepGuidance(c,staged,accessibleStep(c,staged,step(id))).arrows.map(row => row.stage.action)).toContain('native.seat'+cap)
  const seated = run(staged,[push])
  expect(evalCond(step(id).done,seated)).toBe(true)
  const removed = run(seated,[{type:'remove',part}])
  expect(removed.flags[flag]).toBe(false)
  expect(deserializeState(c,serializeState({ ...removed, flags: { ...removed.flags,[flag]:true } }))).toBeNull()
  const fault = c.postRules.find(rule => rule.id === 'post.native'+cap+'Partial')!
  const bad = demoState(c, fault.demo)
  expect(evaluatePost(c,bad)).toMatchObject({ outcome: 'paused', fatal: { id: fault.id } })
  expect(deserializeState(c,serializeState(bad))).toEqual(bad)
  expect(applyAction(c,bad,push).ok).toBe(false)
  let repaired = run(bad,turnOff)
  for (let i = 0; !repaired.flags[flag] && i < 30; i++) {
    const guide = accessibleStep(c,repaired,step(id))
    const action = stepGuidance(c,repaired,guide)
    expect(action.cues.length + action.arrows.length + action.highlight.length,guide.id).toBeGreaterThan(0)
    repaired = run(repaired,guide.solution)
  }
  expect(repaired.flags[flag]).toBe(true)
})

it('distinguishes an unplugged graphics cable from a partly inserted one and restores independent display', () => {
  const bad = demoState(c,c.postRules.find(r => r.id === 'post.gpuNoPower')!.demo)
  expect(evaluatePost(c,bad)).toMatchObject({outcome:'no-display', screen:'no-signal', fatal:{id:'post.gpuNoPower'}})
  const visuallyChecked = run(bad,[...turnOff, ...step('s.casePanelScrews').solution,...step('s.casePanelOff').solution,
    ...step('s.pcieGpu').solution,...step('s.glassOn').solution,...['power.acIn','power.switchOn','power.button'].map(doAction)])
  expect(evaluatePost(c,visuallyChecked)).toMatchObject({outcome:'ok',screen:'bios'})
})

it.each([
  ['rtx5070fe', '244 × 112 × 41 mm'],
  ['rtx5090fe', '304 × 137 × 61 mm'],
] as const)('uses the R2 clearance for %s and removes two covers', (gpu, clearance) => {
  const content = buildContent({platform:'z790', gpu, psu:'rm1000x'})
  const removal = content.steps.find(step => step.id === 's.pciScrews')!
  expect(removal.body).toContain(clearance)
  expect(removal.body).toContain('两片挡片')
  expect(removal.variantNote).toContain('建议')
})

it.each(['pulse9060xt', 'pulse9070xt', 'rtx5070fe', 'rtx5090fe'] as const)(
  'GC10/11 uses the Z790 silkscreen and Q-Release for installation and blocked removal of %s', gpu => {
    const content = buildContent({ platform: 'z790', psu: 'rm1000x', gpu })
    expect(JSON.stringify(content.steps)).not.toContain('PCIEX16_1')
    expect(content.steps.find(s => s.id === 's.pciScrews')!.body).toContain('PCIEX16(G5)')
    const loose = stateForStep(content, gpu === 'pulse9070xt' ? 's.gpuSupport' : 's.gpuScrews')
    expect(applyAction(content, loose, doAction('gpu.lift'))).toMatchObject({
      ok: false, reason: expect.stringContaining('Q-Release'),
    })
    expect(content.gestures.filter(g => g.id.startsWith('gpu.lift.blocked') && evalCond(g.when, loose))
      .every(g => g.wrongHint.includes('Q-Release'))).toBe(true)
  },
)
