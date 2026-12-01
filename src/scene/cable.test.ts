import { expect, it } from 'vitest'
import { Group } from 'three'
import { anchored } from '../engine/__fixtures__/anchored'
import { route } from '../engine/__fixtures__/route'
import type { Vec3 } from '../engine/types'
import { BOARD_SURFACE_Y_M, cablePoints, cableSurface, clampToLength, freeLength, registerCableSurface, restOffset, routedCurves } from './cable'

it('uses the fixed desk for the generic anchored fixture and world gravity when detached', () => {
  const [desk, board, chip] = anchored.parts.map(part => {
    const root = new Group()
    registerCableSurface(root, part.kind, part.fixed)
    return root
  })
  desk.add(board)
  board.add(chip)
  expect(cableSurface(chip)).toEqual({ frame: desk, floorY: 0 })
  board.removeFromParent()
  expect(cableSurface(chip)).toEqual({ floorY: 0 })
})

it('limits travel along the 3D direction from the host and leaves reachable targets in place', () => {
  expect(clampToLength([0, 0, 0], [2, 0, 0], 1)).toEqual([1, 0, 0])
  expect(clampToLength([1, 2, 3], [1, 5, 7], 2.5)).toEqual([1, 3.5, 5])
  expect(clampToLength([1, 2, 3], [1, 2, 3], 0)).toEqual([1, 2, 3])
  expect(clampToLength([1, 2, 3], [1, 2.1, 3], 1)).toEqual([1, 2.1, 3])
})

const start: Vec3 = [0, 0.06, 0]
const spec = { lengthM: 0.15, radiusM: 0.001 }
it.each<{ name: string; end: Vec3 }>([
  { name: 'dragged back to the outlet', end: start },
  { name: 'down at the board', end: [0.08, 0.003, 0.04] },
  { name: 'vertically below the outlet', end: [0, 0.03, 0] },
  { name: 'fully extended', end: [0.15, 0.06, 0] },
])('preserves endpoints, board clearance and length when $name', ({ end }) => {
  const points = cablePoints(start, end, spec, 40)
  expect(points).toHaveLength(41)
  expect(points[0]).toEqual(start)
  expect(points.at(-1)).toEqual(end)
  const length = points.slice(1).reduce((total, [x, y, z], i) =>
    total + Math.hypot(x - points[i][0], y - points[i][1], z - points[i][2]), 0)
  expect(length).toBeGreaterThan(0)
  expect(length).toBeLessThanOrEqual(spec.lengthM + 1e-9)
  expect(Math.min(...points.map(p => p[1]))).toBeGreaterThanOrEqual(BOARD_SURFACE_Y_M + spec.radiusM)
  if (end === start) expect(Math.min(...points.map(p => p[1]))).toBeLessThan(start[1])
})

it('keeps a slack cable clear of the PCB with a low outlet', () => {
  const clearance = BOARD_SURFACE_Y_M + spec.radiusM
  const y = clearance + 0.0002
  const points = cablePoints([0, y, 0], [0.02, y, 0], spec, 40)
  expect(Math.min(...points.map(p => p[1]))).toBeGreaterThanOrEqual(clearance)
})

it('shortens the approach bend as the plug nears the cable limit', () => {
  const approach: Vec3 = [0, 0.022, -0.025]
  for (const reach of [0.14, 0.149, spec.lengthM]) {
    const end: Vec3 = [reach, start[1], 0]
    const points = cablePoints(start, end, spec, 128, approach)
    const length = points.slice(1).reduce((sum, [x, y, z], i) =>
      sum + Math.hypot(x - points[i][0], y - points[i][1], z - points[i][2]), 0)
    expect(length).toBeLessThanOrEqual(spec.lengthM + 1e-9)
    expect(points.at(-1)).toEqual(end)
  }
})

it('allocates 1.05 times each fixed chord and gives the remaining budget to the last segment', () => {
  const points: Vec3[] = [[0, 0.12, 0], [0.06, 0.12, 0], [0.06, 0.08, 0.03], [0.12, 0.04, 0.03]]
  expect(freeLength(points, 0.3)).toBeCloseTo(0.3 - (0.06 + 0.05) * 1.05, 12)
  expect(freeLength(points, 0.01)).toBe(0)
  expect(freeLength([points[0], points[3]], 0.3)).toBe(0.3)
  const curves = routedCurves(points, { ...spec, lengthM: 0.3 })
  expect(curves).toHaveLength(3)
  for (const [i, curve] of curves.entries()) {
    expect(curve.getPoint(0).toArray()).toEqual(points[i])
    expect(curve.getPoint(1).toArray()).toEqual(points[i + 1])
  }
  expect(curves.reduce((sum, curve) => sum + curve.getLength(), 0)).toBeLessThanOrEqual(0.3 * 1.05)
})

it('resolves local rest offsets by final node and supports calibrated outlet rotations', () => {
  const tether = structuredClone(route.parts.find(p => p.id === 'tip')!.tether!)
  tether.restOffsets = { outlet: [0, 0, .02], 'ROUTE_room.hole': [.03, 0, 0] }
  expect(restOffset(tether, 'ROUTE_room.hole', 180)).toEqual([.03, 0, 0])
  expect(restOffset(tether, 'ROUTE_room.other', 0)).toEqual(tether.routeRest)
  expect(restOffset(tether, 'outlet', 180)).toEqual([0, 0, .02])
  const fanOffsets = { 0: [0, 0, .01] as Vec3, 180: [0, 0, -.01] as Vec3 }
  expect(restOffset({ ...tether, restOffsets: { outlet: fanOffsets } }, 'outlet', 180)).toEqual(fanOffsets[180])
})
