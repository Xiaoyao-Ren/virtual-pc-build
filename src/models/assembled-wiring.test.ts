import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { allSelections, type BuildSelection } from '../content/catalog'
import { completeState } from '../engine/presets'
import { hoseCurve, hoseLength } from '../scene/liquid-hose'
import { loadBuild } from './build-fixture'
import { harnessPath } from './harness-fixture'
import { wireCrossing, type Tube } from './wire-crossing'

const layouts = new Map<string, BuildSelection>()
for (const { platform, chassis, cooler, gpu, psu } of allSelections()) {
  for (const storage of ['nm790-lm048', 'nm790-dm008'] as const) {
    layouts.set([platform, chassis, cooler, gpu, psu, storage].join('/'), { platform, chassis, cooler, gpu, psu, storage })
  }
}

it.each([...layouts.values()])('keeps installed cables and AIO hoses separate on $platform $chassis $cooler $gpu $psu $storage', async selection => {
  const content = buildContent(selection), state = completeState(content), scene = await loadBuild(state, content)
  const tubes: { id: string; path: Tube }[] = []
  if (selection.cooler !== 'ba120') {
    for (const index of [0, 1]) {
      const pump = scene.node('cooler', 'ROUTE_pump.hose' + index), radiator = scene.node('aioRadiator', 'ROUTE_radiator.hose' + index)
      const curve = hoseCurve(pump.getWorldPosition(new Vector3()), radiator.getWorldPosition(new Vector3()),
        new Vector3(0, 1, 0).transformDirection(pump.matrixWorld), new Vector3(0, 1, 0).transformDirection(radiator.matrixWorld),
        index, hoseLength(radiator))
      tubes.push({ id: 'hose' + index, path: { samples: curve.getSpacedPoints(Math.ceil(curve.getLength() / .0015)), radius: .0056 } })
    }
  }
  for (const part of content.parts.filter(p => p.tether)) {
    tubes.push({ id: part.id, path: await harnessPath(scene, content, state, part) })
  }
  for (const [i, a] of tubes.entries()) for (const b of tubes.slice(i + 1)) {
    const oneCable = (a.id === 'sataBoard' && b.id === 'sataDiskData') || (a.id === 'sataModular' && b.id === 'sataDiskPower')
    const junction = oneCable ? a.path.samples[0] : undefined
    if (junction) expect(junction.distanceTo(b.path.samples[0])).toBeLessThan(.00002)
    const hit = wireCrossing(a.path, b.path, junction)
    expect(hit, a.id + ' / ' + b.id).toBeUndefined()
  }
})
