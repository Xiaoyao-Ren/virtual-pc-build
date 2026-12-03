import { expect, it } from 'vitest'
import { buildContent } from '../builds'
import { demoState } from '../../engine/presets'
import { evaluatePost } from '../../engine/post'

it('offers four DP outputs and diagnoses a 14400F connected to motherboard DP', () => {
  const c = buildContent({ cpu: 'i514400f', gpu: 'rtxpro6000', psu: 'rm1000x' })
  expect(c.actions.map(a => a.cableHead?.target).filter(id => id?.startsWith('gpu.dp'))).toEqual(['gpu.dp1','gpu.dp2','gpu.dp3','gpu.dp4'])
  expect(c.parts.find(p => p.id === 'hdmiPlug')?.model).toBe('dp_plug')
  expect(c.actions.find(a => a.id === 'display.toBoard')?.cableHead?.target).toBe('mb.dp')
  const rule = c.postRules.find(r => r.id === 'post.displayOnBoard')!
  const fault = evaluatePost(c, demoState(c, rule.demo))
  expect(fault.warnings.find(r => r.id === rule.id)?.message).toMatch(/DP|DisplayPort/)
  expect(rule.explanation).toMatch(/没有集成显卡/)
})

it('restores the selected physical output and clears it on moving the cable', async () => {
  const { applyAction } = await import('../../engine/apply')
  const { completeState } = await import('../../engine/presets')
  const { serializeProgress, deserializeState } = await import('../../engine/serialize')
  const { modelPlacement } = await import('../../engine/poses')
  const { encodeConfig } = await import('../../app/config-route')
  const selection = { gpu: 'rtxpro6000', psu: 'rm1000x' } as const
  const c = buildContent(selection), config = encodeConfig(selection)
  let state = completeState(c)
  for (const a of c.actions.filter(a => a.cableHead?.part === 'hdmiPlug')) {
    const result = applyAction(c, state, { type: 'do', action: a.id })
    if (!result.ok) throw Error(result.reason)
    state = result.state
    const saved = deserializeState(c, serializeProgress(c, state, config), config)
    expect(saved).toEqual(state)
    expect(modelPlacement(c, saved!, 'hdmiPlug')?.slot ?? null).toEqual(a.cableHead!.target)
  }
})
