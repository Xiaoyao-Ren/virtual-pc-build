import { Mesh, Vector3, type BufferGeometry, type Camera, type Object3D } from 'three'
import type { DragRegion, GestureStage, Vec3 } from '../engine/types'
import { projectAxis, type ProjectedAxis, type ScreenVector } from '../interaction/gesture'
import { regionAt } from './region'

function bounds(handle: Object3D) {
  if (!(handle instanceof Mesh)) return
  if (!handle.geometry.boundingBox) handle.geometry.computeBoundingBox()
  return handle.geometry.boundingBox
}

export function hitRegion(handle: Object3D, local: Vector3): DragRegion | undefined {
  const box = bounds(handle)
  if (box) return regionAt(local.x - (box.max.x + box.min.x) / 2, (box.max.x - box.min.x) / 2)
}

const fingertips = new WeakMap<BufferGeometry, Vector3>()

// Put the cue at the point the hand should grip, away from the hinge.
export function gripPoint(handle: Object3D, region?: DragRegion, localGrip?: Vec3) {
  if (localGrip) return new Vector3(...localGrip)
  const box = bounds(handle)
  const point = new Vector3()
  if (!box || !(handle instanceof Mesh)) return point
  if (region) {
    box.getCenter(point)
    point.y = box.max.y
    const offset = (box.max.x - box.min.x) / 3
    if (region === 'end-a') point.x += offset
    if (region === 'end-b') point.x -= offset
    return point
  }
  const cached = fingertips.get(handle.geometry)
  if (cached) return cached.clone()
  const vertices = handle.geometry.getAttribute('position')
  let farthest = -1
  const vertex = new Vector3()
  for (let i = 0; i < vertices.count; i++) {
    vertex.fromBufferAttribute(vertices, i)
    if (vertex.lengthSq() > farthest) {
      farthest = vertex.lengthSq()
      point.copy(vertex)
    }
  }
  // A silhouette vertex lies on the edge of a pixel and can miss the wire.
  // Average its local neighbourhood to put the cue inside the same grip.
  const tip = point.clone()
  const reach = box.getSize(new Vector3()).length() * .12
  let count = 0
  point.set(0, 0, 0)
  for (let i = 0; i < vertices.count; i++) {
    vertex.fromBufferAttribute(vertices, i)
    if (vertex.distanceToSquared(tip) <= reach * reach) {
      point.add(vertex)
      count++
    }
  }
  point.divideScalar(count || 1)
  fingertips.set(handle.geometry, point.clone())
  return point
}

const origin = new Vector3()
const end = new Vector3()
const deltaPx: ScreenVector = [0, 0]

export function turnPivot(handle: Object3D) {
  for (let node: Object3D | null = handle; node; node = node.parent) {
    if ((node.userData.name ?? node.name).startsWith('PIVOT_')) return node
  }
  return handle
}

export function turnCenter(pivot: Object3D, camera: Camera, canvas: HTMLCanvasElement): ScreenVector {
  pivot.getWorldPosition(origin).project(camera)
  const { left, top, width, height } = canvas.getBoundingClientRect()
  return [left + (1 + origin.x) * width / 2, top + (1 - origin.y) * height / 2]
}

export function turnFacing(stage: GestureStage, handle: Object3D, pivot: Object3D, camera: Camera): 1 | -1 {
  handle.updateWorldMatrix(true, false)
  origin.setFromMatrixPosition(pivot.matrixWorld)
  camera.getWorldPosition(end).sub(origin)
  return origin.fromArray(stage.axis).transformDirection(handle.matrixWorld).dot(end) > 0 ? 1 : -1
}

export function screenAxis(stage: GestureStage, handle: Object3D, local: Vector3, camera: Camera,
  canvas: HTMLCanvasElement, out?: ProjectedAxis) {
  handle.updateWorldMatrix(true, false)
  origin.copy(local).applyMatrix4(handle.matrixWorld).project(camera)
  end.fromArray(stage.axis).normalize().multiplyScalar(stage.distance).add(local)
  end.applyMatrix4(handle.matrixWorld).project(camera)
  deltaPx[0] = (end.x - origin.x) * canvas.clientWidth / 2
  deltaPx[1] = (origin.y - end.y) * canvas.clientHeight / 2
  const projected = projectAxis(deltaPx, 1, out)
  if (projected && stage.maxTravelPx) projected.lengthPx = Math.min(projected.lengthPx, stage.maxTravelPx)
  return projected
}
