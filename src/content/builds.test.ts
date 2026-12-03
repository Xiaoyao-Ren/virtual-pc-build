import { expect, it } from 'vitest'
import { encodeConfig } from '../app/config-route'
import { applyAction } from '../engine/apply'
import { modelPlacement } from '../engine/poses'
import { evaluatePost } from '../engine/post'
import { demoState, stateForStep } from '../engine/presets'
import { deserializeState, serializeState } from '../engine/serialize'
import type { Action, BuildState, Content } from '../engine/types'
import { am5Content } from './am5'
import { buildContent } from './builds'
import { defaultSelection, graphicsCards, powerSupplies, legacySelections, systemPower } from './catalog'
import { validateContent } from './validate'

function act(content: Content, state: BuildState, action: Action) {
  const result = applyAction(content, state, action)
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

const selections = legacySelections

it.each(selections)('$platform + $gpu + $psu validates, powers on, and restores the matching repair', selection => {
  const content = buildContent(selection)
  const key = encodeConfig(selection)
  expect(validateContent(content)).toEqual([])
  const gpu = graphicsCards[selection.gpu]
  const psu = powerSupplies[selection.psu]
  expect(content.parts.find(part => part.id === 'gpu')?.model).toBe(gpu.model)
  expect(content.parts.find(part => part.id === 'psu')?.model).toBe(psu.model)
  expect(content.sources.find(source => source.id === 'gpu.spec')?.title).toContain(selection.gpu === 'rtx5090fe' ? '5090' : selection.gpu === 'pulse9060xt' ? '9060' : '5060')
  expect(content.sources.find(source => source.id === 'psu.modularPanel')?.title).toContain(psu.watts.toString())
  expect(systemPower(selection)).toEqual({ recommended: gpu.recommendedWatts, rated: psu.watts })

  const boot = act(content, stateForStep(content, 's.pressPower'), { type: 'do', action: 'power.button' })
  expect(evaluatePost(content, boot)).toMatchObject({ outcome: 'ok', screen: 'bios' })
  const unplugged = content.postRules.find(rule => rule.id === 'post.gpuNoPower')!
  const saved = serializeState(demoState(content, unplugged.demo), key)
  const resumed = deserializeState(content, saved, key)!
  expect(resumed.placements.pcieGpu).toBeUndefined()
  expect(evaluatePost(content, resumed)).toMatchObject({ screen: 'no-signal', fatal: { id: unplugged.id } })
  expect(unplugged.repairStep).toContainEqual(expect.objectContaining({ step: 's.pcieGpu' }))
})

it('powers on using the extra modular socket and HDMI output, preserving both in a progress link', () => {
  const selection = { gpu: 'pulse9060xt', psu: 'rm1000x' } as const
  const content = buildContent(selection)
  let state = stateForStep(content, 's.epsPsu')
  for (const step of content.steps.slice(content.steps.findIndex(step => step.id === 's.epsPsu'))) {
    for (const action of step.solution) {
      if (action.type === 'place' && action.part === 'epsPsu') {
        state = act(content, state, { ...action, slot: 'psu.cpuPcie6' })
      } else if (action.type === 'do' && action.action === 'display.toGpu') {
        state = act(content, state, { type: 'do', action: 'display.toGpu2' })
      } else state = act(content, state, action)
    }
  }
  const key = encodeConfig(selection)
  const saved = serializeState(state, key)
  const restored = deserializeState(content, saved, key)!
  expect(evaluatePost(content, restored)).toMatchObject({ outcome: 'ok', screen: 'bios' })
  expect(restored.placements.epsPsu.slot).toBe('psu.cpuPcie6')
  expect(modelPlacement(content, restored, 'hdmiPlug')?.slot).toBe('gpu.hdmi2')
  expect(deserializeState(am5Content, saved, encodeConfig(defaultSelection))).toBeNull()
  const moved = act(content, restored, { type: 'do', action: 'display.toGpu' })
  expect(modelPlacement(content, moved, 'hdmiPlug')?.slot).toBe('gpu.hdmi')
  expect(modelPlacement(content, act(content, moved, { type: 'do', action: 'display.off' }), 'hdmiPlug')).toBeUndefined()
})

it('keeps the original slot and action inventory when switching back to the default machine', () => {
  buildContent({ gpu: 'pulse9060xt', psu: 'rm1000x' })
  const original = buildContent(defaultSelection)
  expect(original).toBe(am5Content)
  expect(original.slots.some(slot => ['gpu.hdmi2', 'psu.cpuPcie6'].includes(slot.id))).toBe(false)
  expect(original.actions.some(action => action.id === 'display.toGpu2')).toBe(false)
})
