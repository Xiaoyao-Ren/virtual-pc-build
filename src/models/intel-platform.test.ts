import { Box3, Mesh, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { stateForStep } from '../engine/presets'
import { loadBuild, loadModel } from './build-fixture'

const flagship = buildContent({ platform: 'z790', gpu: 'rtx5090fe', psu: 'rm1000x' })

it('seats the rectangular LGA1700 package at the pump contact plane and puts the 2280 post right of the M.2 mouth', async () => {
  const { node } = await loadModel('motherboard_z790_atx')
  const chip = await loadModel('cpu_i7_14700k')
  const seat = node('SLOT_mb.cpuSocket')
  seat.add(chip.scene)
  seat.updateWorldMatrix(true, true)
  const top = new Box3().setFromObject(chip.node('Integrated heat spreader')).max.y
  const world = (name: string) => node(name).getWorldPosition(new Vector3())
  expect(world('SLOT_mb.cooler.tower').y).toBeCloseTo(top, 5)
  const outline = new Box3().setFromObject(chip.scene).getSize(new Vector3())
  expect(outline.x).toBeCloseTo(0.0375, 5)
  expect(outline.z).toBeCloseTo(0.045, 5)
  const desk = node('PIVOT_mb.m2_1.heatsink').userData.desk
  const parked = flagship.poses.find(p => p.node === 'PIVOT_mb.m2_1.heatsink')!.rules[0].pose
  expect(parked.pos?.[2]).toBeCloseTo(desk.pos[2], 5)
  expect(parked.pos?.[0]).toBeCloseTo(desk.pos[0], 5)
  const connector = world('SLOT_mb.m2_1')
  expect(world('PIVOT_mb.m2_1.latch').x - connector.x).toBeCloseTo(0.08, 5)
  expect(world('SLOT_mb.atx12v1').x - world('SLOT_mb.atx12v2').x).toBeCloseTo(0.02, 5)
})

it('leaves the C screw accessible beside the stacked rear audio jacks from the guided tightening position', async () => {
  const state = stateForStep(flagship, 's.mbScrewsTighten')
  const { node } = await loadBuild(state, flagship)
  const head = node('mbScrews', 'HANDLE_mbScrew.C')
  const target = head.parent!.getWorldPosition(new Vector3())
  // Settled desktop eight-screw framing in the XL. Check visibility through
  // the actual exported geometry as well as the vertical screwdriver access.
  const above = target.clone().add(new Vector3(0, 1, 0))
  for (const eye of [above, new Vector3(-0.47099, 1.551495, -0.767603)]) {
    const cast = new Raycaster(eye, target.clone().sub(eye).normalize())
    const first = cast.intersectObject(node('motherboard', 'PART_ROOT')).find((hit) => hit.object instanceof Mesh)
    const screw = cast.intersectObject(head)[0]
    expect(screw).toBeDefined()
    expect(first?.object, first?.object.name).toBe(screw.object)
  }
})
