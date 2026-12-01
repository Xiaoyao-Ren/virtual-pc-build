import { MathUtils, Quaternion, Vector3 } from 'three'

// This sampler runs inside the page. Keep still frames out of the CDP response.
export function startCameraMeter() {
  const samples = []
  let previous, settledStep
  function sample() {
    const view = window.__bench?.camera()
    if (view?.step) {
      const within = settledStep === view.step
      if (!previous || previous.step !== view.step || previous.ready !== view.ready || previous.within !== within ||
          view.orientation.some((value, i) => Math.abs(previous.orientation[i] - value) > 1e-12)) {
        previous = { ...view, within }
        samples.push(previous)
      }
    }
  }
  function frame() { sample(); requestAnimationFrame(frame) }
  frame()
  window.__cameraMeter = { samples, settled(step) { sample(); settledStep = step; sample() } }
}

export function measureCamera(samples) {
  const metrics = new Map()
  let previous, segment, first
  const forward = new Vector3(0, 0, -1)
  for (const { step, orientation, within, ready } of samples) {
    const q = new Quaternion(...orientation)
    let row = metrics.get(step)
    if (!row) {
      row = { sight: 0, roll: 0, rotation: 0, within: 0, net: 0, sightNet: 0, transitions: [] }
      metrics.set(step, row)
      first = previous ?? q
      segment = null
    }
    if (previous) {
      // Relative rotation in the previous camera's frame. Parallel-transport its
      // viewing direction before measuring residual twist around the optical axis.
      const delta = previous.clone().invert().multiply(q).normalize()
      const next = forward.clone().applyQuaternion(delta)
      const sight = MathUtils.radToDeg(forward.angleTo(next))
      const roll = MathUtils.radToDeg(2 * Math.atan2(Math.abs(delta.z), Math.abs(delta.w)))
      const rotation = MathUtils.radToDeg(2 * Math.atan2(Math.hypot(delta.x, delta.y, delta.z), Math.abs(delta.w)))
      if (rotation > 1e-7) {
        row.sight += sight
        row.roll += roll
        row.rotation += rotation
        if (within) row.within += sight + roll
        if (!segment) {
          segment = { start: previous, metric: { path: 0, net: 0 } }
          row.transitions.push(segment.metric)
        }
        segment.metric.path += rotation
        segment.metric.net = MathUtils.radToDeg(segment.start.angleTo(q))
      }
    }
    row.net = MathUtils.radToDeg(first.angleTo(q))
    row.sightNet = MathUtils.radToDeg(forward.clone().applyQuaternion(first).angleTo(forward.clone().applyQuaternion(q)))
    if (ready) segment = null
    previous = q
  }
  return metrics
}
