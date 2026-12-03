// @vitest-environment jsdom
import { act, useState } from 'react'
import { fireEvent, render, within } from '@testing-library/react'
import { PostPanel } from '../ui/PostPanel'
import { createRoot, events, extend } from '@react-three/fiber'
import { expect, it, vi } from 'vitest'
import { useStore } from 'zustand'
import {
  BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, MeshStandardMaterial, OrthographicCamera, Scene, TubeGeometry, Vector3, type Object3D,
} from 'three'
import { createAppStore } from '../app/store'
import { am5Content } from '../content/am5'
import { buildContent, defaultSelection } from '../content/builds'
import { GestureController } from './GestureController'
import { tether } from '../engine/__fixtures__/tether'
import { stateForStep } from '../engine/presets'
import { nextStep } from '../engine/guide'
import { createInitialState } from '../engine/apply'
import { BOARD_SURFACE_Y_M } from './cable'
import { createDragStore } from './drag'
import type { FramingKind } from '../engine/types'
import { chooseFraming, type HdmiTarget, type RearFocus } from './bench-camera'
import { loadBuild } from '../models/build-fixture'
import { installMatingFace } from './snap'
import { cameraFor, canvases, checkHit } from './__fixtures__/power-camera'
import { DragController } from './DragController'
import { PartModel } from './PartModel'

extend({ Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, MeshStandardMaterial })
const models = new Map<string, { scene: Group }>()
vi.mock('./model-cache', () => ({
  useModel: (url: string) => models.get(url.split('/').at(-1)!),
}))

function node(name: string, x: number, y: number) {
  const node = new Group()
  node.name = name
  node.userData.name = name
  node.position.set(x, y, 0)
  return node
}

it('drags the hanging plug, limits its real cable end and snaps only to reachable headers', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const board = node('board', 0, 0), host = node('host', 0, 0), plug = node('plug', 0, 0)
  board.add(node('SLOT_mount', -0.03, 0.02), node('SLOT_h1', 0.05, 0.012), node('SLOT_h2', 0.108, 0.012))
  host.add(node('CABLE_host.out', 0.03, 0.01), new Mesh(new BoxGeometry(0.01, 0.006, 0.01)))
  plug.add(node('CABLE_plug.out', 0.004, 0), new Mesh(new BoxGeometry(0.008, 0.004, 0.006)))
  for (const scene of [board, host, plug]) models.set(scene.name + '.glb', { scene })

  const canvas = document.createElement('canvas')
  canvas.setPointerCapture = vi.fn()
  const size = { left: 0, top: 0, width: 400, height: 400 }
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
  const camera = Object.assign(new OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.001, 2), { manual: true })
  camera.position.y = 0.5
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const world = new Scene()
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { world.updateMatrixWorld() } }
  const root = createRoot(canvas)
  const drag = createDragStore()
  const content = { ...tether, power: am5Content.power, actions: am5Content.actions.filter(a => a.id === 'power.acIn' || a.id === 'power.acOut') }
  const app = createAppStore(content, { state: createInitialState(content) }, false)
  const hint = { current: document.createElement('output') }
  const sockets = new Map<string, Object3D>(), outlets = new Map([['plug', new Group()]])
  function Bench() {
    const build = useStore(app, s => s.build)
    const props = { content, build, sockets, outlets, routes: new Map(), setRoutes: vi.fn(), drag, poses: {}, guidance: { cues: [], arrows: [], highlight: [] },
      onAction: app.getState().dispatch }
    return <GestureController {...props} hint={hint}>
      <PartModel part={tether.parts[0]} {...props} /><DragController {...props} hint={hint} />
    </GestureController>
  }
  const pointer = (type: string, x: number) => act(() => {
    const event = new PointerEvent(type, { clientX: x, clientY: 200, pointerId: 3, isPrimary: true, button: 0 })
    const target = type === 'pointerdown' ? canvas : window
    target.dispatchEvent(event)
  })
  const cableMesh = () => {
    const tubes: Mesh<TubeGeometry>[] = []
    world.traverseVisible(n => { if (n instanceof Mesh && n.geometry instanceof TubeGeometry) tubes.push(n) })
    expect(tubes).toHaveLength(1)
    return tubes[0]
  }
  try {
    const invalidate = vi.fn()
    await root.configure({ gl, size, camera, scene: world, events, dpr: 1, frameloop: 'never',
      onCreated(state) { state.set({ invalidate }) } })
    let time = 0
    const r3f = await act(async () => root.render(<Bench />))
    const frame = () => { act(() => r3f.getState().advance(time += 1 / 60, false)) }
    frame()
    expect(world.getObjectByName('plug')).toBeUndefined()
    await pointer('pointerdown', 200)
    expect(drag.getState().active).toBeNull()
    await act(() => { app.getState().dispatch({ type: 'place', part: 'host', slot: 'mount', rotation: 0 }) })
    frame()
    const start = world.getObjectByName('CABLE_host.out')!.getWorldPosition(new Vector3())
    expect(world.getObjectByName('plug')!.getWorldPosition(new Vector3()).distanceTo(start.clone().setY(BOARD_SURFACE_Y_M))).toBeLessThan(1e-9)
    const hanging = cableMesh().geometry
    frame()
    expect(cableMesh().geometry).toBe(hanging)

    await act(() => { app.getState().dispatch({ type: 'do', action: 'power.acIn' }) })
    for (const x of [200, 170]) { // Free cable end and mounted host.
      await pointer('pointerdown', x)
      expect(drag.getState().active).toBeNull()
      expect(canvas.setPointerCapture).not.toHaveBeenCalled()
      expect(hint.current.textContent).toBe('先拔下电源线，再装拆机箱里的零件。')
      await pointer('pointerup', x)
    }
    await act(() => { app.getState().dispatch({ type: 'do', action: 'power.acOut' }) })

    await act(() => { drag.getState().rotate(); drag.getState().rotate() })
    expect(drag.getState().rotation).toBe(180)
    await pointer('pointerdown', 200)
    expect(drag.getState().active?.part.id).toBe('plug')
    expect(drag.getState().rotation).toBe(0)
    frame()
    expect(cableMesh().geometry.parameters.path.getPoint(.5)).toEqual(hanging.parameters.path.getPoint(.5))
    await pointer('pointermove', 350)
    frame()
    const stretched = cableMesh().geometry
    const tip = stretched.parameters.path.getPoint(1)
    expect(stretched.parameters.path.getPoint(0)).toEqual(start)
    expect(tip.distanceTo(start)).toBeCloseTo(0.1, 8)
    expect(stretched.parameters.path.getLength()).toBeLessThanOrEqual(0.105)
    await pointer('pointerup', 308) // h2 is within snap radius of the constrained plug, but beyond reach.
    frame()
    expect(drag.getState().rotation).toBe(180)
    expect(app.getState().build.placements.plug).toBeUndefined()
    expect(world.getObjectByName('plug')!.getWorldPosition(new Vector3()).distanceTo(start.clone().setY(BOARD_SURFACE_Y_M))).toBeLessThan(1e-9)

    await pointer('pointerdown', 200)
    await pointer('pointerup', 250)
    frame()
    expect(app.getState().build.placements.plug).toEqual({ slot: 'h1', rotation: 0 })
    expect(drag.getState().rotation).toBe(180)
    const seated = cableMesh()
    expect(seated.geometry.parameters.path.getPoint(1)).toEqual(world.getObjectByName('CABLE_plug.out')!.getWorldPosition(new Vector3()))
    const dispose = vi.spyOn(seated.geometry, 'dispose')
    // Demand renders from unrelated camera motion must reuse the seated cable geometry.
    const geometry = seated.geometry
    invalidate.mockClear()
    frame()
    expect(seated.geometry).toBe(geometry)
    expect(dispose).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
    sockets.get('h1')!.position.y += 0.002
    frame()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(seated.geometry.parameters.path.getPoint(1).y).toBeCloseTo(0.014)
    const unplugDispose = vi.spyOn(seated.geometry, 'dispose')
    const buildBeforePress = app.getState().build
    await pointer('pointerdown', 170)
    expect(app.getState().notice).toBe('先拔下测试插头')
    expect(hint.current.hidden).toBe(true)
    expect(app.getState().build).toBe(buildBeforePress)
    await pointer('pointerup', 40)
    expect(app.getState().notice).toBe('先拔下测试插头')
    expect(app.getState().build.placements.host).toBeDefined()
    // The same plug can reach a header on a different mounting plane.
    sockets.get('h2')!.position.set(-0.052, 0.08, 0)
    const seatedMidpoint = seated.geometry.parameters.path.getPoint(.5)
    await pointer('pointerdown', 250)
    frame()
    expect(cableMesh().geometry.parameters.path.getPoint(.5)).toEqual(seatedMidpoint)
    // Reframe h2 under the original press point while carrying the seated plug from h1.
    camera.position.x = sockets.get('h2')!.position.x - sockets.get('h1')!.position.x
    // No frame before pointerup: release must sample the new camera itself.
    await pointer('pointermove', 280)
    await pointer('pointermove', 250)
    await pointer('pointerup', 250)
    camera.position.x = 0
    camera.updateMatrixWorld()
    frame()
    expect(app.getState().build.placements.plug?.slot).toBe('h2')
    await pointer('pointerdown', 148)
    await pointer('pointerup', 40)
    frame()
    expect(app.getState().build.placements.plug).toBeUndefined()
    expect(unplugDispose).toHaveBeenCalled()
    expect(world.getObjectByName('plug')!.getWorldPosition(new Vector3()).distanceTo(start.clone().setY(BOARD_SURFACE_Y_M))).toBeLessThan(1e-9)
    await pointer('pointerdown', 170)
    await pointer('pointermove', 130)
    frame()
    expect(cableMesh().geometry.parameters.path.getPoint(0).x).toBeCloseTo(-0.04)
    await pointer('pointerup', 40)
    frame()
    expect(world.getObjectByName('plug')).toBeUndefined()
  } finally {
    await act(() => root.unmount())
    models.clear()
    vi.unstubAllGlobals()
  }
})

async function powerBench(framing: FramingKind = 'power', hdmiTarget?: HdmiTarget, source = am5Content) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const physical = source.parts.filter(p => ['acPlug', 'hdmiPlug'].includes(p.id))
  expect(physical).toHaveLength(2)
  const host = { id: 'rig', name: '机尾', model: 'rig', kind: 'bench', fixed: true, slotKinds: [] }
  const fixture = node('rig', 0, 0)
  for (const [id, x, y] of [['psu.ac', -.05, .03], ['gpu.hdmi', .05, .03], ['mb.hdmi', .05, -.03], ['gpu.hdmi2', .10, .03]] as const) {
    if (!source.slots.some(slot => slot.id === id)) continue
    const socket = node('SLOT_' + id, x, y)
    socket.rotation.x = Math.PI / 2
    fixture.add(socket)
  }
  const screen = new Mesh(new BoxGeometry(.02, .02, .004))
  screen.name = screen.userData.name = 'SCREEN_monitor'
  screen.position.set(.12, -.07, 0)
  fixture.add(screen)
  const buttons = ['HANDLE_psu.rocker.on', 'HANDLE_psu.rocker.off', 'HANDLE_case.powerButton', 'HANDLE_other']
  for (const [i, name] of buttons.entries()) {
    const mesh = new Mesh(new BoxGeometry(.012, .012, .004))
    mesh.name = mesh.userData.name = name
    mesh.position.set(-.065+.03*i, .085, 0)
    if (i === 2) {
      const pivot = node('PIVOT_case.powerButton', 0, 0)
      pivot.userData.travelMm = 1.1
      pivot.add(mesh)
      fixture.add(pivot)
    } else fixture.add(mesh)
  }
  const parts = physical.map((p, i) => {
    fixture.add(node(p.tether!.node, -.1, .12*i))
    const plug = node(p.id, 0, 0)
    const mesh = new Mesh(new BoxGeometry(.012, .012, .01))
    mesh.name = mesh.userData.name = 'HANDLE_plug.body'
    plug.add(mesh, node('CABLE_plug.out', 0, .008))
    models.set(p.model + '.glb', { scene: plug })
    return { ...p, tether: { ...p.tether!, host: 'rig', route: [], tipBelowOriginMm: 75*i } }
  })
  models.set('rig.glb', { scene: fixture })
  const content = { ...source, parts: [host, ...parts], gestures: [], poses: [], holds: [],
    slots: source.slots.filter(s => s.matingFace).map(s => ({ ...s, host: 'rig' })),
    actions: [...source.actions.filter(a => source.power!.allowedActions.includes(a.id)).map(a => ({ ...a, host: 'rig' })),
      { id: 'other', host: 'rig', handle: 'HANDLE_other', label: '其他', sources: [], set: {} }] }
  const state = stateForStep(source, 's.hdmi')
  const app = createAppStore(content, { state }, false)
  const drag = app.getState().drag, hint = { current: document.createElement('output') }
  const canvas = document.createElement('canvas')
  canvas.setPointerCapture = vi.fn()
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
  const camera = Object.assign(new OrthographicCamera(-.2,.2,.2,-.2,.001,2), { manual: true })
  camera.position.z = .5
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const world = new Scene(), root = createRoot(canvas)
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { world.updateMatrixWorld(true) } }
  const sockets = new Map<string, Object3D>(), outlets = new Map(parts.map(p => [p.id, new Group()]))
  const onAction = vi.fn(app.getState().dispatch)
  const frameRequest = vi.fn<(kind: FramingKind, focus?: RearFocus) => void>()
  const sceneSelection = vi.fn<(kind: FramingKind, focus?: RearFocus) => void>()
  let displayed: { framing: FramingKind; rearFocus?: RearFocus }
  function Bench() {
    const [view, setView] = useState({ framing, rearFocus: undefined as RearFocus | undefined })
    displayed = view
    function onFrame(framing: FramingKind, rearFocus?: RearFocus) {
      frameRequest(framing, rearFocus)
      setView({ framing, rearFocus })
    }
    function onSelectFrame(framing: FramingKind, rearFocus?: RearFocus) {
      sceneSelection(framing, rearFocus)
      setView({ framing, rearFocus })
    }
    const build = useStore(app, s => s.build)
    const props = { ...view, hdmiTarget, powerContext: framing.startsWith('power'), onFrame, onSelectFrame, content, build, getBuild: () => app.getState().build, onAction, drag, sockets, outlets, routes: new Map(),
      setRoutes: vi.fn(), poses: {}, guidance: { cues: [], highlight: [], arrows: [] } }
    return <GestureController {...props} hint={hint}><PartModel part={host} {...props}/><DragController {...props} hint={hint}/></GestureController>
  }
  const pointer = (type: string, x: number, y: number) => act(() => {
    const target = type === 'pointermove' ? window : canvas
    target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true, bubbles: true }))
    if (type === 'pointerup') window.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, isPrimary: true }))
  })
  await root.configure({ gl, size: { width: 400, height: 400, top: 0, left: 0 }, events, camera, scene: world, frameloop: 'never' })
  const r3f = await act(async () => root.render(<Bench/>))
  let t = 0
  const frame = () => { act(() => r3f.getState().advance(t += 1/60, false)) }
  const tap = async (x: number) => {
    await pointer('pointerdown', x, 115)
    await pointer('pointerup', x, 115)
    await pointer('click', x, 115)
    frame()
  }
  const carry = async (part: string, x: number, y: number, newX: number, newY: number) => {
    await pointer('pointerdown', x, y)
    expect(drag.getState().active?.part.id).toBe(part)
    await pointer('pointermove', newX, newY)
    frame()
    const copies = world.getObjectsByProperty('name', part)
    expect(copies.some(copy => !copy.visible)).toBe(true)
    const preview = copies.find(copy => copy.visible)!.getWorldPosition(new Vector3())
    expect(preview.toArray()).toEqual([(newX - 200) / 1000, (200 - newY) / 1000, .017].map(n => expect.closeTo(n, 6)))
    await pointer('pointerup', newX, newY)
    frame()
  }
  frame()
  return { state, app, drag, world, camera, frame, frameRequest, sceneSelection, view: () => displayed, pointer, tap, carry, onAction,
    rerender: () => act(() => { app.setState(s => ({ build: { ...s.build } })) }),
    async dispose() {
      await act(() => root.unmount())
      models.clear()
      vi.unstubAllGlobals()
    },
  }
}

it.each(['board', 'case', 'panel'] as const)('leaves the %s view in place on a bare power or HDMI socket', async kind => {
  const bench = await powerBench(kind)
  try {
    for (const [x, y] of [[150, 170], [250, 170], [250, 230]]) {
      await bench.pointer('pointerdown', x, y)
      await bench.pointer('pointerup', x, y)
    }
    expect(bench.frameRequest).not.toHaveBeenCalled()
    expect(bench.sceneSelection).not.toHaveBeenCalled()
    expect(bench.onAction).not.toHaveBeenCalled()
  } finally { await bench.dispose() }
})

it('inspects bare sockets in the power phase', async () => {
  const bench = await powerBench()
  try {
    for (const [id, x, y] of [['psu.ac', 150, 170], ['gpu.hdmi', 250, 170], ['mb.hdmi', 250, 230]] as const) {
      await bench.pointer('pointerdown', x, y)
      expect(bench.sceneSelection).toHaveBeenLastCalledWith('powerRear', id)
      await bench.pointer('pointerup', x, y)
    }
    await bench.pointer('pointerdown', 320, 270)
    expect(bench.sceneSelection).toHaveBeenLastCalledWith('powerScreen', undefined)
    expect(bench.frameRequest).not.toHaveBeenCalled()
    expect(bench.onAction).not.toHaveBeenCalled()
  } finally { await bench.dispose() }
})

it('inspects and connects the second Radeon HDMI port, then moves the seated head to the first', async () => {
  const source = buildContent({ ...defaultSelection, gpu: 'pulse9060xt' })
  const bench = await powerBench('powerRear', 'gpu.hdmi2', source)
  const ui = render(<PostPanel store={bench.app} />)
  try {
    fireEvent.click(ui.getByText('辅助操作', { selector: 'summary' }))
    const primary = ui.getByRole('button', { name: 'HDMI 接显卡' })
    const secondary = ui.getByRole('button', { name: 'HDMI 接显卡第二个 HDMI 口' })
    await bench.pointer('pointerdown', 300, 170)
    await bench.pointer('pointerup', 300, 170)
    expect(bench.sceneSelection).toHaveBeenLastCalledWith('powerRear', 'gpu.hdmi2')
    await bench.carry('hdmiPlug', 100, 125, 300, 170)
    expect(bench.frameRequest).toHaveBeenLastCalledWith('powerRear', 'gpu.hdmi2')
    expect(bench.onAction).toHaveBeenLastCalledWith({ type: 'do', action: 'display.toGpu2' })
    const second = bench.world.getObjectByName('SLOT_gpu.hdmi2')!
    expect(second.getObjectByName('hdmiPlug')).toBeDefined()
    expect(secondary.getAttribute('aria-disabled')).toBe('true')
    expect(primary.getAttribute('aria-disabled')).toBe('false')
    await bench.carry('hdmiPlug', 300, 170, 250, 170)
    expect(bench.onAction).toHaveBeenLastCalledWith({ type: 'do', action: 'display.toGpu' })
    expect(second.getObjectByName('hdmiPlug')).toBeUndefined()
    expect(bench.world.getObjectByName('SLOT_gpu.hdmi')!.getObjectByName('hdmiPlug')).toBeDefined()
    expect(primary.getAttribute('aria-disabled')).toBe('true')
    expect(secondary.getAttribute('aria-disabled')).toBe('false')
  } finally { ui.unmount(); await bench.dispose() }
})

it.each(['gpu.hdmi', 'mb.hdmi'] as const)('keeps the selected %s destination on HDMI pickup', async focus => {
  const bench = await powerBench('powerRear', focus)
  try {
    await bench.pointer('pointerdown', 100, 125)
    expect(bench.drag.getState().active?.part.id).toBe('hdmiPlug')
    expect(bench.view()).toEqual({ framing: 'powerRear', rearFocus: focus })
  } finally { await bench.dispose() }
})

it.each([0, 2, 3, 30])('returns to the centred HDMI port after a %i px excursion', async distance => {
  const bench = await powerBench('powerRear', 'gpu.hdmi')
  const { world, camera, pointer, frame } = bench
  function centreOn(point: Vector3) {
    camera.position.set(point.x, point.y, camera.position.z)
    camera.updateMatrixWorld()
  }
  try {
    const pickup = world.getObjectByName('hdmiPlug')!.getWorldPosition(new Vector3())
    centreOn(pickup)
    await pointer('pointerdown', 200, 200)
    expect(bench.drag.getState().active?.part.id).toBe('hdmiPlug')
    expect(bench.view().rearFocus).toBe('gpu.hdmi')
    const port = world.getObjectByName('SLOT_gpu.hdmi')!.getWorldPosition(new Vector3())
    centreOn(port)
    if (distance) {
      await pointer('pointermove', 200 + distance, 200)
      await pointer('pointermove', 200, 200)
    }
    frame()
    const preview = world.getObjectsByProperty('name', 'hdmiPlug').find(copy => copy.visible)!
    const moved = distance >= 3
    const expected = moved ? port.clone().add(new Vector3(0, 0, .017)) : pickup
    expect.soft(preview.getWorldPosition(new Vector3()).distanceTo(expected)).toBeLessThan(1e-6)
    await pointer('pointerup', 200, 200)
    expect(bench.app.getState().build.flags['display.gpu']).toBe(moved)
  } finally { await bench.dispose() }
})

it.each([['gpu.hdmi', 170], ['mb.hdmi', 230]] as const)('dwells on %s and presents a 24 CSS px drop during the live drag', async (id, y) => {
  const bench = await powerBench()
  try {
    const model = await loadBuild(bench.state)
    const objects: Object3D[] = [], nodes = new Map<string, Object3D>()
    model.scene.traverseVisible(obj => { if (obj instanceof Mesh) objects.push(obj) })
    for (const slot of am5Content.slots.filter(s => s.matingFace)) {
      const socket = model.node(slot.host, 'SLOT_' + slot.id)
      installMatingFace(socket, slot.matingFace!)
      nodes.set(slot.id, socket)
      objects.push(socket)
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await bench.pointer('pointerdown', 100, 125)
    expect(bench.view().rearFocus).toBe('outputs')
    await bench.pointer('pointermove', 250, y)
    await act(() => { vi.advanceTimersByTime(225) })
    await bench.rerender()
    await act(() => { vi.advanceTimersByTime(224) })
    expect(bench.view().rearFocus).toBe('outputs')
    await act(() => { vi.advanceTimersByTime(1) })
    expect(bench.frameRequest).toHaveBeenLastCalledWith('powerRear', id)
    expect(bench.drag.getState().active?.part.id).toBe('hdmiPlug')
    const { framing, rearFocus } = bench.view()
    const socket = nodes.get(id)!
    for (const [width, height] of canvases) {
      const camera = cameraFor(framing, rearFocus!, nodes, width, height)
      checkHit(socket, socket.getWorldPosition(new Vector3()), camera, objects, width, height)
    }
    await bench.pointer('pointerup', 250, y)
    expect(bench.onAction).toHaveBeenCalledWith({ type: 'do', action: id === 'gpu.hdmi' ? 'display.toGpu' : 'display.toBoard' })
  } finally { vi.useRealTimers(); await bench.dispose() }
})

it.each([[197, 'gpu.hdmi'], [203, 'mb.hdmi']] as const)('selects the nearer visible HDMI face at y=%i', async (y, slot) => {
  const bench = await powerBench()
  try {
    await bench.pointer('pointerdown', 100, 125)
    await bench.pointer('pointermove', 250, y)
    bench.frame()
    expect(bench.drag.getState().previewSlot).toBe(slot)
    await bench.pointer('pointerup', 250, y)
    expect(bench.onAction).toHaveBeenCalledExactlyOnceWith({ type: 'do', action: slot === 'gpu.hdmi' ? 'display.toGpu' : 'display.toBoard' })
  } finally { await bench.dispose() }
})

it('rejects a nearby rear-facing port and checks occlusion on the centre ray', async () => {
  const bench = await powerBench()
  try {
    const socket = bench.world.getObjectByName('SLOT_gpu.hdmi')!
    socket.rotation.x += Math.PI
    bench.frame()
    await bench.pointer('pointerdown', 100, 125)
    await bench.pointer('pointerup', 284, 170)
    expect(bench.onAction).not.toHaveBeenCalled()
    socket.rotation.x -= Math.PI
    const cover = new Mesh(new BoxGeometry(.006, .006, .002))
    cover.position.set(.05, .03, .012)
    bench.world.add(cover)
    bench.frame()
    await bench.pointer('pointerdown', 100, 125)
    await bench.pointer('pointerup', 284, 170)
    expect(bench.onAction).not.toHaveBeenCalled()
    cover.geometry.dispose()
  } finally { await bench.dispose() }
})

it('frames the button before a press and dispatches once per subsequent short press', async () => {
  const bench = await powerBench()
  try {
    await bench.tap(195)
    expect(bench.view().framing).toBe('powerTop')
    expect(bench.onAction).not.toHaveBeenCalled()
    await bench.tap(195)
    await bench.pointer('click', 195, 115)
    expect(bench.onAction.mock.calls).toEqual([[{ type: 'do', action: 'power.button' }]])
  } finally { await bench.dispose() }
})

it('reaches the same BIOS through the four 3D operations and the four auxiliary commands', async () => {
  const bench = await powerBench()
  const assisted = createAppStore(am5Content, { state: bench.state }, false)
  const ui = render(<><section aria-label="三维操作结果"><PostPanel store={bench.app} /></section>
    <section aria-label="辅助操作结果"><PostPanel store={assisted} /></section></>)
  try {
    const panel = within(ui.getByRole('region', { name: '辅助操作结果' }))
    fireEvent.click(panel.getByText('辅助操作', { selector: 'summary' }))
    const compareOperation = async (label: string, gesture: () => Promise<void>) => {
      await gesture()
      const button = panel.getByRole<HTMLButtonElement>('button', { name: label })
      expect(button.getAttribute('aria-disabled')).toBe('false')
      fireEvent.click(button)
      expect(assisted.getState().build).toEqual(bench.app.getState().build)
    }
    const actions = [
      ['接上电源线', () => bench.carry('acPlug', 100, 200, 150, 170)],
      ['拨到 I', () => bench.tap(135)],
      ['HDMI 接显卡', () => bench.carry('hdmiPlug', 100, 125, 250, 170)],
      ['按开机键', async () => { await bench.tap(195); await bench.tap(195) }],
    ] as const
    vi.useFakeTimers()
    for (const [label, gesture] of actions) await compareOperation(label, gesture)
    expect(bench.onAction.mock.calls.map(([a]) => a)).toEqual(
      ['power.acIn', 'power.switchOn', 'display.toGpu', 'power.button'].map(action => ({ type: 'do', action })))
    expect(ui.getAllByRole('heading', { name: '正在自检' })).toHaveLength(2)
    act(() => vi.advanceTimersByTime(3000))
    expect(ui.getAllByRole('heading', { name: '进入 BIOS' })).toHaveLength(2)
    expect(ui.getAllByRole('region', { name: '显示器画面' }).map(el => el.textContent)).toEqual(['BIOS 教学简图', 'BIOS 教学简图'])

    await compareOperation('HDMI 接主板', () => bench.carry('hdmiPlug', 250, 170, 250, 230))
    expect(ui.getAllByText('无信号')).toHaveLength(2)
    await compareOperation('拔下 HDMI', () => bench.carry('hdmiPlug', 250, 230, 290, 240))
    expect(ui.getAllByText('无信号')).toHaveLength(2)
    await compareOperation('拨到 O', () => bench.tap(165))
    await compareOperation('拔下电源线', () => bench.carry('acPlug', 150, 170, 187, 170))
    expect(assisted.getState().build.placements).toBe(bench.state.placements)
  } finally {
    ui.unmount()
    vi.useRealTimers()
    await bench.dispose()
  }
})

it('plugs within 36 CSS px of a visible mating face, rejects obstructions and hot-swaps through the original commands', async () => {
  const bench = await powerBench('powerTop')
  const { state, app, world, frame, pointer, tap, carry, onAction } = bench
  try {
    const button = world.getObjectByName('PIVOT_case.powerButton')!
    await pointer('pointerdown', 195, 115)
    expect(button.position.y).toBeCloseTo(.0011, 6)
    await pointer('pointerup', 195, 115)
    await pointer('click', 195, 115)
    await pointer('click', 195, 115)
    for (let i = 0; i < 60; i++) frame()
    expect(button.position.y).toBeCloseTo(0, 7)
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(app.getState().build.flags).toMatchObject({ 'power.attempt': true, 'power.on': false })
    await carry('acPlug', 100, 200, 150, 170)
    expect(app.getState().build.flags['power.ac']).toBe(true)
    await tap(135)
    expect(app.getState().build.flags['power.switch']).toBe(true)
    await tap(195) // Aim at the top button from the rocker view.
    await tap(195)
    expect(app.getState().build.flags['power.on']).toBe(true)
    await tap(225)
    expect(onAction.mock.calls.flat()).not.toContainEqual({ type: 'do', action: 'other' })
    await carry('hdmiPlug', 100, 125, 287, 170) // 37 px misses both ports.
    expect(app.getState().build.flags['display.gpu']).toBe(false)
    const cover = new Mesh(new BoxGeometry(.025, .018, .002))
    cover.position.set(.05, .03, .012)
    world.add(cover)
    frame()
    await carry('hdmiPlug', 100, 125, 250, 170)
    expect(app.getState().build.flags['display.gpu']).toBe(false)
    cover.removeFromParent()
    cover.geometry.dispose()
    await carry('hdmiPlug', 100, 125, 286, 170)
    expect(app.getState().build.flags).toMatchObject({ 'power.on': true, 'display.gpu': true })
    await carry('hdmiPlug', 250, 170, 250, 230)
    expect(app.getState().build.flags).toMatchObject({ 'power.on': true, 'display.board': true, 'display.gpu': false })
    await carry('hdmiPlug', 250, 230, 290, 240)
    await tap(165)
    expect(app.getState().build.flags).toMatchObject({ 'power.switch': false, 'power.on': false, 'power.ac': true })
    await carry('acPlug', 150, 170, 187, 170)
    expect(onAction.mock.calls.map(([a]) => a)).toEqual([
      'power.button', 'power.acIn', 'power.switchOn', 'power.button', 'display.toGpu', 'display.toBoard', 'display.off', 'power.switchOff', 'power.acOut',
    ].map(action => ({ type: 'do', action })))
    expect(app.getState().build.placements).toBe(state.placements)
  } finally { await bench.dispose() }
})

it('dispatches on the first press in the automatic first-boot button view', async () => {
  const build = stateForStep(am5Content, 's.pressPower')
  const bench = await powerBench(chooseFraming({ content: am5Content, build, step: nextStep(am5Content, build) }))
  try {
    await bench.tap(195)
    expect(bench.onAction.mock.calls).toEqual([[{ type: 'do', action: 'power.button' }]])
  } finally { await bench.dispose() }
})
