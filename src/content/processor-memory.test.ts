import { expect, it } from 'vitest'
import { am5Content } from './am5'
import { withProcessorMemory } from './processor-memory'
import { cpus, selectedParts, defaultSelection, type BuildSelection } from './catalog'
import { withIntelPlatform } from './intel/platform'
import { completeState, demoState } from '../engine/presets'
import { monitorImage } from '../scene/monitor-screen'
import { evaluatePost } from '../engine/post'

it.each(['r9600x', 'r9800x3d', 'i514400f'] as const)('matches the %s package, socket and firmware identity', (cpu) => {
  const parts = selectedParts({ ...defaultSelection, cpu })
  const intel = parts.platform === 'z790'
  const c = withProcessorMemory(intel ? withIntelPlatform(am5Content) : am5Content, parts)
  expect(c.parts.find((p) => p.id === 'cpu')).toMatchObject({ model: cpus[cpu].model, name: cpus[cpu].name })
  expect(c.bios).toMatchObject({ cpu: cpus[cpu].name, integratedGraphics: !intel })
  expect(c.steps.find((step) => step.id === 's.placeCpu')?.variantNote).toContain(intel ? '14400F' : '3281')
  if (intel) {
    const rule = c.postRules.find((rule) => rule.id === 'post.displayOnBoard')!
    expect(rule.explanation).toContain('没有集成显卡')
    expect(c.postDisplay?.integratedSignal).toBeUndefined()
  }
})

it.each([
  ['fury32', 16],
  ['fury64', 32],
] as const)('detects only seated modules of %s at its JEDEC settings', (memory, gb) => {
  const c = withProcessorMemory(am5Content, selectedParts({ ...defaultSelection, memory }))
  const built = completeState(c)
  expect(c.steps.find((step) => step.id === 's.ram')?.variantNote).toContain('JEDEC 4800 MT/s')
  const image = () => monitorImage('bios', built, c.bios)
  expect(image()).toMatchObject({ memory: gb * 2 + ' GB', speed: 4800 })
  delete built.placements.ram2
  expect(image()).toMatchObject({ memory: gb + ' GB' })
})

it('reports the unpowered VGA path with the 14400F and a display connected to the board', async () => {
  const { buildContent } = await import('./builds')
  const c = buildContent({ ...defaultSelection, platform: 'z790', cpu: 'i514400f' } satisfies BuildSelection)
  const rule = c.postRules.find((rule) => rule.id === 'post.displayOnBoard')!
  const state = demoState(c, rule.demo)
  expect(evaluatePost(c, state)).toMatchObject({
    screen: 'no-signal',
    warnings: expect.arrayContaining([expect.objectContaining({ id: rule.id })]),
  })
})
