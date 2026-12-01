import { expect, it } from 'vitest'
import { am5Content as content } from '../content/am5'
import { screwContent } from '../engine/__fixtures__/screw'
import { createInitialState } from '../engine/apply'
import { demoState, stateForStep } from '../engine/presets'
import { stepGuidance } from './step-guidance'

it('guides rework with a single arc in the requested direction on the screw', () => {
  const c = structuredClone(screwContent)
  const step = { ...c.steps[0], solution: [c.steps[0].solution[0]] }
  const build = createInitialState(c)
  Object.assign(build.flags, { turn0: false, turn1: true })
  const tightening = c.gestures[2]
  tightening.guideRegions = ['end-a', 'end-b']
  // An alternative straight stroke on the same axis must not substitute for tightening.
  c.gestures.push({ ...tightening, id: 'pull', action: 'pull', turn: undefined })
  expect(stepGuidance(c, build, step).arrows).toEqual([{ stage: tightening }])
})

it('shows two downward arrows on the same stick after placement in the RAM step', () => {
  const step = content.steps.find(step => step.id === 's.ram')!
  const build = demoState(content, { base: step.id, actions: [
    { type: 'do', action: 'latch.A2.open' },
    { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 },
  ] })
  const { arrows } = stepGuidance(content, build, step)
  expect(arrows.map(arrow => arrow.region)).toEqual(['end-a', 'end-b'])
  expect(arrows[0].stage).toBe(arrows[1].stage)
  expect(arrows[0].stage).toMatchObject({ part: 'ram1', action: 'dimm.A2.press', axis: [0, -1, 0] })
})

it('keeps a single arrow on the active lever handle', () => {
  const step = content.steps.find(step => step.id === 's.openLever')!
  expect(stepGuidance(content, stateForStep(content, step.id), step).arrows)
    .toMatchObject([{ stage: { action: 'lever.press' } }])
})

it('marks the open rear grille for a carried fan before release, even with the guide off', () => {
  const build = stateForStep(content, 's.rearFan')
  const fan = content.parts.find(part => part.id === 'rearFan')!
  const screws = content.parts.find(part => part.id === 'rearFanScrews')!
  expect(stepGuidance(content, build, null, fan)).toEqual({ cues: [], highlight: ['SLOT_case.rearFan'], arrows: [] })
  expect(stepGuidance(content, build, null, screws)).toEqual({ cues: [], highlight: [], arrows: [] })
  const closed = demoState(content, { base: 's.rearFan', actions: [{ type: 'place', part: 'glassPanel', slot: 'case.side', rotation: 0 }] })
  expect(stepGuidance(content, closed, null, fan).highlight).toEqual([])
})

it('suppresses arrows and slot highlights even with an explicit step while AC is connected', () => {
  for (const id of ['s.openLever', 's.placeCpu']) {
    const state = demoState(content, { base: id, actions: [{ type: 'do', action: 'power.acIn' }] })
    expect(stepGuidance(content, state, content.steps.find(step => step.id === id))).toEqual({ cues: [], arrows: [], highlight: [] })
  }
})

it('only highlights external operations whose requires are met', () => {
  const build = createInitialState(content)
  for (const action of ['display.toBoard', 'display.toGpu']) {
    const step = { ...content.steps[0], solution: [{ type: 'do' as const, action }] }
    expect(stepGuidance(content, build, step)).toEqual({ cues: [], highlight: [], arrows: [] })
  }
})

it('identifies the part to pick up and its destination for every placement step preset', () => {
  for (const step of content.steps) {
    const first = step.solution[0]
    if (first?.type !== 'place') continue
    const guide = stepGuidance(content, stateForStep(content, step.id), step)
    expect(guide.trayPart ?? guide.cues.find(cue => cue.role === 'source')?.node, step.id).toBeTruthy()
    expect(guide.cues.some(cue => cue.role === 'target') || guide.highlight.includes('SLOT_' + first.slot), step.id).toBe(true)
  }
})

it.each([45, 46, 51, 52, 53, 54, 55, 56, 57, 58, 61])('marks the specific plug housing and keeps the destination on pickup in step %i', n => {
  const step = content.steps[n - 1], build = stateForStep(content, step.id)
  const place = step.solution.find(action => action.type === 'place')!
  const part = content.parts.find(p => p.id === place.part)!
  const target = { role: 'target', node: { slot: place.slot }, kind: 'plug' }
  const guide = stepGuidance(content, build, step)
  expect(guide.cues).toEqual([{ role: 'source', node: { part: part.id, name: part.grips![0] } }, target])
  expect(guide.highlight).toEqual(expect.arrayContaining(part.grips!))
  expect(stepGuidance(content, build, step, part).cues).toEqual([target])
})

it('uses the first remaining guided row, including in an external cable repair', () => {
  const build = stateForStep(content, 's.rearFanPlug')
  const step = { ...content.steps[0], guidedSolution: [{ when: { all: [] }, action: { type: 'do' as const, action: 'display.toGpu' } }] }
  const part = content.parts.find(p => p.id === 'hdmiPlug')!
  const target = { role: 'target', node: { slot: 'gpu.hdmi' }, kind: 'plug' }
  expect(stepGuidance(content, build, step).cues).toEqual([
    { role: 'source', node: { part: part.id, name: part.grips![0] } }, target,
  ])
  expect(stepGuidance(content, build, step, part).cues).toEqual([target])
})

it('skips a completed and a blocked placement before choosing the next pair of cues', () => {
  const step = content.steps[51], build = stateForStep(content, step.id)
  const first = step.solution[0]
  const guide = stepGuidance(content, build, { ...step, solution: [
    { type: 'place', part: 'epsCpu', slot: 'mb.atx12v1', rotation: 0 },
    { type: 'place', part: 'fpUsb3', slot: 'mb.aafp', rotation: 0 },
    first,
  ] })
  expect(guide.cues.map(cue => cue.node)).toEqual([{ part: 'fpPwr', name: 'HANDLE_fp2pin.body' }, { slot: 'mb.panel.pwr' }])
})

it('shows a gesture arrow without a duplicate destination ring', () => {
  const c = structuredClone(screwContent)
  c.parts.push({ id: 'screw', name: '螺丝', model: 'screw', kind: 'screw', slotKinds: ['hole'] })
  c.slots.push({ id: 'hole', host: 'board', kind: 'hole' })
  c.steps[0].solution.unshift({ type: 'place', part: 'screw', slot: 'hole', rotation: 0 })
  const guide = stepGuidance(c, createInitialState(c), c.steps[0])
  expect(guide.trayPart).toBe('screw')
  expect(guide.arrows).toHaveLength(1)
  expect(guide.cues).toEqual([])
})

it('keeps the legal rear grille footprint while lifting a reversed fan to flip it', () => {
  const step = content.steps.find(s => s.id === 's.rearFan')!
  const build = demoState(content, { base: step.id, actions: [{ type: 'place', part: 'rearFan', slot: 'case.rearFan', rotation: 180 }] })
  const fan = content.parts.find(p => p.id === 'rearFan')!
  expect(stepGuidance(content, build, step).highlight).toEqual(fan.grips)
  expect(stepGuidance(content, build, step, fan).highlight).toEqual(['SLOT_case.rearFan'])
})

it('marks only the guided placement when carrying the matching or an interchangeable part', () => {
  const step = content.steps[51], build = stateForStep(content, step.id)
  expect(stepGuidance(content, build, step, content.parts.find(p => p.id === 'fpPled')).cues).toEqual([])
  const brackets = content.steps.find(s => s.id === 's.coolerBrackets')!
  const [first, second] = brackets.solution
  if (first.type !== 'place' || second.type !== 'place') throw Error('expected a pair of bracket placements')
  const alternate = content.parts.find(p => p.id === second.part)!
  const start = stateForStep(content, brackets.id)
  expect(stepGuidance(content, start, brackets, alternate).cues).toMatchObject([{ role: 'target', node: { slot: first.slot } }])
  // A mechanically compatible part which is outside this step is not the guided source.
  const unlisted = { ...alternate, id: 'otherBracket' }
  expect(stepGuidance({ ...content, parts: [...content.parts, unlisted] }, start, brackets, unlisted).cues).toEqual([])
})

it.each(['s.rearFanPlug', 's.openLever'])('falls back to the held AC lead during a GPU display repair from %s', preset => {
  const build = stateForStep(content, preset)
  const step = { ...content.steps[0], solution: [{ type: 'do' as const, action: 'display.toGpu' }] }
  const ac = content.parts.find(p => p.id === 'acPlug')!
  expect(stepGuidance(content, build, step, ac)).toEqual({ cues: [], highlight: ['SLOT_psu.ac'], arrows: [] })
})

it('keeps a legal motherboard port while the guided GPU action is blocked for the same HDMI lead', () => {
  const build = stateForStep(content, content.steps[48].id)
  const step = { ...content.steps[0], solution: [{ type: 'do' as const, action: 'display.toGpu' }] }
  expect(stepGuidance(content, build, step, content.parts.find(p => p.id === 'hdmiPlug'))).toEqual({
    cues: [], arrows: [], highlight: ['SLOT_mb.hdmi'],
  })
})

it('distinguishes same-kind fan leads listed for different headers and accepts an explicit alternative at the guided header', () => {
  const step = content.steps.find(s => s.id === 's.rearFanPlug')!
  const build = stateForStep(content, step.id)
  const held = content.parts.find(p => p.id === 'frontFanLowerPlug')!
  delete build.placements[held.id]
  const first = step.solution[0]
  if (first.type !== 'place') throw Error('expected the rear fan header placement')
  for (const slot of ['mb.fan.CHA_FAN2', first.slot]) {
    const repair = { ...step, guidedSolution: undefined, solution: [first, { ...first, part: held.id, slot }] }
    const cues = stepGuidance(content, build, repair, held).cues
    expect(cues).toEqual(slot === first.slot ? [{ role: 'target', node: { slot }, kind: 'plug' }] : [])
  }
})

it('identifies the tray tool while the guide shows its stroke on the CPU', () => {
  const step = content.steps.find(s => s.id === 's.coolerPaste')!
  const guide = stepGuidance(content, stateForStep(content, step.id), step)
  expect(guide.arrows[0].stage.tool?.part).toBe('pasteTube')
  expect(guide.trayPart).toBe('pasteTube')
})

it.each([
  ['cooler', 's.coolerTower', 'PART_ROOT'],
  ['coolerFanPlug', 's.casePanelScrews', 'HANDLE_plug.body'],
])('marks the pickable %s in a removal step until pickup', (id, preset, name) => {
  const part = content.parts.find(p => p.id === id)!
  const step = { ...content.steps[0], solution: [{ type: 'remove' as const, part: id }] }
  const build = stateForStep(content, preset)
  const guide = stepGuidance(content, build, step)
  expect(guide.cues).toEqual([{ role: 'source', node: { part: id, name } }])
  expect(guide.arrows.map(a => a.stage.part)).toEqual(part.tether ? [id] : [])
  expect(stepGuidance(content, build, step, part).cues).toEqual([])
  expect(stepGuidance(content, { ...build, placements: {} }, step).cues).toEqual([])
})

it('points at the other case cover when the first one lands on the nearer free desk seat', () => {
  const step = content.steps.find(s => s.id === 's.pciCovers')!
  const build = demoState(content, { base: step.id, actions: [{ type: 'place', part: 'pciCover2', slot: 'bench.pciCoverDesk3', rotation: 0 }] })
  expect(stepGuidance(content, build, step).cues).toMatchObject([
    { role: 'source', node: { part: 'pciCover3' } }, { role: 'target', node: { slot: 'bench.pciCoverDesk2' } },
  ])
})
