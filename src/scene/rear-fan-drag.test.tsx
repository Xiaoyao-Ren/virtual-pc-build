// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, extend } from '@react-three/fiber'
import { afterEach, expect, it, vi } from 'vitest'
import { Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { am5Content } from '../content/am5'
import { applyAction } from '../engine/apply'
import type { Action } from '../engine/types'
import { stateForStep } from '../engine/presets'
import { DragController } from './DragController'
import { benchZoom, frameFor, viewingRearFanMount } from './bench-camera'
import { createDragStore } from './drag'

extend({ Group, Mesh, MeshStandardMaterial })
const models = new Map<string, { scene: Group }>()
vi.mock('./model-cache', () => ({ useModel: (url: string) => models.get(url.split('/').at(-1)!) }))

function node(name: string, x = 0, y = 0, z = 0) {
  const group = new Group()
  group.name = group.userData.name = name
  group.position.set(x, y, z)
  return group
}

let root: ReturnType<typeof createRoot>
afterEach(async () => {
  await act(() => root.unmount())
  models.clear()
  vi.unstubAllGlobals()
})

async function setup(kind: 'rear' | 'case', build = stateForStep(am5Content, 's.rearFanScrews')) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const drag = createDragStore()
  const fan = am5Content.parts.find(p => p.id === 'rearFan')!
  const plug = am5Content.parts.find(p => p.id === 'rearFanPlug')!
  const screws = am5Content.parts.find(p => p.id === 'rearFanScrews')!
  const fanModel = node('fan')
  fanModel.add(node(plug.tether!.node, .045, .03))
  const plugModel = node('plug')
  plugModel.add(node('CABLE_plug.out'))
  models.set(fan.model + '.glb', { scene: fanModel })
  models.set(plug.model + '.glb', { scene: plugModel })
  models.set(screws.model + '.glb', { scene: node('screws') })
  const routes = new Map(plug.tether!.route!.map(p => [p.part + ':' + p.node, node(p.node, -.12, .05)]))
  const fanMount = node('SLOT_case.rearFan', -.60805, .1448, -.357)
  fanMount.rotation.y = Math.PI / 2
  const screwMount = node('SLOT_case.rearFan.screws', -.62175, .1448, -.357)
  screwMount.rotation.z = Math.PI / 2
  const sockets = new Map([['case.rearFan', fanMount], ['case.rearFan.screws', screwMount]])
  const width = 320, height = 300
  const rect = new DOMRect(0, 0, width, height)
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(rect)
  const frame = frameFor(kind, width, height, { boardOrigin: [0, 0, 0], boardInCase: true, towerOut: true,
    rearFanMount: viewingRearFanMount({ draggedPart: kind === 'case' ? fan : screws }) })
  const camera = Object.assign(new PerspectiveCamera(frame.fov, width / height, .002, 5), { manual: true })
  const target = new Vector3(...frame.target)
  camera.zoom = benchZoom(height)
  camera.position.setFromSphericalCoords(frame.distance, frame.alignment?.polar ?? .3, frame.alignment?.azimuth ?? Math.PI).add(target)
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const world = new Scene()
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { world.updateMatrixWorld() } }
  root = createRoot(canvas)
  await root.configure({ gl, size: rect, camera, scene: world, frameloop: 'never' })
  const onAction = vi.fn((action: Action) => applyAction(am5Content, build, action))
  const bench = await act(async () => root.render(<DragController drag={drag} content={am5Content} build={build}
    routes={routes} sockets={sockets} setRoutes={vi.fn()} outlets={new Map()} poses={{}}
    guidance={{ cues: [], highlight: [], arrows: [] }} onAction={onAction} hint={{ current: null }} />))
  let time = 0
  const paint = () => bench.getState().advance(time += 1 / 60, false)
  const invalidate = vi.fn()
  await act(() => { bench.getState().set({ invalidate }) })
  const pointer = (type: string, x: number, y: number) => new PointerEvent(type, {
    pointerId: 1, button: 0, isPrimary: true, clientX: x, clientY: y,
  })
  const screen = (point: Vector3) => {
    const p = point.clone().project(camera)
    return [(1 + p.x) * width / 2, (1 - p.y) * height / 2] as const
  }
  return { build, fan, plug, screws, drag, world, screwMount, fanMount, pointer, screen, paint, invalidate, onAction }
}

it('carries the loose rear plug and airflow arrow with the picked-up fan and its R flip', async () => {
  const { build, fan, plug, drag, world, fanMount, pointer, screen, paint, invalidate } = await setup('case')
  const [x, y] = screen(fanMount.position)
  await act(() => { drag.getState().begin(fan, pointer('pointerdown', x, y), build.placements.rearFan) })
  const position = (name: string) => world.getObjectByName(name)!.getWorldPosition(new Vector3())
  paint()
  const parked = position('plug')
  await act(() => { window.dispatchEvent(pointer('pointermove', x + 80, y)) })
  paint()
  expect(position('plug').distanceTo(parked)).toBeGreaterThan(.05)
  const expectUnderOutlet = () => {
    const outlet = position(plug.tether!.node), loose = position('plug')
    expect(loose.x).toBeCloseTo(outlet.x)
    expect(loose.z).toBeCloseTo(outlet.z)
    expect(loose.y).toBeLessThan(outlet.y)
  }
  expectUnderOutlet()
  const arrow = world.getObjectByName('airflow-arrow')!
  const before = new Vector3(0, 0, -1).transformDirection(arrow.matrixWorld)
  invalidate.mockClear()
  await act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' })) })
  expect(invalidate).toHaveBeenCalled()
  paint()
  expectUnderOutlet()
  expect(new Vector3(0, 0, -1).transformDirection(arrow.matrixWorld).dot(before)).toBeCloseTo(-1)
  expect(build.placements.rearFan).toEqual({ slot: 'case.rearFan', rotation: 0 })
})

it('drops the fan at the visible grille footprint after flipping it in the placement view', async () => {
  const { fan, drag, fanMount, pointer, screen, paint, onAction } = await setup('case', stateForStep(am5Content, 's.rearFan'))
  const marker = am5Content.slots.find(s => s.id === 'case.rearFan')!.marker!
  const [x, y] = screen(fanMount.localToWorld(new Vector3(...marker.center)))
  await act(() => { drag.getState().begin(fan, pointer('pointerdown', 20, 299)) })
  await act(() => { window.dispatchEvent(pointer('pointermove', x, y)) })
  await act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' })) })
  paint()
  await act(() => { window.dispatchEvent(pointer('pointerup', x, y)) })
  expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: 'place', part: fan.id, slot: 'case.rearFan', rotation: 180 })
  expect(onAction.mock.results[0].value).toMatchObject({ ok: true, state: { placements: { rearFan: { slot: 'case.rearFan', rotation: 180 } } } })
})

it('drags the screw group across the rear face and drops it at each of the four mounting holes', async () => {
  const { screws, drag, world, screwMount, pointer, screen, paint, onAction } = await setup('rear')
  const slot = am5Content.slots.find(s => s.id === 'case.rearFan.screws')!
  for (const offset of slot.snapOffsets!) {
    const hole = screwMount.localToWorld(new Vector3(...offset)), [x, y] = screen(hole)
    await act(() => { drag.getState().begin(screws, pointer('pointerdown', 20, 299)) })
    await act(() => { window.dispatchEvent(pointer('pointermove', x, y + 5)) })
    paint()
    const ghost = world.getObjectByName('screws')!.getWorldPosition(new Vector3())
    expect(ghost.distanceTo(hole)).toBeLessThan(.012)
    await act(() => { window.dispatchEvent(pointer('pointerup', x, y + 5)) })
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: 'place', part: screws.id, slot: slot.id, rotation: 0 })
    onAction.mockClear()
  }
})
