import { Mesh, TubeGeometry, type Intersection, type Object3D, type Raycaster } from 'three'

// Leads and hoses ignore pointer events so that they cannot capture a drag, but
// their opaque surfaces can still hide a screw head or a part pickup point.
export function visualMeshes(root: Object3D) {
  const meshes: Mesh[] = []
  root.traverseVisible(node => {
    if (!(node instanceof Mesh) || node.renderOrder !== 0) return
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    if (materials.some(m => m.visible && (!m.transparent || m.opacity > 0))) meshes.push(node)
  })
  return meshes
}

export function surfaceRaycast(mesh: Mesh, ray: Raycaster, hits: Intersection[]) {
  if (!mesh.layers.test(ray.layers)) return
  if (mesh.geometry instanceof TubeGeometry) Mesh.prototype.raycast.call(mesh, ray, hits)
  else mesh.raycast(ray, hits)
}

export function frontSurface(meshes: Mesh[], ray: Raycaster) {
  const hits: Intersection[] = []
  for (const mesh of meshes) surfaceRaycast(mesh, ray, hits)
  return hits.reduce<Intersection | undefined>((front, hit) => !front || hit.distance < front.distance ? hit : front, undefined)
}

// Sample the centre and eight interior points of the projected head. Each ray
// extends to 70% of the local silhouette radius so a single clear pixel cannot
// make a screw behind a cable or a folded steel lip appear fully accessible.
export function screwFaceVisibility(head: Mesh[], surfaces: Mesh[], rayAt: (dx: number, dy: number) => Raycaster) {
  const blocked: string[] = []
  const seesHead = (dx: number, dy: number, meshes: Mesh[]) => {
    const object = frontSurface(meshes, rayAt(dx, dy))?.object as Mesh | undefined
    const visible = !!object && head.includes(object)
    if (!visible && meshes === surfaces) blocked.push(object?.name || object?.geometry.type || 'background')
    return visible
  }
  if (!seesHead(0, 0, surfaces)) return { visible: 0, blocked }
  let visible = 1
  for (let i = 0; i < 8; i++) {
    const dx = Math.cos(i * Math.PI / 4), dy = Math.sin(i * Math.PI / 4)
    let inner = 0, outer = 24
    for (let j = 0; j < 8; j++) {
      const radius = (inner + outer) / 2
      if (seesHead(radius * dx, radius * dy, head)) inner = radius
      else outer = radius
    }
    if (seesHead(.7 * inner * dx, .7 * inner * dy, surfaces)) visible++
  }
  return { visible, blocked }
}
