import { expect, it } from 'vitest'
import { am5Content } from './am5'
import { withProcessorMemory } from './processor-memory'
import { cpus, selectedParts, defaultSelection, type BuildSelection } from './catalog'
import { withIntelPlatform } from './intel/platform'
import { completeState, demoState } from '../engine/presets'
import { monitorImage } from '../scene/monitor-screen'
import { stepGuidance } from '../scene/step-guidance'
import { evaluatePost } from '../engine/post'

it.each(['r9600x', 'r9800x3d', 'i514400f'] as const)('matches the %s package, socket and firmware identity', (cpu) => {
  const parts = selectedParts({ ...defaultSelection, cpu })
  const intel = parts.platform === 'z790'
  const c = withProcessorMemory(intel ? withIntelPlatform(am5Content) : am5Content, parts)
  expect(c.parts.find((p) => p.id === 'cpu')).toMatchObject({ model: cpus[cpu].model, name: cpus[cpu].name })
  expect(c.bios).toMatchObject({ cpu: cpus[cpu].name, integratedGraphics: !intel })
  const cpuNote = c.steps.find(step => step.id === 's.placeCpu')!.variantNote!
  if (intel) expect(cpuNote).toMatch(/1205.*B-0、C-0.*正式版.*独立显卡/)
  else {
    expect(cpuNote).toMatch(/3281.*主板完整型号.*当前 BIOS.*支持记录/)
    expect(c.steps.find(step => step.id === 's.m2Insert')?.variantNote).toMatch(/Ryzen 9000.*PCIe 5.0 ×4.*NM790.*PCIe 4.0 ×4.*M.2_3/)
  }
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

it('repairs a 14400F with no card from board HDMI through fitting, powering and selecting the card', async () => {
  const { buildContent } = await import('./builds')
  const { createAppStore, currentGuideStep } = await import('../app/store')
  const { stateForStep } = await import('../engine/presets')
  const { applyAction } = await import('../engine/apply')
  const c = buildContent({ ...defaultSelection, platform: 'z790', cpu: 'i514400f', cooler: 'ba120' })
  let state = stateForStep(c, 's.pciScrews')
  // Leave both covers fitted. Finish the unrelated assembly exactly as in free mode.
  const remainder = c.steps.slice(c.steps.findIndex(s => s.id === 's.fpPwr'))
  for (const step of remainder) {
    for (const action of step.id === 's.hdmi' ? [{ type: 'do' as const, action: 'display.toBoard' }] : step.solution) {
      const result = applyAction(c, state, action)
      if (!result.ok) throw Error(step.id + ' ' + result.reason)
      state = result.state
    }
  }
  const post = evaluatePost(c, state)
  expect(post.screen).toBe('no-signal')
  expect(post.led).toBeUndefined()
  const fault = post.warnings.find(r => r.id === 'post.displayOnBoard')
  expect(fault?.message).toContain('未装独显')
  const store = createAppStore(c, { state }, false)
  store.getState().repair(fault!.id)
  expect(store.getState().build.flags['power.ac']).toBe(false)
  const visited = new Set<string>()
  for (let i = 0; i < 120 && !store.getState().build.flags['power.on']; i++) {
    const next = currentGuideStep(store.getState())!
    visited.add(next.id)
    const build = store.getState().build
    const { arrows, highlight } = stepGuidance(c, build, next)
    const turn = arrows.find(({ stage }) => stage.action)?.stage.action
    const action = turn ? { type: 'do' as const, action: turn } : next.solution.find(a => {
      if (a.type === 'place' && !highlight.includes('SLOT_' + a.slot)) return false
      return highlight.length > 0 && applyAction(c, build, a).ok
    })
    if (!action) throw Error('No usable repair action at ' + next.id)
    expect(store.getState().dispatch(action).ok).toBe(true)
  }
  for (const id of ['s.casePanelOff', 's.pciCovers', 's.gpuSeat', 's.pcieGpu', 's.hdmi']) expect(visited.has(id), id).toBe(true)
  expect(evaluatePost(c, store.getState().build).screen).toBe('bios')
})

it.each(['am5', 'z790'] as const)('preserves first-DIMM precautions on %s with FURY and checks fan clearance', async platform => {
  const { buildContent } = await import('./builds')
  const c = buildContent({ ...defaultSelection, platform, cooler: 'ba120', memory: 'fury64' })
  const note = c.steps.find(s => s.id === 's.ram')!.variantNote!
  for (const word of ['靠板顶', '固定导槽', 'DDR4', '阻力异常', 'JEDEC', 'XMP/EXPO']) expect(note).toContain(word)
  expect(c.steps.find(s => s.id === 's.coolerFan')!.variantNote).toMatch(/34.9 mm.*钢丝扣/)
})

it.each(['dual5060ti', 'pulse9070xt', 'rtx5070fe'] as const)('keeps a ready %s behind closed glass during the 14400F HDMI repair', async gpu => {
  const { buildContent } = await import('./builds')
  const { createAppStore, currentGuideStep } = await import('../app/store')
  const c = buildContent({ ...defaultSelection, platform: 'z790', cpu: 'i514400f', gpu })
  const rule = c.postRules.find(r => r.id === 'post.displayOnBoard')!
  const state = demoState(c, rule.demo)
  const fault = evaluatePost(c, state).warnings.find(r => r.id === rule.id)
  expect(fault?.message).toContain('独显已就绪')
  const store = createAppStore(c, { state }, false)
  store.getState().repair(rule.id)
  expect(currentGuideStep(store.getState())?.solution[0]).toEqual({ type: 'do', action: 'display.toGpu' })
  expect(store.getState().build.placements.glassPanel.slot).toBe('case.side')
})
