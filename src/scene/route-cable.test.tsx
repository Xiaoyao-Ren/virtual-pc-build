// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, events, extend } from '@react-three/fiber'
import { useStore } from 'zustand'
import { BoxGeometry, CurvePath, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, TubeGeometry, Vector3, type Object3D } from 'three'
import { expect, it, vi } from 'vitest'
import { route } from '../engine/__fixtures__/route'
import { createInitialState } from '../engine/apply'
import { createAppStore } from '../app/store'
import { createDragStore } from './drag'
import { DragController } from './DragController'
import { PartModel } from './PartModel'

extend({ Group, Mesh, MeshStandardMaterial })
const models = new Map<string, { scene: Group }>()
vi.mock('./model-cache', () => ({ useModel: (url: string) => models.get(url.split('/').at(-1)!) }))

function node(name: string, x = 0, y = 0) {
  const group = new Group()
  group.name = group.userData.name = name
  group.position.set(x, y, 0)
  return group
}

it.each([{ kind: 'bench', floorY: 0 }, { kind: 'case', floorY: .026 }])(
  'hangs in the $kind frame, switches to the hole and limits the dragged and seated cable there', async ({ kind, floorY }) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const room = node('room'), a = node('SLOT_room.a', 0, .09), b = node('SLOT_room.b', 0, .09)
    const hole = node('ROUTE_room.hole', -.1, .04)
    hole.rotation.y = Math.PI
    b.rotation.x = Math.PI
    room.add(a, b, hole, node('SLOT_room.header', .15, .04))
    const box = node('box'), lead = node('lead'), tip = node('tip')
    box.add(node('SLOT_box.out'))
    lead.add(node('CABLE_lead.out', 0, .04))
    tip.add(node('CABLE_plug.out'), new Mesh(new BoxGeometry(.01, .006, .01)))
    for (const scene of [room, box, lead, tip]) models.set(scene.name + '.glb', { scene })

    const canvas = document.createElement('canvas')
    canvas.setPointerCapture = vi.fn()
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
    const camera = Object.assign(new OrthographicCamera(-.2, .2, .2, -.2, .001, 2), { manual: true })
    camera.position.y = .6
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const world = new Scene()
    const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { world.updateMatrixWorld() } }
    const root = createRoot(canvas), drag = createDragStore()
    const content = structuredClone(route)
    const noseMm = kind === 'bench' ? 9.14 : 0
    content.parts.find(p => p.id === 'tip')!.tether!.tipBelowOriginMm = noseMm
    content.parts[0].kind = kind
    content.parts[0].position = [0, .018, 0]
    content.initialPlacements!.box.slot = 'room.b'
    const app = createAppStore(content, { state: createInitialState(content) }, false)
    const sockets = new Map<string, Object3D>(), outlets = new Map([['tip', new Group()]])
    function Bench() {
      const build = useStore(app, s => s.build)
      const [routes, setRoutes] = useState(new Map<string, Object3D>())
      const props = { content, build, sockets, outlets, routes, setRoutes, drag, poses: {}, guidance: { cues: [], arrows: [], highlight: [] },
        onAction: app.getState().dispatch }
      return <><PartModel part={content.parts[0]} {...props} /><DragController {...props} hint={{ current: null }} /></>
    }
    const pointer = (type: string, x: number) => act(() => {
      const target = type === 'pointerdown' ? canvas : window
      target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 200, pointerId: 3, isPrimary: true, button: 0 }))
    })
    const position = (id: string) => world.getObjectByName(id)!.getWorldPosition(new Vector3())
    const tube = () => {
      const tubes: Mesh<TubeGeometry>[] = []
      world.traverseVisible(n => { if (n instanceof Mesh && n.geometry instanceof TubeGeometry) tubes.push(n) })
      expect(tubes).toHaveLength(1)
      return tubes[0]
    }
    try {
      await root.configure({ gl, size: { left: 0, top: 0, width: 400, height: 400 }, camera, scene: world, events, dpr: 1, frameloop: 'never' })
      let time = 0
      const r3f = await act(async () => root.render(<Bench />))
      const frame = () => r3f.getState().advance(time += 1 / 60, false)
      frame()
      // Restore an already-routed build before any pointer event or subsequent build update.
      expect(position('tip').x).toBeCloseTo(-.11, 9)
      await act(() => { app.getState().dispatch({ type: 'place', part: 'box', slot: 'room.a', rotation: 0 }) })
      frame()
      expect(position('tip').y).toBeCloseTo(.018 + floorY + noseMm / 1000, 9)
      world.getObjectByName(a.name)!.rotation.x = Math.PI
      frame()
      expect(position('tip').y).toBeCloseTo(.018 + floorY + noseMm / 1000, 9)
      expect(position('tip').y).toBeLessThan(position('CABLE_lead.out').y)
      const direct = tube()
      expect(direct.matrixWorld.equals(world.getObjectByName('room')!.matrixWorld)).toBe(true)
      expect(direct.localToWorld(direct.geometry.parameters.path.getPoint(.5)).y).toBeLessThan(position('CABLE_lead.out').y)

      await act(() => { app.getState().dispatch({ type: 'place', part: 'box', slot: 'room.b', rotation: 0 }) })
      frame()
      const anchor = world.getObjectByName(hole.name)!
      const rest = anchor.localToWorld(new Vector3(.01, 0, 0))
      expect(position('tip').distanceTo(rest)).toBeLessThan(1e-9)
      const seated = tube().geometry
      expect(seated.parameters.path).toBeInstanceOf(CurvePath)
      expect((seated.parameters.path as CurvePath<Vector3>).curves).toHaveLength(2)
      frame()
      expect(tube().geometry).toBe(seated)
      anchor.position.x += .01
      frame()
      expect(tube().geometry).not.toBe(seated)
      expect(position('tip').x).toBeCloseTo(-.1)

      await pointer('pointerdown', 100)
      const cable = drag.getState().active?.cable
      expect(cable?.anchor).toBe(anchor)
      const free = .3 - position(hole.name).distanceTo(position('CABLE_lead.out')) * 1.05
      expect(cable!.freeLengthM).toBeCloseTo(free, 12)
      await pointer('pointermove', 395)
      frame()
      const mesh = tube()
      const end = mesh.localToWorld(mesh.geometry.parameters.path.getPoint(1))
      expect(end.distanceTo(position(hole.name))).toBeCloseTo(free, 8)
      expect(mesh.geometry.parameters.path.getLength()).toBeLessThanOrEqual(.315)
      await pointer('pointerup', 280) // The alternate snap point is reachable, but the seated plug is not.
      frame()
      expect(app.getState().build.placements.tip).toBeUndefined()
      sockets.get('room.header')!.position.x = .04
      await pointer('pointerdown', 100)
      await pointer('pointerup', 240)
      frame()
      expect(app.getState().build.placements.tip?.slot).toBe('room.header')
      const connected = tube().geometry
      anchor.position.x -= .003
      frame()
      expect(tube().geometry).not.toBe(connected)
      await act(() => { app.getState().dispatch({ type: 'remove', part: 'tip' }) })
      frame()
      await act(() => { app.getState().dispatch({ type: 'place', part: 'box', slot: 'room.a', rotation: 0 }) })
      frame()
      expect((tube().geometry.parameters.path as CurvePath<Vector3>).curves).toHaveLength(1)
    } finally {
      await act(() => root.unmount())
      models.clear()
      vi.unstubAllGlobals()
    }
  })
