import { CurvePath, Quaternion, Vector3, type Object3D } from 'three'
import { cableSurface, outletGuideSlack, routedCurves, type CableGuide, type CableSpec } from './cable'

// Retain the support-local centerline until an endpoint, socket orientation or supporting
// surface changes. The mesh uses the same support matrix when the case is tilted.
export class CableShape {
  private previousSpec?: CableSpec
  private guided = false
  private floorY = NaN
  private points: { node: Object3D; position: Vector3 }[] = []
  private position = new Vector3()
  private orientation = new Quaternion()
  private approach = new Vector3()
  private previousApproach = new Vector3()
  private departure = new Vector3()
  private previousDeparture = new Vector3()
  private terminal = new Vector3()
  private previousTerminal = new Vector3()

  read(nodes: Object3D[], spec: CableSpec, guide?: CableGuide, departureMm?: number, terminalMm?: number) {
    const from = nodes[0], to = nodes[nodes.length - 1]
    const guided = !!guide || !!departureMm
    const surface = cableSurface(from), support = surface.frame
    const floorY = spec.floorY ?? surface.floorY
    const last = this.previousSpec
    let changed = this.guided !== guided || this.floorY !== floorY || this.points.length !== nodes.length ||
      last?.lengthM !== spec.lengthM || last.radiusM !== spec.radiusM || last.liftM !== spec.liftM
    for (const [i, node] of nodes.entries()) {
      node.getWorldPosition(this.position)
      if (support) support.worldToLocal(this.position)
      const point = this.points[i]
      if (!point || point.node !== node || !point.position.equals(this.position)) {
        if (point) {
          point.node = node
          point.position.copy(this.position)
        } else this.points.push({ node, position: this.position.clone() })
        changed = true
      }
    }
    this.points.length = nodes.length
    if (guided) {
      const socket = guide?.socket ?? to
      this.approach.fromArray(guide?.offset ?? [0, .035, 0]).applyQuaternion(socket.getWorldQuaternion(this.orientation))
      if (support) this.approach.applyQuaternion(support.getWorldQuaternion(this.orientation).invert())
    }
    this.departure.set(0, 0, 0)
    if (departureMm) {
      this.departure.set(0, departureMm / 1000, 0).applyQuaternion(from.getWorldQuaternion(this.orientation))
      if (support) this.departure.applyQuaternion(support.getWorldQuaternion(this.orientation).invert())
    }
    this.terminal.set(0, 0, 0)
    if (terminalMm) {
      this.terminal.set(0, terminalMm / 1000, 0).applyQuaternion(to.getWorldQuaternion(this.orientation))
      if (support) this.terminal.applyQuaternion(support.getWorldQuaternion(this.orientation).invert())
    }
    if (!changed && this.terminal.equals(this.previousTerminal) && this.approach.equals(this.previousApproach) && this.departure.equals(this.previousDeparture)) return { support }
    this.previousTerminal.copy(this.terminal)
    this.previousDeparture.copy(this.departure)
    this.previousApproach.copy(this.approach)
    this.previousSpec = { ...spec }
    this.guided = guided
    this.floorY = floorY
    const path = new CurvePath<Vector3>()
    path.curves = routedCurves(this.points.map(p => p.position.toArray()), { ...spec, floorY, guideSlack: outletGuideSlack(from) }, guided ? this.approach.toArray() : undefined, departureMm ? this.departure.toArray() : undefined, terminalMm ? this.terminal.toArray() : undefined)
    return { support, path }
  }
}
