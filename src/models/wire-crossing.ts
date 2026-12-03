import { Box3, Line3, Vector3 } from 'three'

export interface Tube { samples: Vector3[]; radius: number }

// Capsule-to-capsule clearance, including a crossing between two samples.
// A shared outlet is used only for the two halves of one continuous SATA cable.
export function wireCrossing(a: Tube, b: Tube, sharedOutlet?: Vector3) {
  const reach = a.radius + b.radius - .00002 // 20 μm export tolerance
  const chunks = []
  for (let start = 0; start + 1 < b.samples.length; start += 16) {
    const points = b.samples.slice(start, start + 17)
    chunks.push({ points, bounds: new Box3().setFromPoints(points) })
  }
  const span = new Line3(), other = new Line3(), near = new Vector3(), opposite = new Vector3()
  const bounds = new Box3()
  for (let i = 1; i < a.samples.length; i++) {
    span.set(a.samples[i - 1], a.samples[i])
    bounds.makeEmpty().expandByPoint(span.start).expandByPoint(span.end).expandByScalar(reach)
    for (const chunk of chunks) {
      if (!bounds.intersectsBox(chunk.bounds)) continue
      for (let j = 1; j < chunk.points.length; j++) {
        other.set(chunk.points[j - 1], chunk.points[j])
        if (span.distanceSqToLine3(other, near, opposite) >= reach * reach) continue
        if (sharedOutlet && near.distanceTo(sharedOutlet) <= reach && opposite.distanceTo(sharedOutlet) <= reach) continue
        return near
      }
    }
  }
}
