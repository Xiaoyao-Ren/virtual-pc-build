import { readFile } from 'node:fs/promises'
import { Box3, Group, Matrix4, Mesh, PropertyBinding, Triangle, TubeGeometry, Vector3, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { am5Content } from '../content/am5'
import { modelPlacement, targetPoses } from '../engine/poses'
import type { BuildState, Content } from '../engine/types'
import { activeDepartureMm, activeRoute, cableSurface, plugCableSpec, registerCableSurface, outletReach, restOffset, setHangingPose } from '../scene/cable'
import { CableShape } from '../scene/cable-shape'
import { hoseCurve, hoseLength, hoseRadius, mountedHoseFrame } from '../scene/liquid-hose'
import { instantiate } from '../scene/part-instance'
import { bindPose } from '../scene/pose-node'

export async function loadModel(model: string) {
  const bytes = await readFile(`public/models/${model}.glb`)
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')
  scene.updateMatrixWorld(true)
  const node = (name: string) => scene.getObjectByName(PropertyBinding.sanitizeNodeName(name))!
  return { scene, node }
}

// Scene instances own their poses. Reuse the decoded, immutable source geometry
// when a catalogue audit places the same GLB in hundreds of distinct builds.
const sourceModels = new Map<string, ReturnType<typeof loadModel>>()
function sourceModel(name: string) {
  let source = sourceModels.get(name)
  if (!source) { source = loadModel(name); sourceModels.set(name, source) }
  return source
}

export async function loadBuild(state: BuildState, content = am5Content) {
  const installed = content.parts.filter(part => part.fixed || state.placements[part.id])
  const models = new Map(await Promise.all(installed.map(async part =>
    [part.id, instantiate((await sourceModel(part.model)).scene)] as const)))
  const scene = new Group()
  for (const part of installed) {
    const model = models.get(part.id)!
    registerCableSurface(model.nodes.get('PIVOT_case.storageStand') ?? model.root, part.kind, part.fixed)
  }
  for (const part of installed.filter(p => p.fixed)) {
    const root = models.get(part.id)!.root
    if (part.position) root.position.fromArray(part.position)
    const parent = part.benchAnchor ? models.get('bench')!.nodes.get(part.benchAnchor)! : scene
    parent.add(root)
  }
  for (const [part, placement] of Object.entries(state.placements)) {
    const slot = content.slots.find(s => s.id === placement.slot)!
    const socket = models.get(slot.host)!.nodes.get('SLOT_' + slot.id)!
    const root = models.get(part)!.root
    root.rotation.y = placement.rotation * Math.PI / 180
    socket.add(root)
  }
  const desk = models.get('bench')!.nodes.get('SLOT_desk.board')!
  desk.updateWorldMatrix(true, false)
  const home = { root: models.get('motherboard')!.nodes.get('PART_ROOT')!, homeWorld: desk.matrixWorld }
  for (const [key, pose] of Object.entries(targetPoses(content, state))) {
    const [part, node] = key.split(':')
    const model = models.get(part)
    if (model) bindPose(model.nodes.get(node)!, part === 'motherboard' ? home : undefined).setTarget(pose, true)
    if (part === 'bench') desk.updateWorldMatrix(true, false)
  }
  scene.updateMatrixWorld(true)
  return { scene, models, node: (part: string, id: string) => models.get(part)!.nodes.get(id)! }
}

export async function hangCableEnd(id: string, state: BuildState, node: Awaited<ReturnType<typeof loadBuild>>['node'], content = am5Content) {
  const part = content.parts.find(p => p.id === id)!, tether = part.tether!
  const outlet = node(tether.host, tether.node)
  const routes = new Map(tether.route?.filter(p => state.placements[p.part] || content.parts.some(part => part.id === p.part && part.fixed))
    .map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, state, routes), anchor = via.at(-1)
  const mount = new Group(), plug = instantiate((await sourceModel(part.model)).scene)
  const plugNode = (name: string) => plug.nodes.get(name)!
  const poses = targetPoses(content, state)
  for (const { node: pivot } of content.poses.filter(pose => pose.part === id)) {
    bindPose(plugNode(pivot)).setTarget(poses[id + ':' + pivot], true)
  }
  outlet.add(mount)
  mount.add(plug.root)
  const { frame, floorY } = cableSurface(outlet)
  const floor = floorY + (tether.tipBelowOriginMm ?? 0) / 1000
  setHangingPose(mount, outlet, outletReach(outlet, via, tether.lengthMm / 1000, activeDepartureMm(tether, state) / 1000),
    restOffset(tether, anchor?.userData.name ?? 'outlet', state.placements[tether.host]?.rotation ?? 0), frame, floor, anchor)
  mount.updateWorldMatrix(true, true)
  return { node: plugNode }
}

// The exported tray and header share meshes with other steelwork and connectors.
// Use the actual GLB triangles, so the openings and the keyed header remain hollow.
export function firstContact(mesh: Mesh, worldSamples: Vector3[], radius: number) {
  const samples = worldSamples.map(p => mesh.worldToLocal(p.clone()))
  const envelope = new Box3().setFromPoints(samples)
  const geometry = mesh.geometry, vertices = geometry.getAttribute('position'), index = geometry.index
  const triangle = new Triangle(), box = new Box3(), nearest = new Vector3()
  for (let i = 0; i < (index?.count ?? vertices.count); i += 3) {
    triangle.a.fromBufferAttribute(vertices, index?.getX(i) ?? i)
    triangle.b.fromBufferAttribute(vertices, index?.getX(i + 1) ?? i + 1)
    triangle.c.fromBufferAttribute(vertices, index?.getX(i + 2) ?? i + 2)
    box.setFromPoints([triangle.a, triangle.b, triangle.c]).expandByScalar(radius)
    if (!box.intersectsBox(envelope)) continue
    const contact = samples.findIndex(p => box.containsPoint(p) && triangle.closestPointToPoint(p, nearest).distanceTo(p) < radius)
    if (contact !== -1) return contact
  }
  return -1
}

// Assemble the geometry that exists outside the imported parts. A hanging head is
// parented to its actual outlet; both ends of a connected lead can be on different hosts.
export async function initialDeskLeads(content: Content, state: BuildState, node: Awaited<ReturnType<typeof loadBuild>>['node']) {
  const present = new Set(content.parts.filter(p => p.fixed || state.placements[p.id]).map(p => p.id))
  const leads: { host: string; meshes: Mesh[] }[] = []
  for (const part of content.parts) {
    const tether = part.tether
    if (!tether || !present.has(tether.host)) continue
    const outlet = node(tether.host, tether.node)
    const routes = new Map((tether.route ?? []).filter(p => present.has(p.part)).map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
    const via = activeRoute(tether, state, routes)
    const placed = modelPlacement(content, state, part.id), meshes: Mesh[] = []
    let tail: Object3D
    if (placed) tail = node(part.id, 'CABLE_plug.out') ?? node(part.id, 'PART_ROOT')
    else {
      const head = await hangCableEnd(part.id, state, node, content)
      const root = head.node('PART_ROOT')
      root.traverseVisible(m => { if (m instanceof Mesh) meshes.push(m) })
      tail = head.node('CABLE_plug.out') ?? root
    }
    const slot = placed && content.slots.find(s => s.id === placed.slot)
    const approach = slot && (tether.approaches?.[slot.id] ?? slot.cableApproach)
    const socket = slot ? node(slot.host, 'SLOT_' + slot.id) : tail
    const spec = plugCableSpec(tether.lengthMm, tether.diameterMm)
    const { path, support } = new CableShape().read([outlet, ...via, tail], spec, approach ? { socket, offset: approach } : undefined,
      activeDepartureMm(tether, state), tether.terminalMm)
    const tube = new Mesh(new TubeGeometry(path!, 32 * path!.curves.length, spec.radiusM, 6))
    tube.name = part.id + ' lead'
    if (support) tube.matrixWorld.copy(support.matrixWorld)
    leads.push({ host: tether.host, meshes: [...meshes, tube] })
  }
  if (present.has('aioRadiator')) {
    for (const i of [0, 1]) {
      const pump = node('cooler', 'ROUTE_pump.hose' + i), radiator = node('aioRadiator', 'ROUTE_radiator.hose' + i)
      const direction = (fitting: Object3D) => new Vector3(0, 1, 0).transformDirection(fitting.matrixWorld)
      const start = pump.getWorldPosition(new Vector3()), end = radiator.getWorldPosition(new Vector3())
      const out = direction(pump), back = direction(radiator)
      const frame = new Matrix4(), inverse = new Matrix4()
      if (mountedHoseFrame(pump, radiator, frame, inverse)) {
        start.applyMatrix4(inverse)
        end.applyMatrix4(inverse)
        out.transformDirection(inverse)
        back.transformDirection(inverse)
      }
      const path = hoseCurve(start, end, out, back, i, hoseLength(radiator))
      const hose = new Mesh(new TubeGeometry(path, 48, hoseRadius, 10))
      hose.matrixWorld.copy(frame)
      hose.name = 'Sealed hose ' + (i + 1)
      leads.push({ host: 'hoses', meshes: [hose] })
    }
  }
  return leads
}
