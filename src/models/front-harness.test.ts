import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { allSelections, type BuildSelection } from '../content/catalog'
import { completeState } from '../engine/presets'
import { loadBuild } from './build-fixture'
import { firstObstruction, harnessPath, solidMeshes } from './harness-fixture'
import { wireCrossing } from './wire-crossing'

const frontLayouts = new Map<string, BuildSelection>()
for (const { platform, chassis, gpu } of allSelections()) {
  frontLayouts.set([platform, chassis, gpu].join('/'), {
    platform, chassis, gpu, psu: 'rm1000x', cooler: chassis === 'northxl' ? 'nautilus360' : 'nautilus240',
    storage: 'nm790-lm048',
  })
}

it.each([...frontLayouts.values()])('routes five separate front I/O leads through the tray on $platform $chassis $gpu', async selection => {
  const content = buildContent(selection), built = completeState(content)
  const parts = content.parts.filter(part => part.id.startsWith('fp') && part.tether)
  expect(parts).toHaveLength(5)
  const parked = { ...built, placements: { ...built.placements } }
  for (const part of parts) delete parked.placements[part.id]
  for (const state of [built, parked]) {
    const assembly = await loadBuild(state, content)
    const paths = await Promise.all(parts.map(part => harnessPath(assembly, content, state, part)))
    const obstacles = solidMeshes(assembly)
    for (const [i, part] of parts.entries()) {
      expect(paths[i].length, part.id).toBeLessThanOrEqual(part.tether!.lengthMm / 1000)
      expect(firstObstruction(obstacles, part, paths[i]), part.id).toBeUndefined()
      for (let j = 0; j < i; j++) {
        expect(wireCrossing(paths[i], paths[j]), part.id + ' / ' + parts[j].id).toBeUndefined()
      }
    }
  }
})
