// @vitest-environment jsdom
import { BoxGeometry, Mesh, Object3D, OrthographicCamera, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content } from '../content/am5'
import type { ProjectedAxis } from '../interaction/gesture'
import { gripPoint, screenAxis } from './gesture-geometry'

it('projects both endpoints with one world-matrix refresh after a parent pivot turns', () => {
  const pivot = new Object3D()
  const handle = new Object3D()
  pivot.add(handle)
  pivot.updateMatrixWorld()
  pivot.rotation.z = Math.PI / 2
  const refresh = vi.spyOn(handle, 'updateWorldMatrix')
  const stage = am5Content.gestures.find(stage => stage.id === 'dimm.A2.press')!
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 1000 }, clientHeight: { value: 1000 } })
  const camera = new OrthographicCamera(-0.1, 0.1, 0.1, -0.1)

  const axis = screenAxis(stage, handle, new Vector3(), camera, canvas)!
  expect(axis.dir[0]).toBeCloseTo(1)
  expect(axis.dir[1]).toBeCloseTo(0)
  expect(refresh).toHaveBeenCalledExactlyOnceWith(true, false)

  const output: ProjectedAxis = { dir: [0, 0], lengthPx: 0 }
  const dir = output.dir
  pivot.rotation.z = 0
  expect(screenAxis(stage, handle, new Vector3(), camera, canvas, output)).toBe(output)
  expect(output.dir).toBe(dir)
  expect(output.dir[0]).toBeCloseTo(0)
  expect(output.dir[1]).toBeCloseTo(1)
  expect(output.lengthPx).toBeCloseTo(stage.distance * 5000)
  expect(axis.dir[0]).toBeCloseTo(1)
})

it('positions each guidance arrow over its indicated grip region', () => {
  const handle = new Mesh(new BoxGeometry(0.12, 0.03, 0.005))
  expect(gripPoint(handle, 'end-a').x).toBeCloseTo(0.04)
  expect(gripPoint(handle, 'middle').x).toBeCloseTo(0)
  expect(gripPoint(handle, 'end-b').x).toBeCloseTo(-0.04)
})

it('anchors the arrow inside the fingertip end of the actual lever', async () => {
  const { loadBuild } = await import('../models/build-fixture')
  const { stateForStep } = await import('../engine/presets')
  const { PerspectiveCamera, Raycaster, Vector2 } = await import('three')
  const { benchCamera, initialOrbitTarget } = await import('./bench-camera')
  const { scene, node } = await loadBuild(stateForStep(am5Content, 's.openLever'))
  const handle = node('motherboard', 'HANDLE_mb.socket.lever')
  const camera = new PerspectiveCamera(benchCamera.fov, 1103 / 620, .002, 5)
  camera.position.fromArray(benchCamera.position)
  camera.lookAt(...initialOrbitTarget(1103, 620))
  camera.updateMatrixWorld()
  const aim = handle.localToWorld(gripPoint(handle)).project(camera)
  const ray = new Raycaster()
  const meshes: Mesh[] = []
  scene.traverseVisible(obj => { if (obj instanceof Mesh) meshes.push(obj) })
  // A real CSS pixel at the arrow's origin must land on the wire.
  for (const dx of [-.4, .4]) for (const dy of [-.4, .4]) {
    ray.setFromCamera(new Vector2(aim.x + dx * 2 / 1103, aim.y + dy * 2 / 620), camera)
    expect(ray.intersectObjects(meshes, false)[0]?.object.name).toBe(handle.name)
  }
})

it('shows the hook lift arrow on the plastic bar clear of the captive screw heads', async () => {
  const { loadBuild } = await import('../models/build-fixture')
  const { stateForStep } = await import('../engine/presets')
  const { PerspectiveCamera, Raycaster, Vector2 } = await import('three')
  const { benchCamera, initialOrbitTarget } = await import('./bench-camera')
  const { scene, node } = await loadBuild(stateForStep(am5Content, 's.coolerHooks'))
  const camera = new PerspectiveCamera(benchCamera.fov, 1103 / 620, .002, 5)
  camera.position.fromArray(benchCamera.position)
  camera.lookAt(...initialOrbitTarget(1103, 620))
  camera.updateMatrixWorld()
  const meshes: Mesh[] = []
  scene.traverseVisible(obj => { if (obj instanceof Mesh) meshes.push(obj) })
  for (const side of ['N', 'S']) {
    const handle = node('motherboard', 'HANDLE_mb.cooler.hook' + side)
    const aim = handle.localToWorld(gripPoint(handle, undefined, am5Content.parts.find(p => p.id === 'motherboard')!.gripPoints?.[handle.userData.name])).project(camera)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(aim.x, aim.y), camera)
    expect(ray.intersectObjects(meshes, false)[0]?.object.name).toBe(handle.name)
  }
})

it('keeps the M.2 lift grip between its two captive screws', async () => {
  const { loadBuild } = await import('../models/build-fixture')
  const { stateForStep } = await import('../engine/presets')
  const { node } = await loadBuild(stateForStep(am5Content, 's.m2Heatsink'))
  const handle = node('motherboard', 'HANDLE_mb.m2_1.heatsink') as Mesh
  handle.geometry.computeBoundingBox()
  expect(gripPoint(handle, undefined, am5Content.parts.find(p => p.id === 'motherboard')!.gripPoints?.[handle.userData.name]).distanceTo(handle.geometry.boundingBox!.getCenter(new Vector3()))).toBeLessThan(.04)
})

it('fits large-part travel into a hand stroke on the glass', () => {
  const stage = am5Content.gestures.find(s => s.id === 'case.glass.tilt')!
  const camera = new OrthographicCamera(-.5, .5, .5, -.5)
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 600 }, clientHeight: { value: 600 } })
  expect(screenAxis(stage, new Object3D(), new Vector3(), camera, canvas)?.lengthPx).toBeLessThanOrEqual(96)
})

it('indicates exposed metal when reinstalling the inverted M.2 cover', async () => {
  const { loadBuild } = await import('../models/build-fixture')
  const { stateForStep } = await import('../engine/presets')
  const { node } = await loadBuild(stateForStep(am5Content, 's.m2Return'))
  const handle = node('motherboard', 'HANDLE_mb.m2_1.heatsink')
  const point = gripPoint(handle, undefined, am5Content.parts.find(p => p.id === 'motherboard')!.gripPoints?.[handle.userData.name])
  // The bonded pad spans -42.5 mm .. +26.5 mm along the length of this plate.
  expect(point.x > .0265 || point.x < -.0425 || Math.abs(point.z) > .0089).toBe(true)
})

it('shares one fingertip vertex scan across instances of the same geometry', () => {
  const geometry = new BoxGeometry(.01, .02, .08)
  geometry.computeBoundingBox()
  const a = new Mesh(geometry), b = new Mesh(geometry)
  const read = vi.spyOn(geometry.getAttribute('position'), 'getX')
  const first = gripPoint(a)
  const count = read.mock.calls.length
  expect(count).toBeGreaterThan(0)
  expect(gripPoint(b)).toEqual(first)
  expect(read).toHaveBeenCalledTimes(count)
})

it('only caps travel on the glass panel strokes', () => {
  expect(am5Content.gestures.filter(s => s.maxTravelPx && s.part !== 'glassPanel').map(s => s.id)).toEqual([])
})
