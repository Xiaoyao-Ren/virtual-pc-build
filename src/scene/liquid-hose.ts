import { CatmullRomCurve3, Quaternion, Vector3, type Matrix4, type Object3D } from 'three'
import type { DropModel } from './snap'

export const hoseRadius = 0.0056
export const sealedHoseLength = 0.45
export function hoseLength(radiatorFitting: Object3D): number {
  return typeof radiatorFitting.userData.hoseLengthMm === 'number'
    ? radiatorFitting.userData.hoseLengthMm / 1000
    : sealedHoseLength
}
// Both fitted ends turn with the chassis for SATA service. Sweep the hose in its
// original bench pose, then carry that surface through the same chassis rotation.
export function mountedHoseFrame(pump: Object3D, radiator: Object3D, frame: Matrix4, inverse: Matrix4) {
  let carrier: Object3D | null = radiator.parent
  while (carrier && carrier.userData.name !== 'PIVOT_case.storageStand') carrier = carrier.parent
  let owner: Object3D | null = pump
  while (owner && owner !== carrier) owner = owner.parent
  frame.identity()
  if (!owner || !carrier?.parent) return false
  frame.multiplyMatrices(carrier.matrixWorld, inverse.copy(carrier.parent.matrixWorld).invert())
  inverse.copy(frame).invert()
  return true
}

export interface HoseEnd {
  length: number
  radiatorTravel?: { desk: Vector3; roof: Vector3; flat: Quaternion; mounted: Quaternion }
  fixed: Object3D
  offset: Vector3
}
const fittings = [
  ['cooler', 'ROUTE_pump.hose'],
  ['aioRadiator', 'ROUTE_radiator.hose'],
] as const
export function hoseEnds(part: string, models: Map<string, DropModel>): HoseEnd[] | undefined {
  const index = fittings.findIndex(([id]) => id === part)
  if (index < 0) return
  const [id, stem] = fittings[index],
    [otherId, otherStem] = fittings[1 - index]
  const moving = models.get(id),
    fixed = models.get(otherId)
  if (!moving || !fixed) return
  const node = (model: DropModel, name: string) => [...model.objects].find((o) => o.userData.name === name || o.name === name)
  const stand = models.get('aioBench'),
    chassis = models.get('case')
  const desk = stand && node(stand, 'SLOT_case.radiatorDesk'),
    roof = chassis && node(chassis, 'SLOT_case.radiator')
  let mount: Object3D | null = fixed.root
  while (mount && mount.userData.name !== 'SLOT_mb.cooler.tower') mount = mount.parent
  const radiatorTravel =
    part === 'aioRadiator' && mount && desk && roof
      ? {
          desk: desk.getWorldPosition(new Vector3()),
          roof: roof.getWorldPosition(new Vector3()),
          flat: desk.getWorldQuaternion(new Quaternion()),
          mounted: roof.getWorldQuaternion(new Quaternion()),
        }
      : undefined
  return [0, 1].flatMap((i) => {
    const end = node(moving, stem + i),
      anchor = node(fixed, otherStem + i)
    return end && anchor
      ? [
          {
            fixed: anchor,
            radiatorTravel,
            length: hoseLength(part === 'aioRadiator' ? end : anchor),
            offset: moving.root.worldToLocal(end.getWorldPosition(new Vector3())),
          },
        ]
      : []
  })
}
const centre = new Vector3(),
  offset = new Vector3()
export function limitHoseTravel(ends: HoseEnd[], target: Vector3, rotation: Quaternion, point: Vector3) {
  const travel = ends[0]?.radiatorTravel
  if (travel) {
    const { desk, roof, flat, mounted } = travel
    const dx = roof.x - desk.x,
      dz = roof.z - desk.z
    const t = Math.max(0, Math.min(1, ((target.x - desk.x) * dx + (target.z - desk.z) * dz) / (dx * dx + dz * dz)))
    // Lift on the outside, cross the steel rim above the open main side, turn
    // the stack, then lower it inside and bring its washer axes up to the rails.
    const large = ends[0].length === sealedHoseLength
    const high = roof.y + 0.181
    const midX = roof.x - 0.055,
      insideZ = roof.z + 0.031
    const points = [
      desk,
      new Vector3(desk.x, high, desk.z),
      new Vector3(midX, high, insideZ),
      new Vector3(midX, roof.y + (large ? 0.14 : 0.018), insideZ),
      new Vector3(large ? roof.x : roof.x - 0.042, roof.y + (large ? 0.091 : 0.018), insideZ),
      new Vector3(roof.x, roof.y + (large ? 0.028 : 0.006), large ? insideZ : roof.z + 0.02),
      roof,
    ]
    const segment = Math.min(5, Math.floor(t * 6)),
      phase = t * 6 - segment
    // Lower the nose under the front return while the rear stays above the EPS leads.
    const tiltDegrees = large ? [0, 0, 0, -20, -20, 0, 0] : [0, 0, 0, -4, -4, -4, 0]
    const tilt = ((tiltDegrees[segment] * (1 - phase) + tiltDegrees[segment + 1] * phase) * Math.PI) / 180
    rotation
      .copy(flat)
      .slerp(mounted, Math.min(1, t * 6))
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), tilt))
    return point.copy(points[segment]).lerp(points[segment + 1], phase)
  }
  point.copy(target)
  // Both balls are convex. Alternating the two projections converges immediately
  // for the closely spaced ferrules and also handles a rotated radiator at pickup.
  for (let pass = 0; pass < 4; pass++) {
    for (const end of ends) {
      end.fixed.getWorldPosition(centre).sub(offset.copy(end.offset).applyQuaternion(rotation))
      point
        .sub(centre)
        .clampLength(0, end.length - 0.012)
        .add(centre)
    }
  }
  return point
}

// Keep the fittings' exit tangents and the two independent 400/450 mm runs when
// either assembly moves. Add surplus length in a broad bow into the open side.
export function hoseCurve(start: Vector3, end: Vector3, out: Vector3, back: Vector3, index: number, length = sealedHoseLength) {
  const span = start.distanceTo(end)
  const stub = Math.min(0.026, span * 0.12)
  const a = start.clone().addScaledVector(out, stub),
    b = end.clone().addScaledVector(back, Math.min(0.032, span * 0.25))
  a.y = Math.max(a.y, 0.007)
  b.y = Math.max(b.y, 0.007)
  const mid = a.clone().lerp(b, 0.5)
  const parked = out.y < -0.5
  const overRim = parked && back.z > 0.65
  const lane = index ? 0.025 : -0.025
  const lateral = parked
    ? new Vector3(-0.58, 0.3, -0.75).normalize()
    : new Vector3(0.56, 0.6, index === 0 ? 0.55 : 0.48).normalize()
  const bend = (amount: number) => {
    if (overRim) {
      const bridge = new Vector3(end.x - 0.055 - lane, 0.262 + amount, end.z - 0.062)
      const near = a.clone().lerp(bridge, 0.5)
      near.z -= 0.002 + lane * 0.3
      const far = new Vector3(end.x - 0.045 - lane * 0.4, 0.25 + amount * 0.7, end.z + 0.042 + lane * 0.8)
      const tuck = new Vector3(end.x - 0.032 - lane * 0.2, end.y + 0.038, end.z + 0.052 + lane * 0.8)
      return new CatmullRomCurve3([start, a, near, bridge, far, tuck, b, end], false, 'centripetal')
    }
    const crest = mid.clone().addScaledVector(lateral, amount)
    if (parked) {
      crest.x += lane
      crest.z -= lane
    }
    // Both loose components can rest close together. Give the excess tubing
    // room along the bench instead of folding it into two coincident segments.
    const side = new Vector3().subVectors(b, a).cross(lateral).normalize()
    if (side.y < 0) side.negate()
    const spread = Math.max(0, 0.13 - span * 0.3)
    const near = a
      .clone()
      .lerp(crest, 0.62)
      .addScaledVector(side, spread * 0.6)
    const far = b
      .clone()
      .lerp(crest, 0.62)
      .addScaledVector(side, -spread * 0.6)
    if (parked) {
      near.x += lane * (length < sealedHoseLength ? 1.45 : 2.5)
      far.x += lane * 2.5
    }
    for (const p of [near, crest, far]) p.y = Math.max(p.y, 0.008)
    if (!parked) {
      const transit = Math.max(
        0,
        Math.min(1, Math.max(back.y, (end.y + (index ? -0.016 : 0.016) * back.z - 0.15) / 0.073, back.x * 2)),
      )
      if (transit > 0) {
        // At the loose end, turn above the side rim. Keep separate lanes as
        // the radiator fittings roll from the horizontal pad to the roof.
        const bridge = a.clone().lerp(b, 0.7)
        bridge.y = Math.max(0.263 - lane * 0.27, bridge.y) + amount * 0.54
        bridge.z = Math.max(bridge.z, b.z + 0.045) - lane * 1.04
        bridge.x += lane * 0.14 - amount * 0.16
        const entering = a.clone().lerp(bridge, 0.55)
        entering.x += lane * 0.44 - amount * 0.41
        entering.z += amount * 0.45 - lane * 0.3
        if (index === 1 && length < sealedHoseLength) entering.z += 0.03 * Math.max(0, back.y)
        const exiting = b.clone().lerp(bridge, 0.44)
        exiting.x += lane * 0.1 - amount * 0.1
        near.lerp(entering, transit)
        crest.lerp(bridge, transit)
        far.lerp(exiting, transit)
      }
    }
    // A straight first section keeps the tube from bowing into the pump lid.
    const collar = parked ? [] : [start.clone().lerp(a, 0.65)]
    return new CatmullRomCurve3([start, ...collar, a, near, crest, far, b, end], false, 'centripetal')
  }
  let low = length < sealedHoseLength && overRim ? -0.045 : 0,
    high = 0.27
  for (let i = 0; i < 9; i++) {
    const midHeight = (low + high) / 2
    if (bend(midHeight).getLength() < length) low = midHeight
    else high = midHeight
  }
  return bend((low + high) / 2)
}
