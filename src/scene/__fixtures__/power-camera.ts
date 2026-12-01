import { expect } from 'vitest'
import { type Object3D, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import type { FramingKind } from '../../engine/types'
import { benchCamera, benchZoom, frameFor, powerView, type RearFocus } from '../bench-camera'

export const canvases = [[900, 700], [1136, 760], [1500, 900], [390, 844], [375, 667], [320, 300]]

export function cameraFor(kind: FramingKind, focus: RearFocus, nodes: Map<string, Object3D>, width: number, height: number) {
  const shot = frameFor(kind, width, height, { boardInCase: true, towerOut: true, boardOrigin: [0, 0, 0],
    ...powerView(kind, focus, nodes) })
  const camera = new PerspectiveCamera(shot.fov, width / height, benchCamera.near, benchCamera.far)
  camera.zoom = benchZoom(height)
  const target = new Vector3(...shot.target)
  camera.position.setFromSphericalCoords(shot.distance, shot.alignment!.polar, shot.alignment!.azimuth).add(target)
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}

export function checkHit(node: Object3D, center: Vector3, camera: PerspectiveCamera, objects: Object3D[], width: number, height: number) {
  // Test actual closest intersections, including the printed marks and neighbouring hardware.
  const ndc = center.clone().project(camera)
  const label = node.userData.name + ' ' + width + '×' + height
  const ray = new Raycaster()
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
    const point = new Vector2(ndc.x + 2 * dx / width, ndc.y + 2 * dy / height)
    expect(Math.max(Math.abs(point.x), Math.abs(point.y)), label).toBeLessThan(1)
    ray.setFromCamera(point, camera)
    const first = ray.intersectObjects(objects, false)[0]?.object
    // The strain relief and overmould are both part of the moving plug.
    if (node.userData.name === 'HANDLE_plug.body') {
      expect(first && node.getObjectById(first.id), label + ' ' + first?.name).toBeDefined()
    } else expect(first === node, label + ' first hit ' + first?.name).toBe(true)
  }
}
