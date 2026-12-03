import { CatmullRomCurve3, Quaternion, Vector3, type Matrix4, type Object3D } from 'three'
import type { DropModel } from './snap'

export const hoseRadius = .0056
export const sealedHoseLength = 0.45
export function hoseLength(radiatorFitting: Object3D): number {
  return typeof radiatorFitting.userData.hoseLengthMm === 'number'
    ? radiatorFitting.userData.hoseLengthMm / 1000 : sealedHoseLength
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
  return [0, 1].flatMap((i) => {
    const end = node(moving, stem + i),
      anchor = node(fixed, otherStem + i)
    return end && anchor ? [{ fixed: anchor, length: hoseLength(part === 'aioRadiator' ? end : anchor), offset: moving.root.worldToLocal(end.getWorldPosition(new Vector3())) }] : []
  })
}
const centre = new Vector3(),
  offset = new Vector3()
export function limitHoseTravel(ends: HoseEnd[], target: Vector3, rotation: Quaternion, point: Vector3) {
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

// Keep the fittings' exit tangents and the two independent 450 mm runs when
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
  const lateral = parked ? new Vector3(-0.58, 0.3, -0.75).normalize() : new Vector3(0.56, 0.6, index === 0 ? 0.55 : 0.48).normalize()
  const bend = (amount: number) => {
    if (!parked && back.y > 0.65) {
      // With the pump installed first, the empty top frame offers a direct
      // passage through its front fan aperture to the supported radiator.
      const window = new Vector3(end.x + 0.002 + lane * 0.6, (length < sealedHoseLength ? .110 : .139) + lane * .5, end.z + 0.088 + lane * 0.64)
      const inside = a
        .clone()
        .lerp(window, 0.54)
        .add(new Vector3(amount * 0.45 + lane, amount, amount * 0.4))
      const outside = window.clone().lerp(b, 0.52)
      return new CatmullRomCurve3([start, a, inside, window, outside, b, end], false, 'centripetal')
    }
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
    return new CatmullRomCurve3([start, a, near, crest, far, b, end], false, 'centripetal')
  }
  let low = length < sealedHoseLength && overRim ? -.045 : 0,
    high = 0.27
  for (let i = 0; i < 9; i++) {
    const midHeight = (low + high) / 2
    if (bend(midHeight).getLength() < length) low = midHeight
    else high = midHeight
  }
  return bend((low + high) / 2)
}
