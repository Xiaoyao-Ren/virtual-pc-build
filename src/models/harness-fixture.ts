import { Box3, DoubleSide, Mesh, Ray, Sphere, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import type { BuildState, Content, PartDef } from '../engine/types'
import { activeDepartureMm, activeRoute, plugCableSpec } from '../scene/cable'
import { CableShape } from '../scene/cable-shape'
import { hangCableEnd, loadBuild } from './build-fixture'

type Assembly = Awaited<ReturnType<typeof loadBuild>>

// Only collect a model's own draw meshes. With plugs and cards mounted in other
// parts' sockets, simply traversing a motherboard would also attribute its RAM to it.
export function solidMeshes({ scene, models }: Assembly) {
  const owners = new Map([...models].flatMap(([id, model]) =>
    model.meshes.map(mesh => [mesh, id] as const)))
  const surfaces: { owner: string; mesh: Mesh; box: Box3; tree: MeshBVH }[] = []
  scene.traverseVisible(object => {
    if (!(object instanceof Mesh) || !owners.has(object)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    if (materials.every(m => !m.visible || m.opacity <= .05)) return
    if (object.userData.name?.startsWith('HANDLE_gpu.grip')) return // invisible selection envelope
    surfaces.push({ owner: owners.get(object)!, mesh: object, box: new Box3().setFromObject(object, true),
      tree: new MeshBVH(object.geometry) })
  })
  return surfaces
}

export async function harnessPath(scene: Assembly, content: Content, state: BuildState, part: PartDef) {
  const { node } = scene, tether = part.tether!
  const outlet = node(tether.host, tether.node)
  const mounts = new Map(tether.route?.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, state, mounts)
  const slot = content.slots.find(s => s.id === state.placements[part.id]?.slot)
  const end = slot ? node(part.id, 'CABLE_plug.out') : (await hangCableEnd(part.id, state, node, content)).node('CABLE_plug.out')
  const offset = slot && (tether.approaches?.[slot.id] ?? slot.cableApproach)
  const guide = slot && offset ? { socket: node(slot.host, 'SLOT_' + slot.id), offset } : undefined
  const spec = plugCableSpec(tether.lengthMm, tether.diameterMm)
  const { path, support } = new CableShape().read([outlet, ...via, end], spec, guide, activeDepartureMm(tether, state), tether.terminalMm)
  const samples = path!.curves.flatMap(curve => curve.getSpacedPoints(Math.ceil(curve.getLength() / .0015)))
  if (support) samples.forEach(v => support.localToWorld(v))
  const startTangent = path!.curves[0].getTangent(0)
  if (support) startTangent.transformDirection(support.matrixWorld)
  return { samples, radius: spec.radiusM, length: path!.getLength(), startTangent }
}

// A wire can start deep inside a closed casting. A nearest-surface query alone
// would miss it. Require odd parity in both directions on two oblique axes so a
// nearby open panel, a coplanar face or a shared triangle edge is not a solid.
const axes = [new Vector3(.73, .41, .55).normalize(), new Vector3(-.28, .8, .53).normalize()]
function insideShell(tree: MeshBVH, p: Vector3) {
  for (const axis of axes) for (const sign of [1, -1]) {
    const ray = new Ray(p, axis.clone().multiplyScalar(sign))
    const distances = tree.raycast(ray, DoubleSide).map(hit => hit.distance).sort((a, b) => a - b)
    const crossings = distances.filter((distance, i) => distance > .00002 &&
      (!i || distance - distances[i - 1] > .00002))
    if (crossings.length % 2 === 0) return false
  }
  return true
}

export function firstObstruction(surfaces: ReturnType<typeof solidMeshes>, part: PartDef,
  lead: Awaited<ReturnType<typeof harnessPath>>) {
  const { samples, radius } = lead
  const sweep = new Box3().setFromPoints(samples).expandByScalar(radius)
  const sphere = new Sphere(new Vector3(), radius - .00002)
  const bound = new Box3()
  const joint = Math.max(.003, radius)
  for (const { owner, mesh, box, tree } of surfaces) {
    if (!box.intersectsBox(sweep)) continue
    bound.copy(box).expandByScalar(radius)
    const source = samples[0], end = samples[samples.length - 1]
    const middle = Math.floor(samples.length / 2)
    for (const [i, p] of samples.entries()) {
      if (!bound.containsPoint(p)) continue
      // The tube starts and ends in its strain relief. Only exempt the joint.
      if (owner === part.tether!.host && p.distanceTo(source) <= joint) continue
      if (owner === part.id && p.distanceTo(end) <= joint) continue
      mesh.worldToLocal(sphere.center.copy(p))
      const probeInterior = i === 0 || i === middle || i === samples.length - 1
      if (tree.intersectsSphere(sphere) || (probeInterior && insideShell(tree, sphere.center))) return owner + ' / ' + mesh.name
    }
  }
}
