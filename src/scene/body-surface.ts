import { Box3, Matrix4, Mesh, Raycaster, Vector2, Vector3, type BufferGeometry, type Camera, type Intersection, type Object3D } from 'three'
import { modelBounds, projectScreen, type DropModel } from './snap'
import type { ScreenPoint } from './drop'
import type { BuildState } from '../engine/types'

// A triangle centre lies on the metal even when the model's bounding-box centre is in a hole.
const samples = new WeakMap<BufferGeometry, Vector3[]>()
function triangleCentres(geometry: BufferGeometry) {
  const cached = samples.get(geometry)
  if (cached) return cached
  const positions = geometry.getAttribute('position'), index = geometry.index
  const count = Math.floor((index?.count ?? positions.count) / 3)
  const centres: Vector3[] = [], vertex = new Vector3()
  for (let i = 0; i < count; i += Math.max(1, Math.ceil(count / 24))) {
    const centre = new Vector3()
    for (let j = 0; j < 3; j++) centre.add(vertex.fromBufferAttribute(positions, index ? index.getX(3 * i + j) : 3 * i + j))
    centres.push(centre.divideScalar(3))
  }
  samples.set(geometry, centres)
  return centres
}

function findBodyPoint(model: DropModel, scene: Object3D, camera: Camera, rect: DOMRect, near: ScreenPoint) {
  const caster = new Raycaster(), ndc = new Vector2(), world = new Vector3()
  const meshes: { mesh: Mesh; box: Box3 }[] = []
  scene.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh) || mesh.renderOrder !== 0) return
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    meshes.push({ mesh, box: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld) })
  })
  function front([x, y]: ScreenPoint) {
    caster.setFromCamera(ndc.set((x - rect.left) * 2 / rect.width - 1, 1 - (y - rect.top) * 2 / rect.height), camera)
    const candidates: { mesh: Mesh; entry: number }[] = []
    for (const { mesh, box } of meshes) {
      if (!mesh.layers.test(caster.layers) || !caster.ray.intersectBox(box, world)) continue
      candidates.push({ mesh, entry: box.containsPoint(caster.ray.origin) ? 0 : world.distanceTo(caster.ray.origin) })
    }
    candidates.sort((a, b) => a.entry - b.entry)
    let nearest: Intersection | undefined
    const hits: Intersection[] = []
    for (const { mesh, entry } of candidates) {
      if (nearest && entry > nearest.distance) break
      hits.length = 0
      mesh.raycast(caster, hits)
      for (const hit of hits) if (!nearest || hit.distance < nearest.distance) nearest = hit
    }
    return nearest && model.objects.has(nearest.object) ? nearest.point : undefined
  }
  const middle = front(near)
  if (middle) return middle

  // Keep one representative per screen cell. Try near the centre first, with a
  // bounded number of exact foreground tests even for a completely occluded part.
  const cells = new Map<number, { xy: ScreenPoint; distance: number }>()
  for (const { mesh } of meshes) {
    if (!model.objects.has(mesh)) continue
    for (const local of triangleCentres(mesh.geometry)) {
      const xy = projectScreen(world.copy(local).applyMatrix4(mesh.matrixWorld), camera, rect)
      if (!xy || xy[0] < rect.left || xy[0] >= rect.right || xy[1] < rect.top || xy[1] >= rect.bottom) continue
      const key = Math.floor((xy[1] - rect.top) / 6) * Math.ceil(rect.width / 6) + Math.floor((xy[0] - rect.left) / 6)
      const distance = (xy[0] - near[0]) ** 2 + (xy[1] - near[1]) ** 2
      if (distance < (cells.get(key)?.distance ?? Infinity)) cells.set(key, { xy, distance })
    }
  }
  const ordered = [...cells.values()].sort((a, b) => a.distance - b.distance)
  const nearCells = ordered.slice(0, 12), outerCount = ordered.length - nearCells.length
  // Try some more distant surfaces if the entire central area is masked.
  for (let i = 0; i < Math.min(12, outerCount); i++) {
    nearCells.push(ordered[12 + Math.floor(i * outerCount / Math.min(12, outerCount))])
  }
  for (const { xy } of nearCells) {
    const hit = front(xy)
    if (hit) return hit
  }
}

// Keep the last solid point in part-local space while the view or pose changes.
// One extra demand frame distinguishes a settled pose from an orbit still moving.
export function createBodyCuePicker() {
  const view = new Matrix4(), projection = new Matrix4(), pose = new Matrix4(), local = new Vector3()
  let previous: DropModel | undefined, revision = -1, width = 0, height = 0, searched = false
  let previousPlacements: BuildState['placements'] | undefined
  return (model: DropModel, scene: Object3D, camera: Camera, rect: DOMRect, poseRevision: number,
    invalidate: () => void, placements?: BuildState['placements']) => {
    model.root.updateWorldMatrix(true, false)
    if (model !== previous) local.copy(modelBounds(model.source).center)
    if (model !== previous || placements !== previousPlacements || revision !== poseRevision || width !== rect.width || height !== rect.height ||
        !view.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix) || !pose.equals(model.root.matrixWorld)) {
      previous = model
      previousPlacements = placements
      revision = poseRevision
      width = rect.width
      height = rect.height
      view.copy(camera.matrixWorld)
      projection.copy(camera.projectionMatrix)
      pose.copy(model.root.matrixWorld)
      searched = false
      invalidate()
    } else if (!searched) {
      searched = true
      const centre = model.root.localToWorld(modelBounds(model.source).center.clone())
      const xy = projectScreen(centre, camera, rect)
      if (xy) {
        const point = findBodyPoint(model, scene, camera, rect, xy)
        if (point) local.copy(model.root.worldToLocal(point))
      }
    }
    return model.root.localToWorld(local.clone())
  }
}

// The opt-in pointer test requires an independent mask of the whole visible body.
export function visibleBodyPixels(model: DropModel, scene: Object3D, camera: Camera, rect: DOMRect,
  attached: ReadonlySet<Object3D> = model.objects) {
  const ray = new Raycaster(), ndc = new Vector2()
  const meshes: Mesh[] = []
  scene.traverseVisible(obj => { if (obj instanceof Mesh && obj.renderOrder === 0) meshes.push(obj) })
  const corners = modelBounds(model.source).corners.map(p => projectScreen(model.root.localToWorld(p.clone()), camera, rect)).filter(p => p !== null)
  const xs = corners.map(p => p[0]), ys = corners.map(p => p[1])
  const left = Math.max(rect.left, Math.min(...xs)), right = Math.min(rect.right, Math.max(...xs))
  const top = Math.max(rect.top, Math.min(...ys)), bottom = Math.min(rect.bottom, Math.max(...ys))
  const samples: ScreenPoint[] = []
  if (right <= left || bottom <= top) return samples
  for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) {
    const x = left + (i + .5) * (right - left) / 21, y = top + (j + .5) * (bottom - top) / 21
    ray.setFromCamera(ndc.set((x - rect.left) * 2 / rect.width - 1, 1 - (y - rect.top) * 2 / rect.height), camera)
    const front = ray.intersectObjects(meshes, false)[0]?.object
    if (front && attached.has(front)) samples.push([x, y])
  }
  return samples
}
