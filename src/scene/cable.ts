import { CubicBezierCurve3, LineCurve3, Matrix4, Quaternion, Vector3, type Curve, type Object3D } from 'three'
import { evalCond } from '../engine/cond'
import type { BuildState, PartDef, Rotation, Vec3 } from '../engine/types'

export interface CableGuide { socket: Object3D; offset: Vec3 }
export interface CableSpec { lengthM: number; radiusM: number; liftM?: number; floorY?: number; guideSlack?: number }

export function plugCableSpec(lengthMm: number, diameterMm = 2): CableSpec {
  return { lengthM: lengthMm / 1000, radiusM: diameterMm / 2000, liftM: 0.004 }
}

// Surface heights in the supporting model's glTF axes (case_dimensions.TRAY_TOP = 26 mm).
export const BOARD_SURFACE_Y_M = 0.0016
export const CASE_TRAY_Y_M = 0.026
export const DESK_SURFACE_Y_M = 0

// The outlet stays under its physical host even when the plug is portalled to another part.
// Only the motherboard and fixed roots supply gravity. A flipped PSU inherits its fixed root.
interface CableSurface { frame?: Object3D; floorY: number }
const surfaces = new WeakMap<Object3D, CableSurface>()
const desk: CableSurface = { floorY: DESK_SURFACE_Y_M }
export function registerCableSurface(frame: Object3D, kind: string, fixed?: boolean) {
  if (kind === 'motherboard' || (fixed && kind === 'board')) surfaces.set(frame, { frame, floorY: BOARD_SURFACE_Y_M })
  // The two bench accessories share the desk support, including the raised wall-outlet datum.
  else if (fixed && kind !== 'outlet' && kind !== 'monitor') surfaces.set(frame, { frame, floorY: kind === 'case' ? CASE_TRAY_Y_M : DESK_SURFACE_Y_M })
  else surfaces.delete(frame)
}

export function cableSurface(outlet: Object3D): CableSurface {
  let floor: number | undefined
  for (let node: Object3D | null = outlet; node; node = node.parent) {
    if (typeof node.userData.cableFloorMm === 'number') floor ??= node.userData.cableFloorMm
    const surface = surfaces.get(node)
    if (surface) {
      return typeof floor === 'number' ? { frame: surface.frame, floorY: floor / 1000 } : surface
    }
  }
  return desk
}

type Tether = NonNullable<PartDef['tether']>

export function activeDepartureMm(tether: Tether | undefined, build: BuildState) {
  const override = tether?.departureOverride
  return override && evalCond(override.when, build) ? override.mm : tether?.departureMm ?? 0
}

export function activeRoute(tether: Tether | undefined, build: BuildState, routes: Map<string, Object3D>): Object3D[] {
  return (tether?.route ?? []).flatMap(point => {
    const node = routes.get(point.part + ':' + point.node)
    return node && evalCond(point.when, build) ? [node] : []
  })
}

export function restOffset(tether: Tether, anchor: string, rotation: Rotation) {
  const offset = tether.restOffsets?.[anchor]
  return (Array.isArray(offset) ? offset : offset?.[rotation]) ?? (anchor === 'outlet' ? undefined : tether.routeRest)
}

export function clampToLength(start: Vec3, target: Vec3, lengthM: number, clamped?: Vec3): Vec3 {
  const dx = target[0] - start[0], dy = target[1] - start[1], dz = target[2] - start[2]
  const distance = Math.hypot(dx, dy, dz)
  // Preserve the exact point inside reach. The optional buffer holds an out-of-reach correction.
  if (distance <= lengthM || distance === 0) return target
  const scale = lengthM / distance
  const result: Vec3 = clamped ?? [0, 0, 0]
  result[0] = start[0] + dx * scale
  result[1] = start[1] + dy * scale
  result[2] = start[2] + dz * scale
  return result
}

const up = new Vector3(0, 1, 0)
// The plug's +Y points toward its wire and +Z toward its latch. At a tray opening
// the plug lies on its broad side, with the latch up and the wire facing the opening.
const flatOnTray = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
const noOffset: Vec3 = [0, 0, 0]

// The mount is parented to the outlet. A routed plug rests at a local offset from its last hole.
export function setHangingPose(mount: Object3D, outlet: Object3D, lengthM: number, offset: Vec3 = noOffset,
  frame?: Object3D, floorY = BOARD_SURFACE_Y_M, anchor?: Object3D) {
  const support = anchor ?? outlet
  support.updateWorldMatrix(true, false)
  const supportToFrame = support.matrixWorld.clone()
  if (frame) {
    frame.updateWorldMatrix(true, false)
    supportToFrame.premultiply(new Matrix4().copy(frame.matrixWorld).invert())
  }
  const start = new Vector3().setFromMatrixPosition(supportToFrame)
  const rest = new Vector3(...offset).applyMatrix4(supportToFrame)
  if (!anchor) rest.y = Math.min(start.y, Math.max(floorY, start.y - lengthM))
  rest.fromArray(clampToLength(start.toArray(), rest.toArray(), lengthM))
  const width = new Vector3(1, 0, 0).transformDirection(supportToFrame)
  const yaw = new Quaternion().setFromAxisAngle(up, Math.atan2(-width.z, width.x))
  if (anchor) yaw.multiply(flatOnTray)
  if (frame) {
    frame.localToWorld(rest)
    yaw.premultiply(frame.getWorldQuaternion(new Quaternion()))
  }
  mount.position.copy(outlet.worldToLocal(rest))
  mount.quaternion.copy(outlet.getWorldQuaternion(new Quaternion()).invert()).multiply(yaw)
}

export function cableCurve(start: Vec3, end: Vec3, spec: CableSpec, approach?: Vec3, departure?: Vec3) {
  const a = new Vector3(...start), b = new Vector3(...end)
  const span = a.distanceTo(b)
  const slack = Math.max(0, spec.lengthM - span)
  const straight1 = a.clone().lerp(b, 1 / 3), straight2 = a.clone().lerp(b, 2 / 3)
  const floor = Math.min(a.y, b.y, (spec.floorY ?? BOARD_SURFACE_Y_M) + spec.radiusM)
  const c1 = a.clone(), c2 = b.clone()
  if (approach) {
    c2.add(new Vector3(...approach))
    // Follow the clear approach lane before turning across to the connector.
    const lane = new Vector3(approach[0], 0, approach[2]).normalize()
    c1.addScaledVector(lane, Math.max(0, c2.clone().sub(a).dot(lane)))
    c1.y = Math.max(floor, (a.y + floor) / 2)
  } else {
    // Free wire drops from the strain relief and bends back to the plug's wire entry.
    c1.y -= Math.min(slack / 2, Math.max(0, a.y - floor) / 2)
    c2.y += Math.min(slack / 4, Math.max(spec.liftM ?? 0, (a.y - b.y) / 3))
  }
  if (departure) c1.copy(a).add(new Vector3(...departure))
  c2.y = Math.max(floor, c2.y)

  // A Bézier is no longer than its control polygon. Blend toward the straight
  // handles so even a nearly taut cable fits its budget at every sample density.
  const polygon = a.distanceTo(c1) + c1.distanceTo(c2) + c2.distanceTo(b)
  const blend = polygon > spec.lengthM && polygon > span ? slack / (polygon - span) : 1
  return new CubicBezierCurve3(a, straight1.lerp(c1, blend), straight2.lerp(c2, blend), b)
}

export function cablePoints(start: Vec3, end: Vec3, spec: CableSpec, segments: number, approach?: Vec3): Vec3[] {
  return cableCurve(start, end, spec, approach).getPoints(segments).map(point => point.toArray())
}

function fixedBudget(a: Vec3, b: Vec3, guideSlack = .05) {
  return (1 + guideSlack) * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
}

function remainingAfter(fixed: Vec3[], lengthM: number, guideSlack?: number) {
  for (let i = 1; i < fixed.length; i++) lengthM -= fixedBudget(fixed[i - 1], fixed[i], guideSlack)
  return Math.max(0, lengthM)
}

export function freeLength(points: Vec3[], lengthM: number, guideSlack?: number): number {
  return remainingAfter(points.slice(0, -1), lengthM, guideSlack)
}

export function routedCurves(points: Vec3[], spec: CableSpec, approach?: Vec3, departure?: Vec3, terminal?: Vec3): Curve<Vector3>[] {
  // A bulky harness cannot turn inside the plug housing. Leave its boot axially
  // before following the socket-specific bend. Include the straight in its length.
  if (terminal) {
    const end = new Vector3(...points.at(-1)!)
    const exit = end.clone().add(new Vector3(...terminal))
    const route = [...points.slice(0, -1), exit.toArray()]
    const flexible = { ...spec, lengthM: spec.lengthM - exit.distanceTo(end) }
    return [...routedCurves(route, flexible, approach, departure), new LineCurve3(exit, end)]
  }
  // Reserve the fixed boot's outward bend before allocating the free span.
  const bootAllowance = departure && points.length > 2 ? 2 * Math.hypot(...departure) : 0
  return points.slice(1).map((end, i) => {
    const last = i === points.length - 2
    const lengthM = last ? freeLength(points, spec.lengthM - bootAllowance, spec.guideSlack) : fixedBudget(points[i], end, spec.guideSlack) + (i === 0 ? bootAllowance : 0)
    return cableCurve(points[i], end, { ...spec, lengthM }, last ? approach : undefined, i === 0 ? departure : undefined)
  })
}

// In the interactive scene an identity group is portalled below the authored outlet
// so a hanging plug remains attached when its host moves between two sockets.
export function outletGuideSlack(outlet: Object3D): number | undefined {
  return outlet.userData.guideSlack ?? outlet.parent?.userData.guideSlack
}

export function outletReach(outlet: Object3D, via: Object3D[], lengthM: number, departureM = 0) {
  if (!via.length) return lengthM
  const fixed = [outlet, ...via].map(node => node.getWorldPosition(new Vector3()).toArray())
  return remainingAfter(fixed, lengthM - 2 * departureM, outletGuideSlack(outlet))
}
