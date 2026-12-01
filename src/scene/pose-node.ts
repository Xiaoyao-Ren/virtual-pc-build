import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import type { LiveTrack, Transform } from '../engine/types'
import { lerpTransform, trackSegment } from '../interaction/pose-math'

export interface HomeFrame {
  root: Object3D
  homeWorld: Matrix4
}

const axes = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) }

export function bindPose(node: Object3D, home?: HomeFrame) {
  const restPosition = node.position.clone(), restRotation = node.quaternion.clone(), restVisible = node.visible
  const position = new Vector3(), rotation = new Quaternion(), turn = new Quaternion()
  let target: Transform = {}
  let moving = false
  let live: Transform | undefined
  let segment: ReturnType<typeof trackSegment> | undefined
  const correction = new Matrix4(), previous = new Matrix4(), inverse = new Matrix4()
  const correctionRotation = new Quaternion()
  const endPosition = new Vector3(), endRotation = new Quaternion()

  function updateFrame() {
    if (!home || !node.parent) return false
    node.parent.updateWorldMatrix(true, false)
    // parent^-1 × home × root^-1 × parent moves a parent-local pose to its desk frame.
    previous.copy(correction)
    correction.copy(node.parent.matrixWorld).invert().multiply(home.homeWorld)
      .multiply(inverse.copy(home.root.matrixWorld).invert()).multiply(node.parent.matrixWorld)
    if (correction.equals(previous)) return false
    correctionRotation.setFromRotationMatrix(inverse.extractRotation(correction))
    return true
  }

  function resolve(pose: Transform, p: Vector3, q: Quaternion) {
    p.copy(restPosition)
    if (pose.pos) p.set(...pose.pos).add(restPosition)
    q.copy(restRotation)
    for (const { axis, deg } of pose.rot ?? []) {
      q.multiply(turn.setFromAxisAngle(axes[axis], MathUtils.degToRad(deg)))
    }
    if (pose.anchor && home) {
      p.applyMatrix4(correction)
      q.premultiply(correctionRotation)
    }
  }

  function usesHome() {
    return home && ((live ?? target).anchor || segment?.to.anchor)
  }

  function sample() {
    const pose = live ?? target
    resolve(pose, position, rotation)
    node.visible = pose.visible ?? restVisible
    if (segment) {
      resolve(segment.to, endPosition, endRotation)
      position.lerp(endPosition, segment.t)
      rotation.slerp(endRotation, segment.t)
    }
  }

  function resolveCurrent() {
    if (usesHome()) updateFrame()
    sample()
  }
  function snap() {
    node.position.copy(position)
    node.quaternion.copy(rotation)
    moving = false
  }
  function override(pose: Transform) {
    live = pose
    segment = undefined
    resolveCurrent()
    snap()
  }

  return {
    refresh() {
      if (!usesHome() || !updateFrame()) return false
      sample()
      if (!moving) snap()
      return true
    },
    setTarget(pose: Transform, immediate: boolean) {
      target = pose
      if (live) return
      resolveCurrent()
      if (immediate) snap()
      else moving = true
    },
    override,
    overrideTrack(track: LiveTrack, progress: number) {
      const current = trackSegment(track, progress)
      const { from, to, t } = current
      if (!home || from.anchor === to.anchor || t === 0 || t === 1) {
        override(lerpTransform(from, to, t))
        return
      }
      // The two endpoints use different frames. Interpolate after resolving each one.
      live = from
      segment = current
      resolveCurrent()
      snap()
    },
    release() {
      live = undefined
      segment = undefined
      resolveCurrent()
      moving = true
    },
    // True once this pivot no longer needs another animation frame.
    advance(delta: number): boolean {
      if (!moving) return true
      const alpha = 1 - Math.exp(-20 * delta)
      node.position.lerp(position, alpha)
      node.quaternion.slerp(rotation, alpha)
      if (node.position.distanceToSquared(position) < 1e-14 && node.quaternion.angleTo(rotation) < 1e-5) snap()
      return !moving
    },
  }
}

export type PoseNode = ReturnType<typeof bindPose>
