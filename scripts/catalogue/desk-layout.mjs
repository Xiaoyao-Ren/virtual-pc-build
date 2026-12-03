import assert from 'node:assert/strict'
import { Box3, Matrix4 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

// Record what is present on the workbench, including separate panels attached
// to the chassis. A different CPU/GPU still in the parts tray has no geometry here.
export function initialLayoutKey(content, state, poses) {
  const parts = content.parts.filter(p => p.fixed || state.placements[p.id])
  const installed = new Set(parts.map(p => p.id))
  const leads = content.parts.filter(p => p.tether && installed.has(p.tether.host))
  const visible = new Set([...installed, ...leads.map(p => p.id)])
  return JSON.stringify([parts.map(p => [p.id, p.model, p.position, p.benchAnchor, state.placements[p.id],
    content.slots.find(slot => slot.id === state.placements[p.id]?.slot)?.host]),
    leads.map(p => [p.id, p.model, p.tether]),
    Object.entries(poses).filter(([key]) => visible.has(key.split(':')[0]))])
}

export async function checkInitialLayout(content, state, loadBuild, initialDeskLeads) {
  const { node } = await loadBuild(state, content)
  const occupied = content.parts.filter(p => p.fixed || state.placements[p.id])
  const assemblies = new Map(), owners = new Map()
  for (const part of occupied) {
    const root = node(part.id, 'PART_ROOT')
    let owner = part.id
    for (let placement = state.placements[owner]; placement; placement = state.placements[owner]) {
      const host = content.slots.find(slot => slot.id === placement.slot).host
      if (host === 'bench' || host === 'aioBench') break
      owner = host
    }
    owners.set(part.id, owner)
    if (owner === 'bench') continue
    const meshes = assemblies.get(owner) ?? []
    assemblies.set(owner, meshes)
    function visit(object) {
      if (!object.visible || (object !== root && object.userData.name === 'PART_ROOT')) return
      if (object.isMesh && object.material.opacity > 0) {
        const geometry = object.geometry
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        meshes.push({ object, box: geometry.boundingBox.clone().applyMatrix4(object.matrixWorld) })
      }
      object.children.forEach(visit)
    }
    visit(root)
  }
  for (const { host, meshes } of await initialDeskLeads(content, state, node)) {
    const id = owners.get(host) ?? host
    const owner = assemblies.get(id) ?? []
    assemblies.set(id, owner)
    for (const object of meshes) {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox()
      owner.push({ object, box: object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld) })
    }
  }
  const tree = mesh => mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry)
  const boardSpace = new Box3()
  for (const { box } of assemblies.get('motherboard')) boardSpace.union(box)
  boardSpace.expandByScalar(.020)
  const pairs = [...assemblies]
  for (const [i, [a, meshes]] of pairs.entries()) {
    for (const [b, others] of pairs.slice(i + 1)) {
      // The inverted pump intentionally rests on its foam packing block.
      if ([a, b].includes('aioBench') && [a, b].includes('cooler')) continue
      if ([a, b].includes('hoses') && (a === 'cooler' || b === 'cooler' || a === 'aioRadiator' || b === 'aioRadiator')) continue
      for (const { object: m, box } of meshes) for (const { object: n, box: otherBox } of others) {
        if (!box.intersectsBox(otherBox)) continue
        tree(n)
        const transform = new Matrix4().copy(m.matrixWorld).invert().multiply(n.matrixWorld)
        assert(!tree(m).intersectsGeometry(n.geometry, transform), `开场穿模 ${a}/${m.name} × ${b}/${n.name}`)
      }
    }
    if (a === 'motherboard') continue
    for (const { object, box } of meshes) {
      if (a === 'aioRadiator') assert(box.min.y >= -.0005, `冷排部件穿入桌面 ${object.name}`)
      if (box.intersectsBox(boardSpace)) {
        assert(!tree(object).intersectsBox(boardSpace, object.matrixWorld.clone().invert()), `主板桌面四周不足 20 mm 净空 ${a}/${object.name}`)
      }
    }
  }
}
