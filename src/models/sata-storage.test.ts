import { Box3, Group, Mesh, Object3D, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { defaultSelection, flagshipSelection, type BuildSelection } from '../content/catalog'
import { evalCond } from '../engine/cond'
import { completeState } from '../engine/presets'
import { activeDepartureMm, outletReach, plugCableSpec, setHangingPose } from '../scene/cable'
import { CableShape } from '../scene/cable-shape'
import { firstContact, loadBuild, loadModel } from './build-fixture'

const position = (node: Object3D) => node.getWorldPosition(new Vector3())

it.each([
  ['sata_870_evo', 69.85, 100, 6.8],
  ['sata_st1000lm048', 69.85, 100.35, 7],
  ['sata_st2000dm008', 101.6, 146.99, 20.17],
] as const)(
  'matches %s published outline and keeps its keyed plugs distinct',
  async (model, width, length, height) => {
    const drive = await loadModel(model)
    const box = new Box3().setFromObject(drive.scene, true),
      size = box.getSize(new Vector3()).multiplyScalar(1000)
    expect(size.x).toBeCloseTo(width, 1)
    expect(size.z).toBeCloseTo(length, 1)
    expect(Math.abs(size.y - height)).toBeLessThan(0.35)
    const data = drive.node('SLOT_drive.data7'),
      power = drive.node('SLOT_drive.power15')
    expect(position(data).distanceTo(position(power))).toBeCloseTo(0.0212, 5)
    for (const [port, pins] of [[data, 7], [power, 15]] as const) {
      const normal = new Vector3(0, 1, 0).transformDirection(port.matrixWorld)
      for (let i = 0; i < pins; i++) {
        const origin = port.localToWorld(new Vector3((i - (pins - 1) / 2) * .00127, .003, .00135))
        const hit = new Raycaster(origin, normal.clone().negate()).intersectObject(drive.scene, true)[0]
        expect(hit.distance).toBeCloseTo(.003265, 5)
        expect(hit.object.name).toMatch(/SATA_contacts/i)
      }
    }
    const [thin, wide] = await Promise.all(['sata_data', 'sata_power15'].map(loadModel))
    data.add(thin.scene)
    power.add(wide.scene)
    drive.scene.updateMatrixWorld(true)
    const bounds = (node: Object3D) => new Box3().setFromObject(node, true)
    expect(bounds(thin.scene).intersectsBox(bounds(wide.scene))).toBe(false)
    expect(position(thin.node('CABLE_plug.out')).distanceTo(position(data))).toBeCloseTo(0.0108, 5)
  },
)

it.each(['motherboard_am5_atx', 'motherboard_z790_atx'])(
  'exposes four hollow, correctly oriented SATA6G sockets on %s',
  async (model) => {
    const board = await loadModel(model)
    for (let id = 1; id <= 4; id++) {
      const socket = board.node('SLOT_mb.sata' + id)
      const normal = new Vector3(0, 1, 0).transformDirection(socket.matrixWorld)
      const up = model.includes('z790') && id >= 3
      expect(normal.dot(up ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0))).toBeCloseTo(1, 5)
      // The mouth has solid end walls outside the plug shroud. The actual keyed
      // cavity has free space on both sides of the contact blade.
      const hit = (x: number) => {
        const ray = new Raycaster(socket.localToWorld(new Vector3(x, 0.003, 0)), normal.clone().negate(), 0, 0.0054)
        return ray.intersectObject(socket, true).length > 0
      }
      const intoMouth = (x: number, z: number) => new Raycaster(
        socket.localToWorld(new Vector3(x, 0.003, z)), normal.clone().negate(), 0, 0.012,
      ).intersectObject(board.scene, true)[0]
      const rear = intoMouth(-0.0064, 0)
      expect(rear.distance).toBeCloseTo(0.009275, 4)
      for (let pin = -3; pin <= 3; pin++) {
        const tip = intoMouth(pin * 0.00127, 0.00135)
        expect(tip.distance).toBeCloseTo(0.003265, 5)
        expect((tip.object as Mesh).name).toMatch(/contact|plated/i)
      }
      for (const side of [-1, 1]) {
        expect(hit(side * 0.00745)).toBe(true)
        expect(hit(side * 0.0064)).toBe(false)
      }
    }
  },
)

const builds: BuildSelection[] = [
  { ...defaultSelection, storage: 'evo870' },
  { ...defaultSelection, storage: 'dm008' },
  { ...flagshipSelection, storage: 'nm790-lm048' },
  { ...flagshipSelection, storage: 'nm790-dm008' },
]
it.each(builds)(
  'routes each $storage cable inside its $platform case and reaches all supported SATA ports',
  async (selection) => {
    const content = buildContent(selection),
      state = completeState(content)
    const { node } = await loadBuild(state, content)
    const frame = node('case', 'PIVOT_case.storageStand'),
      panel = node('sataSteel', 'HANDLE_steel.body') as Mesh
    const barriers = [
      node('case', 'Chassis.Folded steel'),
      node('case', 'Shroud roof datum.' + (selection.platform === 'z790' ? 'Satin white panels' : 'Charcoal panels')),
      node('motherboard', 'ATX PCB'),
      node('sataCarrier', 'HANDLE_carrier.body'),
      node('sataDisk', 'HANDLE_drive.body'),
      node('psu', 'PART_ROOT.Anthracite powder coat'),
      node('psu', 'Modular panel.Anthracite powder coat'),
      node('gpu', 'PART_ROOT'),
    ].flatMap((obj) => {
      const meshes: Mesh[] = []
      obj.traverse((child) => {
        if (child instanceof Mesh && !child.name.startsWith('HANDLE_gpu')) meshes.push(child)
      })
      return meshes
    })
    const collisions: string[] = []
    // The removable side is the case frame's Y=0 skin in its laid-down pose.
    for (const id of ['sataDiskData', 'sataDiskPower', 'sataBoard', 'sataModular']) {
      const part = content.parts.find((p) => p.id === id)!,
        tether = part.tether!
      const plug = node(id, 'PART_ROOT'),
        exit = node(id, 'CABLE_plug.out')
      const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: 0.001 }
      for (const slot of [...content.slots.filter((s) => s.acceptsPart === id), undefined]) {
        const location = slot?.id ?? 'loose'
        const placements = { ...state.placements }
        if (slot) placements[id] = { ...placements[id], slot: slot.id }
        else delete placements[id]
        const configured = { ...state, placements }
        const departureMm = activeDepartureMm(tether, configured)
        const outlet = node(tether.host, tether.node)
        const via = tether
          .route!.filter((p) => evalCond(p.when, configured))
          .map((p) => node(p.part, p.node))
        const points = [outlet, ...via]
        let guide
        if (slot) {
          const socket = node(slot.host, 'SLOT_' + slot.id)
          socket.add(plug)
          socket.updateWorldMatrix(true, true)
          guide = { socket, offset: slot.cableApproach! }
        } else {
          const mount = new Group()
          outlet.add(mount)
          mount.add(plug)
          setHangingPose(
            mount,
            outlet,
            outletReach(outlet, via, spec.lengthM, departureMm / 1000),
            tether.routeRest!,
            frame,
            spec.floorY,
            via.at(-1),
          )
          mount.updateWorldMatrix(true, true)
          const loose = new Box3().setFromObject(plug, true)
          expect(loose.min.y, id + ' loose plug clears inside of closed steel side').toBeGreaterThan(
            new Box3().setFromObject(panel, true).min.y + 0.001,
          )
        }
        const { path } = new CableShape().read([...points, exit], spec, guide, departureMm)
        const rigidHead = position(exit).distanceTo(position(plug))
        expect(path!.getLength() + rigidHead, id + ' → ' + location).toBeLessThanOrEqual(spec.lengthM)
        const wire = path!.getSpacedPoints(140).map((p) => frame.localToWorld(p))
        for (const barrier of barriers) {
          const index = firstContact(barrier, wire, spec.radiusM)
          if (index >= 0)
            collisions.push(
              [
                id,
                location,
                barrier.name,
                index,
                ...frame
                  .worldToLocal(wire[index].clone())
                  .toArray()
                  .map((s) => Math.round(s * 1000)),
              ].join(' '),
            )
        }
        expect(firstContact(panel, wire, spec.radiusM), id + ' crosses closed panel at ' + location).toBe(-1)
      }
    }
    expect(collisions).toEqual([])
  },
)

it.each(['sata_870_evo','sata_st1000lm048','sata_st2000dm008'])('GC14/15 locates the paired inward L keys on %s', async model => {
  const drive = await loadModel(model)
  const data = drive.node('SLOT_drive.data7'), power = drive.node('SLOT_drive.power15')
  const center = (position(data).x - .0054 + position(power).x + .0108) / 2
  expect(center).toBeCloseTo(model.includes('dm008') ? .02068 : .00480, 5)
  for (const [port, x] of [[data,.0048], [power,-.0101]] as const) {
    const axis = new Vector3(0,-1,0).transformDirection(port.matrixWorld)
    const hit = (at: number) => new Raycaster(port.localToWorld(new Vector3(at,.002,-.0009)), axis,0,.003)
      .intersectObject(drive.scene,true).length > 0
    expect(hit(x)).toBe(true)
    expect(hit(-x)).toBe(false)
  }
})

it('IA-01 turns only the two top-entry Z790 plugs toward the left folded end', async () => {
  const board = await loadModel('motherboard_z790_atx')
  for (const n of [3,4]) {
    const slot = board.node('SLOT_mb.sata'+n)
    const center = position(slot)
    const tongueAt = (x: number) => new Raycaster(center.clone().add(new Vector3(x, .002, .0009)),
      new Vector3(0, -1, 0), 0, .003).intersectObject(board.scene, true).length > 0
    expect(tongueAt(-.0048)).toBe(true)
    expect(tongueAt(.0048)).toBe(false)
    expect(new Vector3(1,0,0).transformDirection(slot.matrixWorld).x).toBeCloseTo(-1, 5)
  }
})

it('GC17/18 places the rear thumb head and vertical A-bay lock on their locating ears', async () => {
  const [chassis, plate, tray] = await Promise.all(['case_north','sata_tray25','sata_tray35'].map(loadModel))
  chassis.node('SLOT_case.sataCarrier25').add(plate.scene)
  chassis.node('SLOT_case.sataCarrier35').add(tray.scene)
  chassis.scene.updateMatrixWorld(true)
  const floorLock = tray.node('PIVOT_carrier.lock')
  expect(tray.scene.worldToLocal(position(floorLock)).y).toBeCloseTo(-.0038, 5)
  expect(position(plate.node('HANDLE_carrier.lock')).x).toBeLessThan(position(plate.scene).x)
  expect(new Vector3(0,1,0).transformDirection(tray.node('PIVOT_carrier.lock').matrixWorld).z).toBeCloseTo(-1,5)
})

it('GC19/20 seats all four shouldered screws inside real DM008 side bores within the 3.56 mm limit', async () => {
  const [tray, drive] = await Promise.all(['sata_tray35','sata_st2000dm008'].map(loadModel))
  tray.node('SLOT_carrier.drive').add(drive.scene)
  tray.scene.updateMatrixWorld(true)
  for (const n of [1,2,3,4]) {
    const head = tray.node('HANDLE_carrier.fix'+n)
    const side = position(head).x > 0 ? 1 : -1
    const tip = new Box3().setFromObject(head,true)
    const engagement = .0508 - (side > 0 ? tip.min.x : -tip.max.x)
    expect(engagement).toBeGreaterThan(.002)
    expect(engagement).toBeLessThanOrEqual(.00356)
    const hit = new Raycaster(position(head),new Vector3(-side,0,0)).intersectObject(drive.scene,true)[0]
    expect(side * hit.point.x).toBeLessThan(.0508-engagement)
  }
})

// Probe both extruded mating faces along their common axis. At a sample point,
// a nose and a wall occupying the insertion zone represent a physical collision.
const insertionRay = (root: Object3D, datum: Object3D, x: number, z: number, start: number, end: number) => {
  const origin = datum.localToWorld(new Vector3(x, start, z))
  const axis = new Vector3(0, Math.sign(end - start), 0).transformDirection(datum.matrixWorld)
  return new Raycaster(origin, axis, 0, Math.abs(end - start)).intersectObject(root, true).length > 0
}

it('GC14 accepts the matching SATA shell and rejects reversal, one-pitch offset and swapped widths', async () => {
  const [drive, narrow, wide] = await Promise.all(['sata_870_evo', 'sata_data', 'sata_power15'].map(loadModel))
  for (const [id, match, other] of [['data7',narrow,wide],['power15',wide,narrow]] as const) {
    const port = drive.node('SLOT_drive.' + id)
    for (const [plug, angle, shift, expected] of [[match,0,0,false],[match,Math.PI,0,true],
      [match,0,.00127,true],[other,0,0,true]] as const) {
      let collision = false
      for (let x=-.01035; x<.0106 && !collision; x+=.00030) for (let z=-.00141; z<.00151 && !collision; z+=.00028) {
        const sign = angle === 0 ? 1 : -1
        collision = insertionRay(port, port, x, z, .001, -.002) &&
          insertionRay(plug.scene, plug.scene, (x-shift)*sign, z*sign, -.003, -.0002)
      }
      expect(collision, id+' / '+angle+' / '+shift+' / '+(plug===match)).toBe(expected)
    }
  }
})

it.each(['psu_rm850x','psu_rm1000x'])('GC16 fits all six separate Type 4 noses on %s and stops a reversed plug', async model => {
  const [psu,plug] = await Promise.all([model,'sata_psu6'].map(loadModel))
  const port = psu.node('SLOT_psu.sata1')
  const body = psu.node('Modular panel')
  for (const sign of [1,-1]) {
    let collision = false
    // Sample every cell around all four edges as well as the two inter-column ribs.
    for (let x=-.00605; x<.00625 && !collision; x+=.00024) for(let z=-.00358; z<.00365 && !collision; z+=.00024) {
      if (!insertionRay(plug.scene, plug.scene, x*sign, z*sign, -.008, -.006)) continue
      collision = insertionRay(body,port,x,z,.001,-.0077)
    }
    expect(collision).toBe(sign === -1)
  }
})

it('GC21 passes each rubber lip through the wide opening and captures its groove in the narrow end', async () => {
  const [tray, pad] = await Promise.all(['sata_tray35', 'sata_grommet'].map(loadModel))
  const slot = tray.node('SLOT_carrier.pad3')
  const center = position(slot)
  // At the same 5 mm radius the flange retains the 6.2 mm lip in the seat,
  // but clears it at the loading opening 9 mm toward the drive connectors.
  const steel = (dz: number, height: number) => {
    const start = center.clone().add(new Vector3(.004, height, dz))
    return new Raycaster(start, new Vector3(-1,0,0), 0, .005).intersectObject(tray.scene,true).length > 0
  }
  expect(steel(0, .005)).toBe(true)
  expect(steel(-.009, .0061)).toBe(false)
  expect(steel(-.0045, .0041)).toBe(false)
  const rubber = (y: number) => new Raycaster(new Vector3(.008, y, 0), new Vector3(-1,0,0), 0, .003)
    .intersectObject(pad.scene, true).length > 0
  expect([rubber(-.001), rubber(0), rubber(.001)]).toEqual([true, false, true])
})
