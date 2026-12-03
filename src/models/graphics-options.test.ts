import { evalCond } from '../engine/cond'
import { Box3, CurvePath, Group, Mesh, Quaternion, Raycaster, Vector3, type Object3D } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { type BuildSelection } from '../content/catalog'
import { completeState, stateForStep } from '../engine/presets'
import { firstContact, hangCableEnd, loadBuild, loadModel } from './build-fixture'
import { activeRoute, CASE_TRAY_Y_M, outletReach, plugCableSpec, routedCurves, setHangingPose } from '../scene/cable'

const axes = (node: Object3D) => node.getWorldPosition(new Vector3())
const geometry = (object: Object3D) => {
  const meshes: Mesh[] = []
  object.traverse((o) => {
    if (o instanceof Mesh && !o.userData.name?.startsWith('HANDLE_gpu.grip')) meshes.push(o)
  })
  return meshes
}
it('preserves the 5070 FE dimensions and the PULSE three slot ears, contacts and exterior support point', async () => {
  const [founders, card, bracket] = await Promise.all(
    ['gpu_rtx5070_fe', 'gpu_pulse9070xt', 'gpu_support_pulse'].map(loadModel),
  )
  const size = (object: Object3D) => new Box3().setFromObject(object, true).getSize(new Vector3())
  expect(size(founders.scene).x).toBeCloseTo(0.242, 3)
  expect(size(founders.node('Cooler face')).z).toBeCloseTo(0.04, 3)
  expect(size(card.node('Cooler face')).x).toBeCloseTo(0.32, 3)
  expect(size(card.node('Cooler face')).z).toBeCloseTo(0.0616, 3)
  expect(
    new Box3()
      .setFromObject(card.node('Bracket ear 4'), true)
      .getCenter(new Vector3())
      .distanceTo(new Box3().setFromObject(card.node('Bracket ear 2'), true).getCenter(new Vector3())),
  ).toBeCloseTo(0.04064, 4)
  expect(axes(card.node('SLOT_gpu.pcie8b')).distanceTo(axes(card.node('SLOT_gpu.pcie8')))).toBeCloseTo(0.022)
  card.node('SLOT_gpu.support').add(bracket.scene)
  card.scene.updateMatrixWorld(true)
  const rubber = new Box3().setFromObject(bracket.node('PIVOT_support.pad.Support pad'), true)
  const carrier = new Box3().setFromObject(bracket.node('HANDLE_support.pad'), true)
  expect(carrier.min.z).toBeCloseTo(rubber.max.z, 5)
  // All four corners bear on the shroud beside the outer impeller.
  for (const x of [rubber.min.x, rubber.max.x])
    for (const y of [rubber.min.y, rubber.max.y]) {
      const ray = new Raycaster(new Vector3(x, y, rubber.min.z + 0.001), new Vector3(0, 0, -1))
      const contact = ray.intersectObject(card.node('Tri-X shroud'))[0]
      expect(contact?.point.z).toBeCloseTo(rubber.min.z, 5)
    }
})
const selections: BuildSelection[] = (['am5', 'z790'] as const).flatMap((platform) =>
  (['north', 'northxl'] as const).flatMap((chassis) =>
    (['rtx5070fe', 'pulse9070xt', 'rtxpro6000'] as const).map((gpu) => ({
      platform,
      chassis,
      gpu,
      cooler: 'ba120' as const,
      psu: chassis === 'north' && gpu !== 'rtxpro6000' ? ('rm850x' as const) : ('rm1000x' as const),
    })),
  ),
)
it.each(selections)(
  '$platform / $chassis / $gpu routes every lead through the shield and clears the glass',
  async (selection) => {
    const c = buildContent(selection)
    const part = (id: string) => c.parts.find((p) => p.id === id)!
    const getPart = (id: string) => loadModel(part(id).model)
    const [chassis, board, card, psu, glass] = await Promise.all(
      ['case', 'motherboard', 'gpu', 'psu', 'glassPanel'].map(getPart),
    )
    const chassisMeshes = geometry(chassis.scene).filter((m) => /Chassis.*Folded|Shroud.roof.datum/i.test(m.name))
    const solids = [
      ...chassisMeshes,
      ...geometry(card.scene),
      board.node('ATX PCB') as Mesh,
      glass.node('HANDLE_glass.panel') as Mesh,
    ]
    chassis.node('SLOT_case.tray').add(board.scene)
    chassis.node('SLOT_case.psu').add(psu.scene)
    chassis.node('SLOT_case.side').add(glass.scene)
    board.node('SLOT_mb.pcie16_1').add(card.scene)
    const native = selection.gpu !== 'pulse9070xt'
    if (!native) {
      const support = await getPart('gpuSupport')
      solids.push(...geometry(support.scene))
      card.node('SLOT_gpu.support').add(support.scene)
    }
    for (const number of native ? [0] : [0, 1]) {
      const id = number ? 'pcieGpu2' : 'pcieGpu'
      const lead = part(id).tether!
      const [from, to] = await Promise.all([getPart(lead.host), getPart(id)])
      const socketIds = native ? ['gpu.12v2x6'] : ['gpu.pcie8', 'gpu.pcie8b']
      const state = completeState(c)
      const start = from.node(lead.node),
        end = to.node('CABLE_plug.out')
      const spec = { ...plugCableSpec(lead.lengthMm, lead.diameterMm), floorY: CASE_TRAY_Y_M }
      const mount = new Group()
      start.add(mount)
      const options = c.slots.filter((s) => part(lead.host).slotKinds.includes(s.kind))
      for (const mod of options)
        for (const rotation of [0, Math.PI]) {
          state.placements.psu.rotation = rotation === 0 ? 0 : 180
          const via = lead.route!.filter(r => evalCond(r.when, state)).map(r => chassis.node(r.node))
          psu.scene.rotation.y = rotation
          psu.node('SLOT_' + mod.id).add(from.scene)
          for (const destination of [undefined, ...socketIds]) {
            const socket = destination && card.node('SLOT_' + destination)
            if (socket) socket.add(to.scene)
            else {
              mount.add(to.scene)
              setHangingPose(
                mount,
                start,
                outletReach(start, via, spec.lengthM),
                lead.routeRest!,
                chassis.scene,
                CASE_TRAY_Y_M + (lead.tipBelowOriginMm ?? 0) / 1000,
                via.at(-1),
              )
            }
            chassis.scene.updateMatrixWorld(true)
            const approach = socket
              ? socket
                  .localToWorld(new Vector3(...c.slots.find((s) => s.id === destination)!.cableApproach!))
                  .sub(axes(socket))
                  .toArray()
              : undefined
            const path = new CurvePath<Vector3>()
            path.curves = routedCurves(
              [start, ...via, end].map((n) => axes(n).toArray()),
              spec,
              approach, undefined, selection.gpu === 'rtxpro6000' && lead.terminalMm
                ? new Vector3(0,lead.terminalMm/1000,0).applyQuaternion(end.getWorldQuaternion(new Quaternion())).toArray() : undefined,
            )
            expect(
              path.getLength() + axes(start).distanceTo(axes(from.scene)) + axes(end).distanceTo(axes(to.scene)),
            ).toBeLessThanOrEqual(spec.lengthM)
            expect(new Box3().setFromObject(to.scene, true).max.y).toBeLessThan(
              new Box3().setFromObject(glass.node('HANDLE_glass.panel'), true).min.y,
            )
            const samples = path.getSpacedPoints(175)
            for (const mesh of solids) {
              const contact = firstContact(mesh, samples, spec.radiusM)
              expect(
                contact,
                [
                  id,
                  mod.id,
                  rotation,
                  destination ?? 'loose',
                  mesh.name,
                  contact >= 0 ? samples[contact].toArray() : '',
                ].join(' '),
              ).toBe(-1)
            }
          }
        }
    }
  },
  30000,
)

// Check both the parked pickup and the seated cable against the assembled GPU, support and board.
const frontLeads = selections.flatMap((selection) => {
  const cases = []
  if (selection.chassis === 'north') {
    cases.push({
      id: 'frontFanLowerPlug',
      step: 's.frontFanHeader',
      headers: [1, 2, 3, 4].map((port) => 'mb.fan.CHA_FAN' + port),
    })
  }
  if (selection.gpu === 'pulse9070xt') {
    cases.push(
      { id: 'fpUsb3', step: 's.fpUsb3', headers: ['mb.usb3'] },
      { id: 'fpUsbc', step: 's.fpUsbc', headers: ['mb.usbc'] },
      { id: 'fpHda', step: 's.fpHda', headers: ['mb.aafp'] },
    )
  }
  return cases.map((lead) => ({ ...selection, ...lead }))
})
it.each(frontLeads)(
  '$platform / $chassis / $gpu clears the parked and connected $id',
  async (selection) => {
    const { id, step, headers } = selection
    const content = buildContent(selection)
    const state = stateForStep(content, step)
    const { node } = await loadBuild(state, content)
    const tether = content.parts.find((p) => p.id === id)!.tether!
    const outlet = node('case', tether.node),
      frame = node('case', 'PART_ROOT')
    const routes = new Map(tether.route!.map((p) => [p.part + ':' + p.node, node(p.part, p.node)]))
    const { node: plug } = await hangCableEnd(id, state, node, content)
    const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
    const solids = [...geometry(node('gpu', 'PART_ROOT')), node('motherboard', 'ATX PCB') as Mesh]
    if (state.placements.gpuSupport) solids.push(...geometry(node('gpuSupport', 'PART_ROOT')))
    for (const dest of [undefined, ...headers]) {
      const slot = dest && content.slots.find((s) => s.id === dest)
      let approach
      if (slot) {
        state.placements[id] = { slot: slot.id, rotation: 0 }
        const socket = node('motherboard', 'SLOT_' + slot.id)
        socket.add(plug('PART_ROOT'))
        plug('PART_ROOT').position.set(0, 0, 0)
        plug('PART_ROOT').rotation.set(0, 0, 0)
        frame.updateWorldMatrix(true, true)
        approach = new Vector3(...(tether.approaches?.[slot.id] ?? slot.cableApproach!))
          .applyQuaternion(socket.getWorldQuaternion(new Quaternion()))
          .applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert())
          .toArray()
      }
      const via = activeRoute(tether, state, routes)
      const points = [outlet, ...via, plug('CABLE_plug.out')].map((n) => frame.worldToLocal(axes(n)).toArray())
      const curve = new CurvePath<Vector3>()
      curve.curves = routedCurves(points, spec, approach)
      expect(curve.getLength()).toBeLessThanOrEqual(spec.lengthM)
      const path = curve.getSpacedPoints(240).map((p) => frame.localToWorld(p))
      for (const mesh of solids) {
        const index = firstContact(mesh, path, spec.radiusM)
        expect(
          index,
          [dest ?? 'loose', mesh.name, index, index >= 0 ? frame.worldToLocal(path[index].clone()).toArray() : ''].join(
            ' ',
          ),
        ).toBe(-1)
      }
    }
  },
  30000,
)

it.each(['gpu_pulse9060xt', 'gpu_pulse9070xt'])('GC01/02 aligns the latch with the backplate cutout on %s', async model => {
  const [card, plug] = await Promise.all([model, 'pcie_gpu_6p2'].map(loadModel))
  for (const id of model.includes('9070') ? ['gpu.pcie8', 'gpu.pcie8b'] : ['gpu.pcie8']) {
    const socket = card.node('SLOT_' + id)
    const catchSide = new Vector3(0, 0, 1).transformDirection(socket.matrixWorld)
    expect(catchSide.z).toBeCloseTo(-1, 5)
    let reversedCollisions = 0
    const inward = new Vector3(0, -1, 0).transformDirection(socket.matrixWorld)
    for (let col = 0; col < 4; col++) for (let row = 0; row < 2; row++) {
      const x = (col - 1.5) * .0042 + .00148, z = -((row - .5) * .0042 + .00148)
      const start = socket.localToWorld(new Vector3(x, .010, z))
      const socketWall = new Raycaster(start, inward, 0, .0015).intersectObject(card.scene, true).length > 0
      const nose = (sign: number) => new Raycaster(new Vector3(sign*x, -.001, sign*z), new Vector3(0, 1, 0),
        0, .0015).intersectObject(plug.scene, true).length > 0
      expect(nose(1)).toBe(row === 0 ? col >= 2 : col === 0)
      expect(socketWall).toBe(!nose(1))
      if (socketWall && nose(-1)) reversedCollisions++
    }
    expect(reversedCollisions).toBeGreaterThan(0)
    const origin = socket.localToWorld(new Vector3(0, .006, .008))
    expect(new Raycaster(origin, catchSide.negate(), 0, .0026).intersectObject(card.scene)[0]).toBeDefined()
  }
  if (model.includes('9070')) {
    expect(axes(card.node('SLOT_gpu.hdmi')).y).toBeCloseTo(.020, 5)
    expect(axes(card.node('SLOT_gpu.hdmi2')).y).toBeCloseTo(.043, 5)
  }
})

it.each(['pcie5_native_gpu', 'pcie5_native_psu'])('GC04/30 gives %s both sense contacts and a 30 mm straight exit', async model => {
  const data = await loadModel(model)
  const isGpu = model.endsWith('gpu')
  const name = isGpu ? 'pcieGpu' : 'pciePsu'
  const housing = data.node('HANDLE_' + name + '.body')
  const far = axes(data.node(isGpu ? 'CABLE_plug.out' : 'CABLE_pciePsu.out')).y
  const terminal = isGpu ? buildContent({gpu:'rtx5070fe', psu:'rm850x'}).parts.find(p => p.id === name)!.tether!.terminalMm! : 0
  expect((far - .012) * 1000 + terminal).toBeGreaterThanOrEqual(29.99)
  for (const x of [-.003, -.001, .001, .003]) {
    const hit = new Raycaster(new Vector3(x + .00027, -.007, .00365), new Vector3(0,1,0), 0, .004)
      .intersectObject(housing, true)[0]
    expect(!!hit).toBe(x < 0)
  }
})

it('GC03 counts seven blades on each 5070 fan and isolates bracket exhaust from the tail window', async () => {
  const card = await loadModel('gpu_rtx5070_fe')
  for (const n of [1, 2]) {
    const rotor = card.node('PIVOT_gpu.fan' + n + '.rotor')
    const normal = new Vector3(0, -1, 0).transformDirection(rotor.matrixWorld)
    const hits = Array.from({ length: 360 }, (_, d) => {
      const a = d * Math.PI / 180
      const start = rotor.localToWorld(new Vector3(.029 * Math.cos(a), .008, .029 * Math.sin(a)))
      return new Raycaster(start, normal, 0, .016).intersectObject(rotor, true).length > 0
    })
    expect(hits.filter((hit, i) => hit && !hits[(i + 359) % 360])).toHaveLength(7)
    // Probe only the backplate skin, clear of the outer frame and both motors.
    const back = new Vector3(0, 1, 0).transformDirection(rotor.matrixWorld)
    const start = rotor.localToWorld(new Vector3(.012, -.039, .010))
    expect(new Raycaster(start, back, 0, .0063).intersectObject(card.scene, true).length > 0).toBe(n === 1)
  }
})
