import { Box3, Matrix4, Mesh, Ray, Vector3, Vector4, type Camera, type Object3D } from 'three'
import { convexHull, resolveDrop, type DropCandidate, type DropInput, type ScreenPoint } from './drop'
import type { DragSession } from './drag'
import type { BuildState, SlotDef, SlotId } from '../engine/types'

export type Vec3 = [number, number, number]
export interface SlotPose {
  id: SlotId
  kind: string
  pos: Vec3
}

export const SNAP_RADIUS = 0.03

export function dropRadius(kinds: string[]) {
  // In the PANEL close-up, leave bare board outside one pin pitch available for unplugging.
  return kinds.includes('panel2') ? .00254 : SNAP_RADIUS
}

export function findSnap(target: Vec3 | ((slot: SlotPose) => Vec3 | null), slots: SlotPose[], kinds: string[], radius: number): SlotPose | null {
  let nearest: SlotPose | null = null
  let nearestDistance = Infinity
  for (const slot of slots) {
    if (!kinds.includes(slot.kind)) continue
    const p = typeof target === 'function' ? target(slot) : target
    if (!p) continue
    const [x, y, z] = slot.pos
    const distance = Math.hypot(x - p[0], y - p[1], z - p[2])
    if (distance <= radius && distance < nearestDistance) {
      nearest = slot
      nearestDistance = distance
    }
  }
  return nearest
}

// SLOT nodes are authored on the connector rim. Intersect that aperture directly,
// so the hole itself is pickable without adding a visible marker or a draw call.
export function insideMatingFace(local: Vector3, [width, height]: [number, number]) {
  return Math.abs(local.x) <= width / 2 && Math.abs(local.z) <= height / 2
}

export function installMatingFace(node: Object3D, size: [number, number]) {
  const original = node.raycast
  const inverse = new Matrix4(), ray = new Ray(), point = new Vector3()
  node.raycast = (caster, hits) => {
    ray.copy(caster.ray).applyMatrix4(inverse.copy(node.matrixWorld).invert())
    if (ray.direction.y >= -1e-8 || ray.origin.y < 0) return
    ray.at(-ray.origin.y / ray.direction.y, point)
    if (!insideMatingFace(point, size)) return
    point.applyMatrix4(node.matrixWorld)
    const distance = caster.ray.origin.distanceTo(point)
    if (distance >= caster.near && distance <= caster.far) hits.push({ distance, point: point.clone(), object: node })
  }
  return () => { node.raycast = original }
}

type ModelBounds = { center: Vector3; corners: Vector3[] }
const boundsCache = new WeakMap<Object3D, ModelBounds>()

// Measure only the authored GLB. Mounted parts, procedural cables and overlays belong
// to the instance, so they cannot enlarge this box.
export function modelBounds(source: Object3D): ModelBounds {
  const cached = boundsCache.get(source)
  if (cached) return cached
  source.updateWorldMatrix(true, true)
  const inverse = new Matrix4().copy(source.matrixWorld).invert(), matrix = new Matrix4()
  const box = new Box3(), meshBox = new Box3()
  source.traverse(node => {
    if (!(node instanceof Mesh)) return
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox()
    box.union(meshBox.copy(node.geometry.boundingBox!).applyMatrix4(matrix.multiplyMatrices(inverse, node.matrixWorld)))
  })
  const corners: Vector3[] = []
  if (!box.isEmpty()) {
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) corners.push(new Vector3(x, y, z))
    }
  }
  const bounds = { center: box.getCenter(new Vector3()), corners }
  boundsCache.set(source, bounds)
  return bounds
}

export interface DropModel {
  root: Object3D
  source: Object3D
  objects: ReadonlySet<Object3D>
}

export function projectScreen(point: Vector3, camera: Camera, rect: DOMRect): ScreenPoint | null {
  const clip = new Vector4(point.x, point.y, point.z, 1).applyMatrix4(camera.matrixWorldInverse)
  if (clip.z >= 0) return null
  clip.applyMatrix4(camera.projectionMatrix)
  if (clip.w <= 0) return null
  return [rect.left + (1 + clip.x / clip.w) * rect.width / 2, rect.top + (1 - clip.y / clip.w) * rect.height / 2]
}

export function projectHull(model: DropModel, camera: Camera, rect: DOMRect) {
  model.root.updateWorldMatrix(true, false)
  const corners = modelBounds(model.source).corners.map(corner =>
    projectScreen(corner.clone().applyMatrix4(model.root.matrixWorld), camera, rect))
  return convexHull(corners.filter(point => point !== null))
}

interface DropProjection {
  camera: Camera
  rect: DOMRect
  coveredByUi?: boolean
  models: Map<string, DropModel>
  sockets: Map<string, Object3D>
  slots: SlotDef[]
  session: DragSession
  pointer: ScreenPoint
  base?: Vector3 | null
  center: Vector3 | null
  travelPx: number
  minTravelPx: number
  build: BuildState
  legal(slot: SlotId): boolean
  reachable(seat: Vector3, node: Object3D): boolean
  overBareDesk?(): boolean
  originFor(anchor: Vector3, node: Object3D): Vector3 | null
}

export function projectedDrop({ camera, rect, coveredByUi, models, sockets, slots, session, pointer, base, center, travelPx,
  minTravelPx, build, legal, reachable, originFor, overBareDesk }: DropProjection) {
  const screen = (p: Vector3) => projectScreen(p, camera, rect)
  const onCanvas = !coveredByUi && pointer[0] >= rect.left && pointer[0] < rect.right && pointer[1] >= rect.top && pointer[1] < rect.bottom
  const hulls = new Map<string, ScreenPoint[]>()
  function zoneHulls(slot: SlotDef) {
    if (!onCanvas || !slot.dropZone || slot.dropZone === 'desk') return []
    const zones: ScreenPoint[][] = []
    for (const host of slot.dropZone.parts) {
      if (slot.id === 'mb.screws' && host === 'case' && build.placements.motherboard?.slot !== 'case.tray') continue
      const model = models.get(host)
      if (model) {
        if (!hulls.has(host)) hulls.set(host, projectHull(model, camera, rect))
        zones.push(hulls.get(host)!)
      }
    }
    return zones
  }
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
  const candidates: DropCandidate[] = []
  let from: DropInput['from']
  for (const slot of slots) {
    const node = sockets.get(slot.id)
    if (!node || !session.part.slotKinds.includes(slot.kind)) continue
    const seat = node.getWorldPosition(new Vector3())
    if (!reachable(seat, node)) continue
    const anchors = [seat, ...(slot.snapOffsets ?? []).map(offset => node.localToWorld(new Vector3(...offset)))]
    const seatPoint = screen(seat)
    const points: ScreenPoint[] = [], origins: (ScreenPoint | null)[] = []
    for (const anchor of anchors) {
      const point = anchor === seat ? seatPoint : screen(anchor)
      if (!point) continue
      points.push(point)
      if (onCanvas && session.grabOffset) {
        const origin = originFor(anchor, node)
        origins.push(origin && screen(origin))
      } else origins.push(onCanvas ? pointer : null)
      if (onCanvas && slot.kind === 'cooler' && slot.dropZone !== 'desk') {
        points.push(point)
        origins.push(pointer)
        if (base) {
          points.push(point)
          origins.push(screen(base))
        }
      }
    }
    const edge = screen(seat.clone().addScaledVector(right, SNAP_RADIUS))
    const projectedRadius = seatPoint && edge ? Math.hypot(edge[0] - seatPoint[0], edge[1] - seatPoint[1]) : 0
    const radiusPx = slot.kind === 'cooler' ? 110 : Math.max(44, projectedRadius)
    candidates.push({ slot, points, origins, hulls: zoneHulls(slot), radiusPx, legal: legal(slot.id) })
    if (slot.id === session.from?.slot) from = { slot, point: seatPoint }
  }
  if (session.part.kind === 'cooler' && onCanvas && travelPx >= minTravelPx && overBareDesk?.()) {
    const mount = candidates.find(c => c.slot.dropZone !== 'desk' && c.points.some(([x, y], i) => {
      const p = c.origins?.[i]
      return p && Math.hypot(p[0] - x, p[1] - y) <= c.radiusPx!
    }))
    if (mount) return mount.slot.id
    const park = candidates.find(c => c.slot.dropZone === 'desk' && c.legal)
    if (park) return park.slot.id
  }
  return resolveDrop({ pointer, center: (center && screen(center)) ?? pointer, onCanvas, candidates, from, travelPx, minTravelPx, radiusPx: 44 })
}
