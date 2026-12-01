import { expect, it } from 'vitest'
import { PerspectiveCamera, type Object3D } from 'three'
import { am5Content } from '../content/am5'
import { stateForStep } from '../engine/presets'
import { loadBuild, loadModel } from '../models/build-fixture'
import { createBodyCuePicker } from './body-surface'
import { modelBounds } from './snap'

it.each([
  ['s.coolerTower', 'cooler'], ['s.psuBracketOn', 'psuBracket'],
  ['s.boardIntoCase', 'motherboard'], ['s.psuInsert', 'psu'],
])('reuses the local marker through 64 orbit views of %s', async (step, part) => {
  const { scene, node } = await loadBuild(stateForStep(am5Content, step))
  const root = node(part, 'PART_ROOT'), source = (await loadModel(am5Content.parts.find(p => p.id === part)!.model)).scene
  const objects = new Set<Object3D>()
  function collect(obj: Object3D) {
    if (obj !== root && obj.userData.name === 'PART_ROOT') return
    objects.add(obj)
    obj.children.forEach(collect)
  }
  collect(root)
  const model = { root, source, objects }
  const centre = root.localToWorld(modelBounds(source).center.clone())
  const camera = new PerspectiveCamera(38, 390 / 267, .002, 5)
  const rect = { left: 0, right: 390, width: 390, top: 0, bottom: 267, height: 267 } as DOMRect
  const pick = createBodyCuePicker()
  let scheduled = 0, movingMax = 0, settledMax = 0
  const invalidate = () => { scheduled++ }
  for (let i = 0; i < 64; i++) {
    const a = 2 * Math.PI * i / 64
    camera.position.setFromSphericalCoords(.50, .45 + Math.sin(a / 2), a).add(centre)
    camera.lookAt(centre)
    camera.updateMatrixWorld()
    const start = performance.now()
    pick(model, scene, camera, rect, 0, invalidate)
    const stop = performance.now()
    movingMax = Math.max(movingMax, stop - start)
    const resolved = pick(model, scene, camera, rect, 0, invalidate)
    settledMax = Math.max(settledMax, performance.now() - stop)
    expect(pick(model, scene, camera, rect, 0, invalidate).distanceTo(resolved)).toBeLessThan(1e-10)
  }
  expect(scheduled).toBe(64)
  if (process.env.MEASURE_CUE_PICKING) {
    process.stdout.write(step + ' 64 orbit views, max moving / settled ms: ' + movingMax.toFixed(3) + ' / ' + settledMax.toFixed(3) + '\n')
    expect(movingMax).toBeLessThan(8)
    expect(settledMax).toBeLessThanOrEqual(50)
  }
})
