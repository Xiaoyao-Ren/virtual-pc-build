import { useLayoutEffect } from 'react'
import { MeshStandardMaterial, type Material, type Mesh, type Object3D } from 'three'

export const guideInk = { color: '#b45309', depthTest: false, depthWrite: false, toneMapped: false }

interface HighlightModel {
  root: Object3D
  nodes: Map<string, Object3D>
  meshes: Mesh[]
}

function applyHighlights(model: HighlightModel, names: string[]) {
  if (!names.length) return
  const marked = new Set(names.map(name => model.nodes.get(name)))
  const originals = new Map<Mesh, Material | Material[]>()
  const copies = new Map<Material, Material>()
  function glow(material: Material) {
    if (!(material instanceof MeshStandardMaterial)) return material
    let copy = copies.get(material)
    if (!copy) {
      const lit = material.clone()
      lit.emissive.set('#ffba42')
      lit.emissiveIntensity = 1.3
      copy = lit
      copies.set(material, copy)
    }
    return copy
  }
  for (const mesh of model.meshes) {
    for (let node: Object3D | null = mesh; node && node !== model.root; node = node.parent) {
      if (!marked.has(node)) continue
      originals.set(mesh, mesh.material)
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(glow) : glow(mesh.material)
      break
    }
  }
  return () => {
    originals.forEach((material, mesh) => { mesh.material = material })
    copies.forEach(material => material.dispose())
  }
}

export function useHighlights(model: HighlightModel, names: string[], invalidate: () => void) {
  const key = JSON.stringify([...new Set(names.filter(name => model.nodes.has(name)))].sort())
  useLayoutEffect(() => {
    const restore = applyHighlights(model, JSON.parse(key))
    invalidate()
    return restore
  }, [model, key, invalidate])
}
