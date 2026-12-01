// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, events, extend } from '@react-three/fiber'
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, RingGeometry, OrthographicCamera, PerspectiveCamera, Spherical, Scene, TubeGeometry, Vector3, type Object3D } from 'three'
import { expect, it, vi } from 'vitest'
import { currentGuideStep } from '../app/store'
import { convexHull, type ScreenPoint } from './drop'
import { stepGuidance } from './step-guidance'
import { am5Content } from '../content/am5'
import { applyAction, createInitialState } from '../engine/apply'
import type { Action, Content, Rotation } from '../engine/types'
import { stateForStep } from '../engine/presets'
import { loadModel } from '../models/build-fixture'
import { benchCamera, benchZoom, chooseFraming, frameFor, initialOrbitTarget, psuWorkArea } from './bench-camera'
import { targetPoses } from '../engine/poses'
import { createDragStore } from './drag'
import { DragController } from './DragController'
import { GestureController } from './GestureController'
import { PartModel } from './PartModel'

extend({ Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, RingGeometry })
const models = new Map<string, { scene: Group }>()
vi.mock('./model-cache', () => ({ useModel: (url: string) => models.get(url.split('/').at(-1)!) }))

function named<T extends Object3D>(object: T, name: string) {
  object.name = name
  object.userData.name = name
  return object
}

it('only lifts by a free edge grip, carries installed parts, and returns home on a missed drop', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const bench = named(new Group(), 'bench')
  const seat = named(new Group(), 'SLOT_desk.board')
  const rim = named(new Mesh(new BoxGeometry(.002, .002, .002), new MeshStandardMaterial()), 'desk-rim')
  rim.position.x = .08
  seat.add(rim)
  bench.add(seat)
  const board = named(new Group(), 'PART_ROOT')
  const pcb = named(new Mesh(new BoxGeometry(0.1, 0.002, 0.1)), 'HANDLE_test.click')
  const grip = named(new Mesh(new BoxGeometry(0.004, 0.002, 0.08)), 'HANDLE_mb.gripW')
  grip.position.x = -0.052
  const mount = named(new Group(), 'SLOT_chip')
  mount.position.x = 0.03
  const parked = named(new Group(), 'PIVOT_parked')
  board.add(pcb, grip, mount, parked)
  const chip = named(new Group(), 'installed-chip')
  const outlet = named(new Group(), 'CABLE_host.out')
  outlet.position.set(0.01, 0.08, 0.02)
  chip.add(outlet)
  const plug = named(new Group(), 'hanging-plug')
  plug.add(named(new Group(), 'CABLE_plug.out'))
  for (const [model, scene] of [['bench', bench], ['motherboard_am5_atx', board], ['chip', chip], ['plug', plug]] as const) {
    models.set(model + '.glb', { scene })
  }
  const benchPart = { id: 'bench', kind: 'bench', name: 'bench', model: 'bench', fixed: true, slotKinds: [] }
  const boardPart = { ...am5Content.parts.find(p => p.kind === 'motherboard')!, id: 'testBoard', carryHeight: 0.12 }
  const content: Content = {
    ...am5Content, parts: [benchPart, boardPart, { id: 'cpu', kind: 'chip', model: 'chip', name: 'chip', slotKinds: ['chip'] },
      { id: 'plug', kind: 'plug', model: 'plug', name: 'plug', slotKinds: [], tether: { host: 'cpu', node: outlet.name, lengthMm: 150 } }],
    slots: [{ id: 'desk.board', kind: 'motherboard', host: 'bench',
      removeRequires: { flag: 'free', is: true }, removeBlockedReason: '先松开固定件。' },
      { id: 'chip', kind: 'chip', host: boardPart.id }],
    initialPlacements: { [boardPart.id]: { slot: 'desk.board', rotation: 0 }, cpu: { slot: 'chip', rotation: 0 } },
    initialFlags: { free: true, slide: false }, actions: [
      { id: 'test.click', host: boardPart.id, label: '点击', set: { free: true }, sources: [] },
    ],
    gestures: [{ id: 'slide', action: 'slide', part: boardPart.id, handle: 'HANDLE_mb.gripW',
      when: { flag: 'slide', is: true }, axis: [1, 0, 0], distance: 0.06, wrongHint: '向右推。', live: [] }],
    holds: [], poses: [{ part: boardPart.id, node: parked.name,
      rules: [{ when: { all: [] }, pose: { anchor: 'home', pos: [0, 0, -0.1] } }] }],
  }
  const canvas = document.createElement('canvas'), hint = { current: document.createElement('output') }
  canvas.setPointerCapture = vi.fn()
  const size = { left: 0, top: 0, width: 400, height: 400 }
  Object.defineProperties(canvas, { clientWidth: { value: size.width }, clientHeight: { value: size.height } })
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
  const camera = Object.assign(new OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.001, 2), { manual: true })
  camera.position.y = 0.6
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const scene = new Scene()
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { scene.updateMatrixWorld() } }
  const root = createRoot(canvas)
  const drag = createDragStore(), build = createInitialState(content)
  const onAction = vi.fn(() => ({ ok: true as const, state: build }))
  const sceneProps = { content, build, drag, onAction, routes: new Map(), setRoutes: vi.fn(), sockets: new Map<string, Object3D>(), outlets: new Map([['plug', new Group()]]),
    poses: targetPoses(content, build),
    guidance: { cues: [], arrows: [], highlight: ['SLOT_desk.board'] } }
  const pointer = (type: string, x: number) => act(() => {
    const event = new PointerEvent(type, { clientX: x, clientY: 200, pointerId: 9, isPrimary: true, button: 0 })
    const target = type === 'pointerdown' || type === 'click' || (type === 'pointermove' && !drag.getState().active) ? canvas : window
    target.dispatchEvent(event)
  })
  try {
    await root.configure({ gl, size, camera, scene, events, dpr: 1, frameloop: 'never' })
    const r3f = await act(async () => root.render(<GestureController {...sceneProps} hint={hint}>
      <PartModel part={benchPart} {...sceneProps} /><DragController {...sceneProps} hint={hint} />
    </GestureController>))
    let time = 0
    const frame = () => r3f.getState().advance(time += 1 / 60, false)
    const position = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new Vector3())
    const wireMidpoint = () => {
      let point: Vector3 | undefined
      scene.traverseVisible(node => {
        if (node instanceof Mesh && node.geometry instanceof TubeGeometry) {
          point = node.localToWorld(node.geometry.parameters.path.getPoint(0.5))
        }
      })
      return point!
    }
    frame()
    const wireStart = wireMidpoint(), plugStart = position('hanging-plug')
    expect(plugStart.y).toBeCloseTo(.0016, 9)
    await pointer('pointermove', 200)
    expect(canvas.style.cursor).not.toBe('grab')
    await pointer('pointerdown', 200)
    expect(drag.getState().active).toBeNull()
    await pointer('pointerup', 200)
    await pointer('pointermove', 148)
    expect(canvas.style.cursor).toBe('grab')
    await pointer('pointerdown', 148)
    expect(drag.getState().active?.part.id).toBe(boardPart.id)
    const mountedRim = scene.getObjectByName('desk-rim') as typeof rim
    expect(mountedRim.material.emissive.getHexString()).toBe('ffba42')
    await pointer('pointermove', 248)
    frame()
    expect(position('installed-chip').x).toBeCloseTo(0.13)
    expect(position('installed-chip').y).toBeCloseTo(0.125)
    const shift = new Vector3(0.1, 0.125, 0)
    expect(position('hanging-plug').distanceTo(plugStart.add(shift))).toBeLessThan(1e-9)
    expect(wireMidpoint().distanceTo(wireStart.add(shift))).toBeLessThan(1e-9)
    expect(position(parked.name).distanceTo(new Vector3(0, 0, -0.1))).toBeLessThan(1e-9)
    expect(scene.getObjectsByProperty('name', 'PART_ROOT')).toHaveLength(1)
    expect(scene.getObjectByName('PART_ROOT')!.visible).toBe(true)
    await pointer('pointerup', 330)
    frame()
    expect(onAction).not.toHaveBeenCalled()
    expect(position('installed-chip').x).toBeCloseTo(0.03)
    expect(position('installed-chip').y).toBeCloseTo(0)
    build.flags.free = false
    await pointer('pointerdown', 148)
    expect(drag.getState().active).toBeNull()
    expect(hint.current.hidden).toBe(false)
    expect(hint.current.textContent).toBe('先松开固定件。')
    await pointer('pointerup', 148)
    build.flags.slide = true
    await pointer('pointerdown', 148)
    expect(drag.getState().active).toBeNull()
    await pointer('pointerup', 214)
    expect(onAction).toHaveBeenCalledWith({ type: 'do', action: 'slide' })
    onAction.mockClear()
    await pointer('pointerdown', 200)
    await pointer('click', 200)
    expect(onAction).toHaveBeenCalledWith({ type: 'do', action: 'test.click' })
    onAction.mockClear()
    await pointer('pointerdown', 200)
    build.flags['power.ac'] = true
    await pointer('click', 200)
    expect(onAction).not.toHaveBeenCalled()
    await pointer('pointerdown', 200)
    expect(hint.current.textContent).toBe('先拔下电源线，再装拆机箱里的零件。')
    await pointer('click', 200)
    expect(onAction).not.toHaveBeenCalled()
  } finally {
    await act(() => root.unmount())
    models.clear()
    vi.unstubAllGlobals()
  }
})

it.each([
  ['motherboard', 'HANDLE_mb.socket.plate', '先打开压杆，再勾住载板下沿上翻。'],
  ['motherboard', 'HANDLE_mb.m2_1.heatsink', '把短散热片两端的螺丝都拧松，再向上提起。'],
  ['motherboard', 'HANDLE_mb.m2_1.latch', '沿手柄的切向拨开，让手柄指向远离插槽的一侧。'],
  ['motherboard', 'HANDLE_mb.socket.storeCover', '不要用手抠保护盖。首次装好 CPU 并扣紧压杆后，再取走已顶出的盖子。'],
  ['psu', 'HANDLE_psu.rocker.on', ''],
  ['cooler', 'HANDLE_cooler.springE', '先把塔体放在 CPU 上，让弹簧螺丝对准支架螺柱。'],
  ['cooler', 'tower-fins', ''],
  ['motherboard', 'HANDLE_mb.m2_1.heatsink', '', 's.boardIntoCase'],
  ['psuBracket', 'HANDLE_psuBracket.thumbB', 'pull', 's.psuBracketOff'],
  ['motherboard', 'HANDLE_mb.pcieLatch', 'drag', 's.boardSeat'],
  ['motherboard', 'HANDLE_mb.pcieLatch', 'tap', 's.boardSeat'],
])('%s preserves the interaction at %s with whole-body pickup enabled', async (id, hitName, reason, wholeBoardStep?: string) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const content = { ...am5Content, poses: [] }
  const part = content.parts.find(p => p.id === id)!
  const guideOn = !!wholeBoardStep || id === 'cooler'
  let build = stateForStep(content, wholeBoardStep ?? (guideOn ? 's.coolerTower' : 's.openLever'))
  if (reason === 'pull') build = applyAction(content, build, { type: 'do', action: 'psu.bracket.pull' }).state
  const repairRule = content.postRules!.find(rule => rule.id === 'post.noCooler')!
  const step = wholeBoardStep ? content.steps.find(s => s.id === wholeBoardStep) : currentGuideStep({ content, build, guideOn, repairRule })
  if (guideOn) expect(step?.id).toBe(wholeBoardStep ?? 's.coolerTower')
  expect(part.bodyGrip).toBe(true)
  const model = named(new Group(), 'PART_ROOT')
  const grip = named(new Mesh(new BoxGeometry(.02, .02, .02)), part.grips![0])
  grip.position.x = -.06
  model.add(grip, named(new Mesh(new BoxGeometry(.04, .02, .04)), hitName))
  models.set(part.model + '.glb', { scene: model })
  const canvas = document.createElement('canvas'), scene = new Scene(), root = createRoot(canvas)
  const size = { left: 0, top: 0, width: 400, height: 400 }
  Object.defineProperties(canvas, { clientWidth: { value: size.width }, clientHeight: { value: size.height } })
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
  canvas.setPointerCapture = vi.fn()
  const camera = Object.assign(new OrthographicCamera(-.2, .2, .2, -.2, .001, 2), { manual: true })
  camera.position.z = .6
  camera.updateMatrixWorld()
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { scene.updateMatrixWorld() } }
  const hint = { current: document.createElement('output') }, drag = createDragStore()
  const onAction = vi.fn((action: Action) => applyAction(content, build, action))
  const props = { content, build, drag, onAction, step, guideOn, guidance: { cues: stepGuidance(content, build, step).cues, arrows: [], highlight: [] },
    sockets: new Map(), outlets: new Map(), routes: new Map(), setRoutes: vi.fn(), poses: {} }
  const pointer = (type: string) => act(() => { canvas.dispatchEvent(new PointerEvent(type, {
    clientX: 200, clientY: 200, pointerId: 1, isPrimary: true, button: 0,
  })) })
  try {
    await root.configure({ gl, size, camera, scene, events, frameloop: 'never' })
    const r3f = await act(async () => root.render(<GestureController {...props} hint={hint}>
      <PartModel part={part} {...props} />
    </GestureController>))
    r3f.getState().advance(1 / 60, false)
    await pointer('pointerdown')
    if (reason === 'pull') {
      expect(hint.current.textContent).toBe('先把转接框推到机尾的安装位置')
      await act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 216, clientY: 212, pointerId: 1, buttons: 1 })) })
      expect(drag.getState().active?.part.id).toBe('psuBracket')
    } else if (wholeBoardStep === 's.boardSeat') {
      if (reason === 'drag') {
        await act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 4, clientY: 200, pointerId: 1, buttons: 1 })) })
        expect(onAction.mock.calls.map(([a]) => a)).toContainEqual({ type: 'do', action: 'case.board.push' })
      } else {
        await pointer('pointerup')
        await pointer('click')
        expect(onAction).toHaveBeenCalledWith({ type: 'do', action: 'pcieLatch.close' })
      }
    } else if (hitName === 'tower-fins' || wholeBoardStep) {
      expect(drag.getState().active?.part.id).toBe(id)
    } else {
      expect(drag.getState().active).toBeNull()
      if (hitName === 'HANDLE_psu.rocker.on' || hitName === 'HANDLE_mb.socket.storeCover') {
        await pointer('pointerup')
        await pointer('click')
        expect(onAction).toHaveBeenCalledWith({ type: 'do', action: id === 'psu' ? 'power.switchOn' : 'mb.socket.storeCover' })
        expect(onAction.mock.results[0].value).toMatchObject(reason ? { ok: false, reason } : { ok: true })
      } else {
        expect(hint.current.hidden).toBe(false)
        expect(hint.current.textContent).toBe(reason)
      }
    }
  } finally {
    await act(() => root.unmount())
    models.clear()
    vi.unstubAllGlobals()
  }
})

// Sample five separated rows of the visible model silhouette. Filter the pickup's
// 40 CSS px slip disk before choosing five evenly spaced interior points per row.
function interiorGrid(hull: ScreenPoint[], width: number, height: number, pickup: ScreenPoint) {
  const five = <T,>(values: T[]) => Array.from({ length: 5 }, (_, i) => values[Math.round(i * (values.length - 1) / 4)])
  const top = Math.max(0, Math.min(...hull.map(p => p[1]))), bottom = Math.min(height, Math.max(...hull.map(p => p[1])))
  const rows: ScreenPoint[][] = []
  for (let i = 1; i < 40; i++) {
    const y = top + (bottom - top) * i / 40
    const xs: number[] = []
    for (const [j, a] of hull.entries()) {
      const b = hull[(j + 1) % hull.length]
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]))
    }
    if (xs.length !== 2) continue
    const left = Math.max(0, Math.min(...xs)), right = Math.min(width, Math.max(...xs))
    if (right <= left) continue
    const row: ScreenPoint[] = []
    for (let j = 1; j < 40; j++) {
      const x = left + (right - left) * j / 40
      if (Math.hypot(x - pickup[0], y - pickup[1]) > 40) row.push([x, y])
    }
    if (row.length >= 5) rows.push(five(row))
  }
  expect(rows.length, JSON.stringify({ hull, width, height, pickup })).toBeGreaterThanOrEqual(5)
  return five(rows).flat()
}

it.each([[1103, 642], [390, 844]])('places large parts with the live assembly camera at %i × %i CSS px', async (width, height) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const content = am5Content
  await Promise.all([...new Set(content.parts.map(p => p.model))].map(async name => models.set(name + '.glb', await loadModel(name))))
  const canvas = document.createElement('canvas'), scene = new Scene(), root = createRoot(canvas)
  const rect = new DOMRect(0, 0, width, height)
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(rect)
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.setPointerCapture = vi.fn()
  const camera = Object.assign(new PerspectiveCamera(39, width / height, benchCamera.near, benchCamera.far), { manual: true })
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { scene.updateMatrixWorld(true) } }
  const drag = createDragStore(), sockets = new Map<string, Object3D>(), hint = { current: null }
  const outlets = new Map(content.parts.filter(p => p.tether).map(p => [p.id, new Group()]))
  const routes = new Map<string, Object3D>()
  const def = (id: string) => content.parts.find(p => p.id === id)!
  let build = createInitialState(content)
  const onAction = vi.fn((a: Action) => applyAction(content, build, a))
  const pos = (slot: string) => sockets.get(slot)!.getWorldPosition(new Vector3())
  const screen = (point: Vector3): [number, number] => {
    const ndc = point.clone().project(camera)
    return [(1 + ndc.x) * width / 2, (1 - ndc.y) * height / 2]
  }
  let time = 0, revision = 0
  let paint: () => void
  let guidedSlots: string[] = []
  async function setup(stepId: string, partId?: string, actions: Action[] = [], guideOn = true, guideStepId = stepId) {
    const step = content.steps.find(s => s.id === guideStepId)!
    build = stateForStep(content, stepId)
    for (const a of actions) {
      const result = applyAction(content, build, a)
      if (!result.ok) throw Error(result.reason)
      build = result.state
    }
    const draggedPart = partId ? def(partId) : undefined
    const { highlight } = stepGuidance(content, build, guideOn ? step : null, draggedPart)
    guidedSlots = highlight.filter(name => name.startsWith('SLOT_')).map(name => name.slice(5))
    const props = { content, build, step: guideOn ? step : null, guideOn, onAction, drag, sockets, outlets, routes, setRoutes: vi.fn(),
      guidance: { cues: [], highlight, arrows: [] }, poses: targetPoses(content, build) }
    // A preset jump in the app remounts the scene; each authored pose starts settled.
    revision++
    const bench = await act(async () => root.render(<GestureController key={revision} {...props} hint={hint}>
      {content.parts.filter(p => p.fixed && !p.benchAnchor).map(p => <PartModel key={p.id} part={p} {...props} />)}
      <DragController {...props} hint={hint} />
    </GestureController>))
    const input = { build, content, step, draggedPart }
    const f = frameFor(chooseFraming(input), width, height, { boardOrigin: pos(build.placements.motherboard.slot).toArray(),
      boardInCase: build.placements.motherboard.slot === 'case.tray', towerOut: !!build.placements.cooler,
      glassMounted: build.placements.glassPanel.slot === 'case.side', psuArea: psuWorkArea(input), rearFanMount: partId === 'rearFan' })
    const orbit = new Spherical().setFromVector3(new Vector3(...benchCamera.position).sub(new Vector3(...initialOrbitTarget(width, height))))
    camera.position.setFromSphericalCoords(f.distance, f.alignment?.polar ?? orbit.phi + (f.polarOffset ?? 0),
      f.alignment?.azimuth ?? orbit.theta + (f.azimuthOffset ?? 0)).add(new Vector3(...f.target))
    camera.lookAt(...f.target)
    camera.fov = f.fov
    camera.zoom = benchZoom(height)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    paint = () => bench.getState().advance(time += 1/60, false)
    paint()
    onAction.mockClear()
  }
  type Point = [number, number]
  const pointer = (type: string, [x,y]: Point) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 })
  function markerStrength(id: string) {
    const marker = sockets.get(id)!.children.find(child => child.name === 'slot-marker')!
    const mesh = marker.children[0] as Mesh<RingGeometry | PlaneGeometry, MeshBasicMaterial>
    if (mesh.geometry instanceof RingGeometry) {
      const { innerRadius, outerRadius } = mesh.geometry.parameters
      return outerRadius - innerRadius
    }
    return mesh.material.opacity
  }
  const markedSlots = () => [...sockets].filter(([, node]) => node.children.some(child => child.name === 'slot-marker')).map(([id]) => id)
  async function release(id: string, target: Point, slot: string | string[], rotation: Rotation = 0, reason?: string) {
    onAction.mockClear()
    const from = build.placements[id]
    const guideStrength = guidedSlots.map(markerStrength)
    await act(() => { drag.getState().begin(def(id), pointer('pointerdown', from ? screen(pos(from.slot)) : [0,height]), from) })
    if (rotation) await act(() => drag.getState().rotate())
    await act(() => { window.dispatchEvent(pointer('pointermove', target)); paint() })
    const preview = drag.getState().previewSlot
    expect(new Set(markedSlots())).toEqual(new Set(preview ? [...guidedSlots, preview] : guidedSlots))
    for (const [index, guided] of guidedSlots.entries()) {
      if (guided === preview) expect(markerStrength(guided)).toBeGreaterThan(guideStrength[index])
      else expect(markerStrength(guided)).toBe(guideStrength[index])
    }
    await act(() => { window.dispatchEvent(pointer('pointerup', target)) })
    const a = onAction.mock.lastCall?.[0]
    expect(a, JSON.stringify({ id, target, preview, guidedSlots })).toMatchObject({ type: 'place', part: id, rotation })
    if (a?.type !== 'place') throw Error('missing place')
    expect([slot].flat()).toContain(a.slot)
    expect(preview).toBe(reason ? null : a.slot)
    expect(onAction.mock.results.at(-1)!.value).toMatchObject(reason ? { ok: false, reason } : { ok: true })
    return a
  }
  async function releaseGrid(id: string, host: string, slot: string, rotations: Rotation[] = [0]) {
    const { root, source } = drag.getState().models.get(host)!
    const { min, max } = new Box3().setFromObject(source)
    const corners: Point[] = []
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      const world = root.localToWorld(new Vector3(x, y, z))
      if (camera.worldToLocal(world.clone()).z < 0) corners.push(screen(world))
    }
    const from = build.placements[id]
    const grid = interiorGrid(convexHull(corners), width, height, from ? screen(pos(from.slot)) : [0, height])
    for (const rotation of rotations) for (const point of grid) await release(id, point, slot, rotation)
  }
  try {
    await root.configure({ gl, scene, camera, size: { width, height, left: 0, top: 0 }, events, frameloop: 'never' })
    await setup('s.boardIntoCase', 'motherboard')
    const caseCenter = new Vector3(-.405, .107, -.245)
    await release('motherboard', screen(caseCenter), 'case.tray')
    await releaseGrid('motherboard', 'case', 'case.tray')
    const tray = screen(pos('case.tray'))
    // Head toward the opposite front corner in the open case.
    const corner = screen(new Vector3(-.19, .19, -.04)), dx = corner[0]-tray[0], dy = corner[1]-tray[1]
    await release('motherboard', [tray[0]+100*dx/Math.hypot(dx,dy), tray[1]+100*dy/Math.hypot(dx,dy)], 'case.tray')

    await setup('s.boardSeat', 'motherboard')
    const [trayX, trayY] = screen(pos('case.tray'))
    await release('motherboard', [trayX + 60, trayY], 'desk.board')

    await setup('s.psuBracketOff', 'psuBracket', [{ type: 'do', action: 'psu.bracket.pull' }])
    const middle = screen(caseCenter)
    for (const target of [[10, middle[1]], [middle[0], height-10], middle] as Point[]) {
      await release('psuBracket', target, 'bench.bracketDesk')
    }
    await setup('s.psuBracketOn', 'psuBracket')
    await release('psu', screen(pos('bench.psuDesk')), 'bench.psuDesk', 180)
    await releaseGrid('psuBracket', 'psu', 'psu.bracket')
    const psu = pos('bench.psuDesk')
    await release('psuBracket', screen(psu.clone().add(new Vector3(.05,.055,.045))), 'psu.bracket')
    await setup('s.psuInsert', 'psu')
    await releaseGrid('psu', 'case', 'case.psu')

    await setup('s.pciCovers', 'pciCover2')
    const park = (slot: string): Point => { const [x,y] = screen(pos(slot)); return [x-60,y] }
    const desks = ['bench.pciCoverDesk2', 'bench.pciCoverDesk3']
    const first = await release('pciCover2', park('case.pci2'), desks)
    await setup('s.pciCovers', 'pciCover3', [first])
    await release('pciCover3', park('case.pci3'), desks.filter(s => s !== first.slot))
    await setup('s.pciCovers', 'gpu', [], true, 's.gpuSeat')
    expect(guidedSlots).toContain('mb.pcie16_1')
    const boardCorner = () => screen(sockets.get('case.tray')!.localToWorld(new Vector3(.093, .004, -.104)))
    await release('gpu', boardCorner(), 'mb.pcie16_1', 0, '先拆下对应的两片 PCI 挡片')
    const clearRows = ['s.pciScrews', 's.pciCovers'].flatMap(id => content.steps.find(s => s.id === id)!.solution)
    await setup('s.boardIntoCase', 'gpu', clearRows)
    await release('gpu', screen(sockets.get('desk.board')!.localToWorld(new Vector3(-.09, .002, -.12))),
      'mb.pcie16_1', 0, '本演练在主板入箱落平后装显卡。')
    await setup('s.gpuSeat', 'gpu')
    await releaseGrid('gpu', 'motherboard', 'mb.pcie16_1')
    await setup('s.casePanelOff', 'glassPanel', ['case.glass.slide','case.glass.tilt'].map(action => ({ type: 'do', action })))
    await release('glassPanel', park('case.side'), 'bench.glassDesk')
    await setup('s.rearFan', 'rearFan')
    await act(() => { drag.getState().begin(def('rearFan'), pointer('pointerdown', [0,height])) })
    await act(() => { window.dispatchEvent(pointer('pointermove', [-100,-100])); paint() })
    expect(drag.getState().previewSlot).toBeNull()
    expect(markedSlots()).toContain('case.rearFan')
    await act(() => drag.getState().end())
    await releaseGrid('rearFan', 'case', 'case.rearFan', [0,180])

    await setup('s.boardIntoCase', 'motherboard')
    const coolerBody = scene.getObjectByName('HANDLE_coolerbody')!
    const coolerCenter = new Box3().setFromObject(coolerBody).getCenter(new Vector3())
    await act(() => { canvas.dispatchEvent(pointer('pointerdown', screen(coolerCenter))) })
    expect(drag.getState().active?.part.id).toBe('motherboard')
    await act(() => drag.getState().end())

    await setup('s.ram')
    const boardBlank = sockets.get('desk.board')!.localToWorld(new Vector3(.054, .002, -.047))
    const blank = screen(boardBlank)
    canvas.setPointerCapture = vi.fn()
    await act(() => { canvas.dispatchEvent(pointer('pointerdown', blank)) })
    expect(drag.getState().active).toBeNull()
    expect(canvas.setPointerCapture).not.toHaveBeenCalled()
    await act(() => { window.dispatchEvent(pointer('pointerup', blank)) })

    await setup('s.ram', undefined, [], false)
    await act(() => { canvas.dispatchEvent(pointer('pointerdown', blank)) })
    expect(drag.getState().active?.part.id).toBe('motherboard')
    await act(() => drag.getState().end())
    await setup('s.boardIntoCase', 'motherboard', [], false)
    await act(() => { canvas.dispatchEvent(pointer('pointerdown', screen(coolerCenter))) })
    expect(drag.getState().active).toBeNull()
    await act(() => { window.dispatchEvent(pointer('pointerup', screen(coolerCenter))) })

    await setup('s.boardSeat')
    const board = sockets.get('case.tray')!
    const origin = board.localToWorld(new Vector3())
    const press = screen(origin)
    await act(() => { canvas.dispatchEvent(pointer('pointerdown', press)) })
    for (const action of ['case.board.push', 'case.board.seat']) {
      const stage = content.gestures.find(s => s.action === action)!
      const end = screen(board.localToWorld(new Vector3(...stage.axis).multiplyScalar(stage.distance)))
      const start = screen(origin)
      press[0] += (end[0] - start[0]) * 1.35
      press[1] += (end[1] - start[1]) * 1.35
      await act(() => { window.dispatchEvent(pointer('pointermove', press)) })
    }
    await act(() => { window.dispatchEvent(pointer('pointerup', press)) })
    expect(onAction.mock.calls).toEqual([
      [{ type: 'do', action: 'case.board.push' }],
      [{ type: 'do', action: 'case.board.seat' }, 'success-only'],
    ])
  } finally {
    await act(() => root.unmount())
    models.clear()
    vi.unstubAllGlobals()
  }
}, 30000)

it('turns a screw by its shank mesh using the build and guidance committed since the last render', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const part = am5Content.parts.find(p => p.id === 'mbScrews')!
  const pivot = named(new Group(), 'PIVOT_mbScrew.F')
  const handle = named(new Mesh(new BoxGeometry(.01, .003, .01)), 'HANDLE_mbScrew.F')
  handle.position.x = .02
  const shank = named(new Mesh(new BoxGeometry(.004, .01, .004)), 'shank')
  pivot.add(handle, shank)
  pivot.rotation.x = Math.PI / 2
  const model = named(new Group(), 'PART_ROOT')
  model.add(pivot)
  models.set(part.model + '.glb', { scene: model })
  const step = am5Content.steps.find(s => s.solution[0]?.type === 'place' && s.solution[0].part === part.id)!
  const build = stateForStep(am5Content, step.id)
  let current = build
  const canvas = document.createElement('canvas'), scene = new Scene(), root = createRoot(canvas)
  const rect = new DOMRect(0, 0, 600, 600)
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(rect)
  canvas.setPointerCapture = vi.fn()
  const camera = Object.assign(new OrthographicCamera(-.1, .1, .1, -.1, .001, 2), { manual: true })
  camera.position.z = .6
  camera.updateMatrixWorld()
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() { scene.updateMatrixWorld() } }
  const drag = createDragStore()
  const onAction = (action: Action) => {
    const result = applyAction(am5Content, current, action)
    current = result.state
    return result
  }
  const getGuidance = () => stepGuidance(am5Content, current, currentGuideStep({ content: am5Content, build: current, guideOn: true, repairRule: null }))
  const props = { content: { ...am5Content, poses: [] }, build, getBuild: () => current, getGuidance,
    drag, step, onAction, recordPress: vi.fn(), sockets: new Map(), routes: new Map(), outlets: new Map(), setRoutes: vi.fn(),
    poses: {}, guidance: stepGuidance(am5Content, build, step) }
  const pointer = (type: string, x: number, y: number) => (type === 'pointerdown' ? canvas : window).dispatchEvent(
    new PointerEvent(type, { pointerId: 1, button: 0, isPrimary: true, clientX: x, clientY: y }))
  try {
    await root.configure({ gl, size: { width: 600, height: 600, top: 0, left: 0 }, camera, scene, events, frameloop: 'never' })
    const bench = await act(async () => root.render(<GestureController {...props} hint={{ current: null }}>
      <PartModel part={part} {...props} /><DragController {...props} hint={{ current: null }} />
    </GestureController>))
    bench.getState().advance(1 / 60, false)
    scene.updateMatrixWorld(true)
    expect(onAction({ type: 'place', part: part.id, slot: 'mb.screws', rotation: 0 }).ok).toBe(true)
    expect(props.getGuidance().arrows.some(a => a.stage.part === part.id)).toBe(true)
    await act(() => { pointer('pointerdown', 300, 300) })
    expect(props.recordPress.mock.calls[0].slice(0, 2)).toEqual([part.id, 'shank'])
    expect(drag.getState().active).toBeNull()
    await act(() => {
      for (const radius of [100, 150, 175]) pointer('pointermove', 300 + radius, 300)
      for (let i = 1; i <= 48; i++) pointer('pointermove', 300 + 175 * Math.cos(i * Math.PI / 12), 300 + 175 * Math.sin(i * Math.PI / 12))
      pointer('pointerup', 475, 300)
    })
    expect(current.flags['mbScrew.F.turn2']).toBe(true)
    expect(current.placements[part.id]).toEqual({ slot: 'mb.screws', rotation: 0 })
  } finally {
    await act(() => root.unmount())
    models.clear()
    vi.unstubAllGlobals()
  }
})
