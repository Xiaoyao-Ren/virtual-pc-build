import { Mesh, type Object3D } from 'three'

export function instantiate(scene: Object3D) {
  const root = scene.clone(true)
  const nodes = new Map<string, Object3D>()
  const meshes: Mesh[] = []
  root.traverse(node => {
    if (node.userData.defaultVisible === false) node.visible = false
    if (node instanceof Mesh) {
      meshes.push(node)
      // The ink stays visible while a ray through it lands on the rocker cap.
      if (node.parent?.userData.name?.startsWith('HANDLE_psu.rocker.')) node.raycast = () => {}
    }
    const name = node.userData.name
    if (typeof name === 'string') nodes.set(name, node)
  })
  return { root, nodes, meshes }
}
