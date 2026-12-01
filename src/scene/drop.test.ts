import { describe, expect, it } from 'vitest'
import { resolveDrop, type DropCandidate, type DropInput, type ScreenPoint } from './drop'

const cursor: ScreenPoint = [100, 100]
const hull: ScreenPoint[] = [[20, 20], [80, 20], [80, 80], [20, 80]]
function candidate(id: string, x: number, extra: Partial<DropCandidate> = {}): DropCandidate {
  return { slot: { id, host: 'case', kind: 'test' }, points: [[x, 100]], hulls: [], legal: true, ...extra }
}
function drop(candidates: DropCandidate[], extra: Partial<DropInput> = {}) {
  return resolveDrop({ pointer: cursor, center: cursor, candidates, onCanvas: true, travelPx: 80, minTravelPx: 40, radiusPx: 44, ...extra })
}

describe('resolveDrop in CSS pixels', () => {
  const source = candidate('case.pci2', 0)
  const from = { slot: source.slot, point: source.points[0] }
  const desk = candidate('bench.desk', -200, { slot: { id: 'bench.desk', kind: 'test', host: 'bench', dropZone: 'desk' } })
  it('only parks an unmounted part after the full pickup distance on the canvas', () => {
    expect(drop([desk], { travelPx: 39 })).toBeNull()
    expect(drop([desk], { travelPx: 40, onCanvas: false })).toBeNull()
    expect(drop([desk], { travelPx: 40 })).toBe(desk.slot.id)
    expect(drop([desk], { from, travelPx: 40, onCanvas: false })).toBe(desk.slot.id)
  })
  it('keeps a 39 px slip at home and parks after a 40 px excursion', () => {
    expect(drop([source, desk], { from, travelPx: 39 })).toBe(source.slot.id)
    expect(drop([source, desk], { from, travelPx: 40 })).toBe(desk.slot.id)
    expect(drop([source, desk], { from, travelPx: 2, minTravelPx: 3 })).toBe(source.slot.id)
  })
  it('parks when 40 CSS px clear of a mounted origin even inside the 44 px radius of it or a sibling', () => {
    const mounted = { ...source, slot: { ...source.slot, dropZone: { parts: ['case'] } } }
    const sibling = candidate('case.pci3', 12, { slot: { ...mounted.slot, id: 'case.pci3' } })
    const origin = { ...from, slot: mounted.slot }
    expect(drop([mounted, sibling, desk], { from: origin, travelPx: 40, pointer: [40, 100] })).toBe(desk.slot.id)
    expect(drop([mounted, sibling, desk], { from: origin, travelPx: 60, pointer: [0, 100] })).toBe(source.slot.id)
  })
  it('accepts either the pointer or the carried centre within 24 px of a convex edge', () => {
    const slot = candidate('zone', 250, { hulls: [hull] })
    expect(drop([slot], { pointer: [104, 50] })).toBe('zone')
    expect(drop([slot], { center: [104, 50] })).toBe('zone')
    expect(drop([slot], { pointer: [105, 50] })).toBeNull()
  })
  it('keeps separate projected hulls separate and excludes same-host sibling zones during removal', () => {
    const sibling = candidate('case.pci3', 400, { hulls: [hull] })
    expect(drop([source, sibling, desk], { from, center: [50, 50] })).toBe(desk.slot.id)
    const separated = candidate('pair', 400, { hulls: [hull, hull.map(([x,y]) => [x + 300, y])] })
    expect(drop([separated], { pointer: [200, 50] })).toBeNull()
  })
  it('prefers a legal overlapping zone but preserves a blocked one for dispatch', () => {
    const near = candidate('blocked', 101, { legal: false, hulls: [hull] })
    const far = candidate('allowed', 180, { hulls: [hull] })
    expect(drop([near, far], { center: [50, 50] })).toBe('allowed')
    expect(drop([near, { ...far, legal: false }], { center: [50, 50] })).toBe('blocked')
  })
  it.each([['mb.dimmA1', 'mb.dimmA2'], ['mb.chaFan1', 'mb.cpuFan'], ['case.hole.extra', 'case.hole.H']])(
    'allows %s to win by distance over %s, including additional snap points', (wrong, right) => {
      expect(drop([candidate(right, 110), candidate(wrong, 200, { points: [[200, 100], [101, 100]], legal: false })])).toBe(wrong)
    })
  it('includes the original point in the ordinary radius and picks the nearest legal desk on a miss', () => {
    expect(drop([source, desk], { from, pointer: [44, 100] })).toBe(source.slot.id)
    const closer = { ...desk, slot: { ...desk.slot, id: 'closer' }, points: [[-100, 100] as ScreenPoint] }
    expect(drop([source, desk, closer], { from })).toBe('closer')
    expect(drop([source, desk, { ...closer, legal: false }], { from })).toBe(desk.slot.id)
    expect(drop([source, { ...desk, legal: false }], { from })).toBeNull()
  })
})
