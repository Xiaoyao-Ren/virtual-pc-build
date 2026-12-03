import { Box3, Group, Mesh, Object3D, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { defaultSelection, flagshipSelection, type BuildSelection } from '../content/catalog'
import { evalCond } from '../engine/cond'
import { completeState } from '../engine/presets'
import { outletReach, plugCableSpec, setHangingPose } from '../scene/cable'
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
        const outlet = node(tether.host, tether.node)
        const via = tether
          .route!.filter((p) => evalCond(p.when, { ...state, placements }))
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
            outletReach(outlet, via, spec.lengthM, (tether.departureMm ?? 0) / 1000),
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
        const { path } = new CableShape().read([...points, exit], spec, guide, tether.departureMm)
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
