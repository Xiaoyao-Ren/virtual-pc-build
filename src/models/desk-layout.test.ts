import { Box3, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { createInitialState } from '../engine/apply'
import { stateForStep } from '../engine/presets'
import { bindPose } from '../scene/pose-node'
import { visualMeshes } from '../scene/visible-surface'
import { loadBuild } from './build-fixture'

it.each(['north', 'northxl'] as const)('supports the Z790 by its PCB edge, clear of the desk and ports in %s', async chassis => {
  const content = buildContent({ platform: 'z790', chassis, cooler: 'nautilus240', gpu: 'rtx5070fe', psu: 'rm850x' })
  const { node } = await loadBuild(stateForStep(content, 's.aioBackplate'), content)
  const board = node('motherboard', 'PART_ROOT'), stand = node('aioBench', 'PART_ROOT')
  const pad = stand.children.find(o => o instanceof Mesh) as Mesh
  const tree = new MeshBVH(pad.geometry), contacts: string[] = []
  for (const solid of visualMeshes(board)) {
    const relative = new Matrix4().copy(pad.matrixWorld).invert().multiply(solid.matrixWorld)
    if (tree.intersectsGeometry(solid.geometry, relative)) contacts.push(solid.userData.name ?? solid.name)
  }
  expect(contacts).toContain('ATX PCB')
  expect(contacts.filter(name => name !== 'ATX PCB' && !name.startsWith('HANDLE_mb.grip'))).toEqual([])
  expect(new Box3().setFromObject(board, true).min.y).toBeGreaterThan(.002)
})

it.each(['am5', 'z790'] as const)('%s cover arrows follow the real transfer and lift well above the XL rim', async platform => {
  const content = buildContent({ platform, chassis: 'northxl', cooler: 'ba120', gpu: 'rtx5070fe', psu: 'rm850x' })
  const { node } = await loadBuild(stateForStep(content, 's.mbScrewsTighten'), content)
  const board = node('motherboard', 'PART_ROOT'), home = node('bench', 'SLOT_desk.board')
  const roof = node('topPanel', 'PART_ROOT'), roofBox = new Box3()
  for (const solid of visualMeshes(roof)) roofBox.expandByObject(solid, true)
  // The closed side seats at the open case rim. Its mounting datum is present even when its panel is parked.
  const rimHeight = Math.max(roofBox.max.y, node('case', 'SLOT_case.side').getWorldPosition(new Vector3()).y)

  for (const suffix of ['lift', 'return']) {
    const stage = content.gestures.find(s => s.id === 'm2.heatsink.' + suffix + '.inCase')!
    const track = stage.live[0], pivot = node('motherboard', track.node), handle = node('motherboard', stage.handle)
    const pose = bindPose(pivot, { root: board, homeWorld: home.matrixWorld })
    pose.setTarget(track.from, true)
    const from = handle.getWorldPosition(new Vector3())
    const axis = new Vector3(...stage.axis).applyQuaternion(handle.getWorldQuaternion(new Quaternion()))
    for (const waypoint of track.via!) {
      pose.setTarget(waypoint, true)
      pivot.updateWorldMatrix(true, true)
      const metal = new Box3().setFromObject(handle, true)
      expect(metal.min.y - rimHeight).toBeGreaterThan(.020)
    }
    pose.setTarget(track.to, true)
    expect(axis.dot(handle.getWorldPosition(new Vector3()).sub(from).normalize())).toBeGreaterThan(.998)
    pose.setTarget({}, true)
  }
})

it.each(['north', 'northxl'] as const)('leaves separate parking spaces for all removable panels, drive tray and radiator in %s', async chassis => {
  const content = buildContent({ platform: 'am5', chassis, cooler: chassis === 'north' ? 'nautilus240' : 'nautilus360',
    storage: 'nm790-dm008', gpu: 'rtx5070fe', psu: 'rm850x' })
  const state = createInitialState(content)
  for (const [part, slot] of [['glassPanel', 'bench.glassDesk'], ['sataSteel', 'bench.sataSteel'],
    ['topPanel', 'case.topDesk'], ['sataCarrier', 'bench.sataTray']]) state.placements[part] = { slot, rotation: 0 }
  const { node } = await loadBuild(state, content)
  const bounds = ['motherboard', 'glassPanel', 'sataSteel', 'topPanel', 'sataCarrier', 'aioRadiator', 'psu'].map(part => {
    const box = new Box3()
    for (const solid of visualMeshes(node(part, 'PART_ROOT'))) box.expandByObject(solid, true)
    return {part, box}
  })
  for (const [i, item] of bounds.entries()) for (const other of bounds.slice(i + 1)) {
    expect(item.box.clone().expandByScalar(.020).intersectsBox(other.box), item.part + ' and ' + other.part).toBe(false)
  }
})
