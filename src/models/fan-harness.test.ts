import { Vector3, type Object3D } from 'three'
import { hoseCurve, hoseLength, hoseRadius } from '../scene/liquid-hose'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { chassisOptions, configurationProblems, coolers, graphicsCards, platforms, type BuildSelection } from '../content/catalog'
import { wireCrossing } from './wire-crossing'
import { completeState } from '../engine/presets'
import { loadBuild } from './build-fixture'
import { firstObstruction, harnessPath, solidMeshes } from './harness-fixture'

const keys = <T extends object>(record: T) => Object.keys(record) as (keyof T)[]
const selections: BuildSelection[] = []
for (const platform of keys(platforms)) for (const chassis of keys(chassisOptions))
  for (const cooler of keys(coolers)) for (const gpu of keys(graphicsCards)) {
    const selection: BuildSelection = { platform, chassis, cooler, gpu, psu: 'rm1000x' }
    if (!configurationProblems(selection).length) for (const storage of ['lm048', 'dm008'] as const)
      selections.push({ ...selection, storage, memory: gpu === 'dual5060ti' ? 'ddr5' : gpu === 'rtx5090fe' ? 'fury64' : 'fury32' })
  }

it.each(selections)('keeps the mounted and hanging PWM leads clear of hardware on $platform $chassis $cooler $gpu $storage', async selection => {
  const content = buildContent(selection), state = completeState(content)
  const scene = await loadBuild(state, content), solids = solidMeshes(scene)
  const installed = new Map<string, Awaited<ReturnType<typeof harnessPath>>>()
  const obstacles = new Map<string, { samples: Vector3[]; radius: number }>()
  for (const p of content.parts.filter(p => p.tether && state.placements[p.id] && !/fan/i.test(p.id)))
    obstacles.set(p.id, await harnessPath(scene, content, state, p))
  if (selection.cooler !== 'ba120') for (const i of [0, 1]) {
    const pump = scene.node('cooler', 'ROUTE_pump.hose' + i), radiator = scene.node('aioRadiator', 'ROUTE_radiator.hose' + i)
    const direction = (n: Object3D) => new Vector3(0, 1, 0).transformDirection(n.matrixWorld)
    const curve = hoseCurve(pump.getWorldPosition(new Vector3()), radiator.getWorldPosition(new Vector3()),
      direction(pump), direction(radiator), i, hoseLength(radiator))
    obstacles.set('hose ' + i, { samples: curve.getSpacedPoints(Math.ceil(curve.getLength() / .0015)), radius: hoseRadius })
  }
  for (const part of content.parts.filter(p => p.tether && /fan/i.test(p.id))) {
    const loose = { ...state, placements: { ...state.placements } }
    delete loose.placements[part.id]
    for (const [position, build] of [['connected', state], ['hanging', loose]] as const) {
      const lead = await harnessPath(scene, content, build, part)
      const label = part.id + ' ' + position
      // A loose cable replaces the installed head in the renderer.
      const hardware = build === state ? solids : solids.filter(s => s.owner !== part.id)
      expect(firstObstruction(hardware, part, lead), label).toBeUndefined()
      if (build === state) {
        for (const [name, wire] of obstacles) expect(wireCrossing(lead, wire), part.id + ' / ' + name).toBeUndefined()
        for (const [other, wire] of installed) expect(wireCrossing(lead, wire), part.id + ' / ' + other).toBeUndefined()
        installed.set(part.id, lead)
      }
      expect(lead.length, label).toBeLessThanOrEqual(part.tether!.lengthMm / 1000)
    }
  }
})

const withDrive: BuildSelection[] = []
for (const platform of keys(platforms)) for (const chassis of keys(chassisOptions))
  for (const storage of ['evo870', 'lm048', 'dm008'] as const)
    withDrive.push({ platform, chassis, storage, psu: 'rm1000x', gpu: 'pulse9070xt',
      cooler: chassis === 'north' ? 'nautilus240' : 'nautilus360' })

it.each(withDrive)('routes continuous SATA data and power runs for $platform $chassis $storage', async selection => {
  const content = buildContent(selection), state = completeState(content)
  const scene = await loadBuild(state, content), solids = solidMeshes(scene)
  const installed = new Map<string, Awaited<ReturnType<typeof harnessPath>>>()
  for (const part of content.parts.filter(p => p.tether && state.placements[p.id])) {
    const lead = await harnessPath(scene, content, state, part)
    installed.set(part.id, lead)
    if (part.id.startsWith('sata')) {
      expect(firstObstruction(solids, part, lead), part.id).toBeUndefined()
      const loose = { ...state, placements: { ...state.placements } }
      delete loose.placements[part.id]
      const hanging = await harnessPath(scene, content, loose, part)
      expect(firstObstruction(solids.filter(s => s.owner !== part.id), part, hanging), part.id + ' hanging').toBeUndefined()
    }
  }
  const otherEnd: Record<string, string> = {
    sataBoard: 'sataDiskData', sataDiskData: 'sataBoard', sataModular: 'sataDiskPower', sataDiskPower: 'sataModular',
  }
  for (const [id, mate] of Object.entries(otherEnd)) {
    const lead = installed.get(id)!
    for (const [other, wire] of installed) {
      if (other === id) continue
      if (other === mate) {
        const tie = lead.samples[0]
        expect(tie.distanceTo(wire.samples[0]), id + ' tie location').toBeLessThan(.00002)
        expect(lead.startTangent.dot(wire.startTangent), id + ' tie tangent').toBeLessThan(-.99)
        const beyondTie = (v: typeof tie) => v.distanceTo(tie) > lead.radius + wire.radius
        expect(wireCrossing({ ...lead, samples: lead.samples.filter(beyondTie) },
          { ...wire, samples: wire.samples.filter(beyondTie) }), id + ' / ' + mate).toBeUndefined()
      } else expect(wireCrossing(lead, wire), id + ' / ' + other).toBeUndefined()
    }
  }
})
