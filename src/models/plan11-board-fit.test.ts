import { Box3, Mesh, Object3D, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { loadModel } from './build-fixture'

const up = new Vector3(0, 1, 0), down = new Vector3(0, -1, 0)
function surface(part: Object3D, origin: Vector3, direction = down) {
  return new Raycaster(origin, direction).intersectObject(part, false)[0]?.point
}
const position = (part: Object3D) => part.getWorldPosition(new Vector3())

it.each(['motherboard_am5_atx', 'motherboard_z790_atx'])('%s puts every DIMM key toward the fixed end, with the long contact bank at the latch', async name => {
  const board = await loadModel(name)
  const contacts = board.node('PART_ROOT.Plated contacts') as Mesh
  const vertices = contacts.geometry.getAttribute('position')
  for (const slot of ['A1', 'A2', 'B1', 'B2']) {
    const seat = position(board.node('SLOT_mb.dimm.' + slot))
    expect(position(board.node('PIVOT_mb.dimm.' + slot + '.latchOpen')).z).toBeLessThan(seat.z)
    const rib = board.node('PART_ROOT.Alternate DIMM bank')
    const hit = (z: number) => surface(rib, seat.clone().add(new Vector3(0, .012, z)))?.y ?? 0
    expect(hit(.001425)).toBeGreaterThan(seat.y + .003)
    expect(hit(-.001425)).toBeLessThanOrEqual(seat.y + .00001)
    const rows = new Set<number>()
    for (let i = 0; i < vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(contacts.matrixWorld).sub(seat)
      if (Math.abs(p.x - .00085) < .00001 && Math.abs(p.y - .00003) < .00001 && Math.abs(p.z) < .065)
        rows.add(Math.round(p.z * 1e6))
    }
    // Each flat contact has two distinct Z coordinates.
    expect([...rows].filter(z => z < 1425)).toHaveLength(150)
    expect([...rows].filter(z => z > 1425)).toHaveLength(138)
  }
})

it.each(['dimm_ddr5', 'dimm_fury_16', 'dimm_fury_32'])('%s admits the slot rib only in the installed orientation and matches its readable face', async name => {
  const { node, scene } = await loadModel(name)
  const pcb = node('HANDLE_dimm.body')
  // Local +X points to the active latch. The rib occupies a 1.14 mm strip.
  for (const dx of [-.00052, 0, .00052]) {
    const probe = (x: number) => surface(pcb, new Vector3(x + dx, .002, .01), new Vector3(0, 0, -1))
    expect(probe(-.001425)).toBeUndefined()
    expect(probe(.001425)).toBeDefined() // rotated through 180° this copper-edge material hits the rib
  }
  const fury = name !== 'dimm_ddr5'
  const textMaterial = fury ? 'Silver lettering' : 'Light screen print'
  let front = 0, back = 0
  scene.traverse(object => {
    if (!(object instanceof Mesh) || object.material.name !== textMaterial) return
    const vertices = object.geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(object.matrixWorld)
      if (p.z > 0) front++
      else back++
    }
  })
  // Gold edge down: FURY lettering sees the notch on its left. The KVR
  // eight-package face (under the generic DDR5 legend) sees it on its right.
  expect(fury ? front : back).toBeGreaterThan(100)
})

it.each(['cpu_i5_14400f', 'cpu_i7_14700k'])('%s seats over both aligned columns of ILM keys and fouls them at 180 degrees', async cpu => {
  const [board, chip] = await Promise.all([loadModel('motherboard_z790_atx'), loadModel(cpu)])
  const seat = position(board.node('SLOT_mb.cpuSocket'))
  const keys = board.node('PART_ROOT.Connector resin')
  const pcb = chip.node('PART_ROOT.Organic package substrate')
  for (const z of [-.0221, .0221]) {
    for (const x of [-.006, .011]) {
      expect(surface(keys, seat.clone().add(new Vector3(x, .003, z)))!.y).toBeGreaterThan(seat.y + .0007)
      expect(surface(pcb, new Vector3(x, .003, z))).toBeUndefined()
      expect(surface(pcb, new Vector3(-x, .003, -z))).toBeDefined()
    }
  }
})

it('locates the Z790 LED lenses, Q-Release press surface and bare M.2_2 fixing points from the component side', async () => {
  const { node } = await loadModel('motherboard_z790_atx')
  const lights = ['CPU', 'DRAM', 'VGA', 'BOOT'].map(id => position(node('LED_mb.qled.' + id)))
  const latch = position(node('PIVOT_mb.dimm.B2.latchOpen'))
  const opt = position(node('SLOT_mb.fan.CPU_OPT'))
  for (const [i, lamp] of lights.entries()) {
    expect(lamp.z).toBeLessThan(latch.z)
    expect(lamp.z).toBeCloseTo(lights[0].z, 5)
    expect(lamp.x).toBeLessThan(opt.x)
    if (i) expect(lamp.x).toBeGreaterThan(lights[i-1].x)
  }
  const button = new Box3().setFromObject(node('HANDLE_mb.pcieRelease'), true)
  expect(button.min.x).toBeGreaterThan(latch.x + .003)
  expect(button.max.x).toBeLessThan(position(node('SLOT_mb.usb3')).x)
  expect(button.max.z - button.min.z).toBeGreaterThan(.01)
  // The three exposed standoff rings present metal on either side of a through-bore.
  const steel = node('PART_ROOT.Stamped steel')
  for (const length of [42, 60, 80]) {
    const x = (165 - length - 122) / 1000, z = (236 - 152.5) / 1000
    expect(surface(steel, new Vector3(x + .002, .02, z))!.y).toBeGreaterThan(.003)
    expect((surface(steel, new Vector3(x, .02, z))?.y ?? 0)).toBeLessThan(.003)
  }
})

it.each(['motherboard_z790_atx', 'motherboard_am5_atx'])('%s retains its own mounting-hole pattern and LED layout', async name => {
  const { node } = await loadModel(name)
  const intel = name.includes('z790')
  const pcb = node('ATX PCB')
  const seat = position(node('SLOT_mb.cpuSocket'))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const hole = (x: number, z: number) => surface(pcb, seat.clone().add(new Vector3(sx * x / 1000, .01, sz * z / 1000)))
    if (intel) {
      expect(hole(39, 39)).toBeUndefined()
      expect(hole(36.4, 36.4)).toBeUndefined() // inward lip of the second hole
      expect(hole(34, 34)).toBeDefined()
    } else {
      expect(hole(27, 45)).toBeUndefined()
      expect(hole(24.6, 42.6)).toBeDefined()
    }
  }
  if (!intel) {
    for (const [i, id] of ['CPU', 'DRAM', 'VGA', 'BOOT'].entries()) {
      const lamp = position(node('LED_mb.qled.' + id))
      expect(lamp.x).toBeCloseTo(.1171, 5)
      expect(lamp.z).toBeCloseTo((20 + i * 2.3 - 152.5) / 1000, 5)
    }
  }
})

it('gives D a connected Intel opening and a separate AMD hole, and threads the E axes into the four C sliders', async () => {
  const [bar, plate] = await Promise.all([loadModel('ba120_lga1700_bracket'), loadModel('ba120_lga1700_backplate')])
  const body = bar.node('HANDLE_bracket.body')
  for (const s of [-1, 1]) {
    const at = (x: number, z: number) => surface(body, new Vector3(x / 1000, .004, s * z / 1000))
    expect(at(0, 39)).toBeUndefined()
    expect(at(-.75, 38.25)).toBeUndefined()
    expect(at(-2.6, 36.4)).toBeUndefined()
    expect(at(-6, 42)).toBeDefined()
    expect(at(-12, 45)).toBeUndefined()
    for (const x of [-.039, .039]) {
      const hole = (dx: number) => new Raycaster(new Vector3(x + dx, .008, s * .039), down).intersectObject(plate.scene)
      expect(hole(0)).toHaveLength(0)
      expect(hole(.0018).length).toBeGreaterThan(0)
    }
  }
})

it('opens the Intel rod sleeve across the whole gripping length for sideways removal', async () => {
  const { node } = await loadModel('motherboard_z790_atx')
  const sleeve = node('HANDLE_mb.socket.leverSleeve')
  for (const y of [-.01, 0, .01]) {
    const pivot = node('PIVOT_mb.socket.leverSleeve')
    const center = pivot.localToWorld(new Vector3(0, 0, y))
    const towards = (local: Vector3) => local.transformDirection(pivot.matrixWorld)
    for (const radial of [-.00092, 0, .00092]) {
      const edge = center.clone().addScaledVector(towards(up.clone()), radial)
      expect(surface(sleeve, edge, towards(new Vector3(1, 0, 0)))).toBeUndefined()
    }
    expect(surface(sleeve, center, towards(up.clone()))).toBeDefined()
  }
})

it.each(['cpu_i5_14400f', 'cpu_i7_14700k'])('%s marks pin one on both substrate and lid at the lower left', async name => {
  const { node } = await loadModel(name)
  const mark = surface(node('PART_ROOT.Laser etching'), new Vector3(-.0105, .008, .0145))
  expect(mark?.y).toBeCloseTo(.004258, 5)
  const corner = surface(node('PART_ROOT.Gold land finish'), new Vector3(-.0178, .008, .0214))
  expect(corner?.y).toBeCloseTo(.00113, 5)
})

it.each([16, 32])('keeps the FURY %i GB brand face free of capacity text and preserves its chip population', async gb => {
  const { scene } = await loadModel('dimm_fury_' + gb)
  const chipRows = [new Set<number>(), new Set<number>()]
  let capacityInk = 0
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    const material = object.material.name
    if (!['DRAM package', 'Silver lettering'].includes(material)) return
    const vertices = object.geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const v = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(object.matrixWorld)
      if (material === 'DRAM package') {
        const centers = [-57, -45, -33, -21, 21, 33, 45, 57]
        chipRows[v.z < 0 ? 0 : 1].add(centers.reduce((a, b) => Math.abs(b-v.x*1000) < Math.abs(a-v.x*1000) ? b : a))
      } else if (v.z > 0 && v.x > .04 && v.y < .011) capacityInk++
    }
  })
  expect(capacityInk).toBe(0)
  expect(chipRows.map(row => row.size)).toEqual([8, gb === 32 ? 8 : 0])
})
