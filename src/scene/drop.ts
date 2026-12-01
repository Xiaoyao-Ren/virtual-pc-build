import type { SlotDef, SlotId } from '../engine/types'

export type ScreenPoint = [number, number]
export interface DropCandidate {
  slot: SlotDef
  points: ScreenPoint[]
  origins?: (ScreenPoint | null)[] // Projected carried origin at each snap point’s mating plane.
  hulls: ScreenPoint[][]
  legal: boolean
  radiusPx?: number
}
export interface DropInput {
  pointer: ScreenPoint
  center: ScreenPoint
  onCanvas: boolean
  candidates: DropCandidate[]
  from?: { slot: SlotDef; point: ScreenPoint | null }
  travelPx: number
  minTravelPx: number
  radiusPx: number
}

function cross(a: ScreenPoint, b: ScreenPoint, p: ScreenPoint) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
}

// Monotone chain, counterclockwise in CSS coordinate space.
export function convexHull(points: ScreenPoint[]): ScreenPoint[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function chain(sequence: ScreenPoint[]) {
    const half: ScreenPoint[] = []
    for (const p of sequence) {
      while (half.length >= 2 && cross(half[half.length - 2], half[half.length - 1], p) <= 0) half.pop()
      half.push(p)
    }
    half.pop()
    return half
  }
  return [...chain(sorted), ...chain(sorted.reverse())]
}

export function inZone(p: ScreenPoint, hull: ScreenPoint[]) {
  if (hull.length < 3) return false
  let inside = true
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length]
    if (cross(a, b, p) < 0) inside = false
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    if (Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= 24) return true
  }
  return inside
}

export function resolveDrop({ pointer, center, onCanvas, candidates, from, travelPx, minTravelPx, radiusPx }: DropInput): SlotId | null {
  if (from && travelPx < minTravelPx) return from.slot.id
  if (!from && !onCanvas) return null
  const ranked = candidates.map(candidate => {
    const distance = Math.min(...candidate.points.map(([x, y]) => Math.hypot(x - pointer[0], y - pointer[1])))
    return { candidate, distance }
  }).sort((a, b) => a.distance - b.distance)
  const sameMount = (slot: SlotDef) => slot.kind === from?.slot.kind && slot.host === from.slot.host
  const zones = ranked.filter(({ candidate }) => !sameMount(candidate.slot) &&
    candidate.hulls.some(hull => inZone(pointer, hull) || inZone(center, hull)))
  const zone = zones.find(({ candidate }) => candidate.legal) ?? zones[0]
  if (zone) return zone.candidate.slot.id

  const desk = ranked.find(({ candidate }) => candidate.slot.dropZone === 'desk' && candidate.legal)
  // Once clear of a case mount, a nearby sibling (or the last 4 px of the old
  // mount's snap radius) must not intercept parking. Returning to the original
  // grip still works, including after a longer excursion or a camera move.
  const sourceOrigins = candidates.find(candidate => candidate.slot.id === from?.slot.id)?.origins
  const origin = sourceOrigins ? sourceOrigins[0] : pointer
  const parking = desk && from && from.slot.dropZone && from.slot.dropZone !== 'desk' &&
    (!from.point || !origin || Math.hypot(origin[0] - from.point[0], origin[1] - from.point[1]) >= minTravelPx)
  let near: DropCandidate | undefined, nearest = Infinity
  for (const candidate of candidates) {
    if (parking && (sameMount(candidate.slot) || (candidate.slot.dropZone === 'desk' && !candidate.legal))) continue
    for (const [i, [x, y]] of candidate.points.entries()) {
      const p = candidate.origins ? candidate.origins[i] : pointer
      if (!p) continue
      const distance = Math.hypot(x - p[0], y - p[1])
      if (distance <= (candidate.radiusPx ?? radiusPx) && distance < nearest) {
        nearest = distance
        near = candidate
      }
    }
  }
  if (near) return near.slot.id
  return (from || travelPx >= minTravelPx) ? desk?.candidate.slot.id ?? null : null
}
