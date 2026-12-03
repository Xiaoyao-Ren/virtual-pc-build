import { expect, it } from 'vitest'
import { Box3, Matrix4, Mesh, type Object3D, PerspectiveCamera, Vector2, Quaternion, Raycaster, Sphere, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { buildContent } from '../content/builds'
import { completeState, stateForStep } from '../engine/presets'
import { initialDeskLeads, loadBuild, loadModel } from './build-fixture'
import { hoseEnds, hoseCurve, hoseLength, hoseRadius, limitHoseTravel } from '../scene/liquid-hose'
import { applyAction } from '../engine/apply'
import { doAction, put } from '../content/am5/cooler'
import { benchZoom, frameFor, resolveShot } from '../scene/bench-camera'
import { turnPivot } from '../scene/gesture-geometry'
import { visualMeshes, screwFaceVisibility } from '../scene/visible-surface'
import { solidMeshes } from './harness-fixture'

it.each(['am5', 'z790'] as const)('LB03/04 %s studs enter the spring nut sleeves on all four axes', async (platform) => {
  const c = buildContent({ platform, chassis: 'northxl', cooler: 'nautilus360', gpu: 'rtx5070fe', psu: 'rm850x' })
  const { node } = await loadBuild(completeState(c), c)
  const copper = node('cooler', 'PART_ROOT.Copper plate')
  const ihs = node('cpu', 'Integrated heat spreader')
  const origin = node('cooler', 'PART_ROOT')
  for (const [x, z] of [
    [0, 0],
    [-0.009, -0.009],
    [0.009, -0.009],
    [-0.009, 0.009],
    [0.009, 0.009],
  ]) {
    const below = origin.localToWorld(new Vector3(x, -0.012, z)),
      above = origin.localToWorld(new Vector3(x, 0.012, z))
    const cold = new Raycaster(below, new Vector3(0, 1, 0)).intersectObject(copper)[0]
    const lid = new Raycaster(above, new Vector3(0, -1, 0)).intersectObject(ihs)[0]
    expect(cold.point.distanceTo(lid.point), 'copper to heat spreader').toBeLessThan(0.0002)
  }
  for (let n = 1; n <= 4; n++) {
    const tip = node('aioStandoffs', 'Stud tip ' + n)
    const bore = node('cooler', 'Sleeve mouth ' + n)
    expect(tip && bore).toBeDefined()
    const local = bore.worldToLocal(tip.getWorldPosition(new Vector3()))
    expect(Math.hypot(local.x, local.z)).toBeLessThan(0.00001)
    expect(local.y).toBeGreaterThan(0.001)
    expect(local.y).toBeLessThan(0.008)
  }
})
it('LB09 PWM leaves between the swivel fittings on their side of the pump', async () => {
  const { node } = await loadModel('nautilus_360_pump')
  const wire = node('CABLE_pump.out').position
  const ends = [0, 1].map((i) => node('ROUTE_pump.hose' + i).position)
  expect(wire.x).toBeGreaterThan(0.03)
  expect(wire.z).toBeGreaterThan(Math.min(...ends.map((p) => p.z)))
  expect(wire.z).toBeLessThan(Math.max(...ends.map((p) => p.z)))
})
it('LB17 FAN1 mates parallel to the XL hub PCB', async () => {
  const { node } = await loadModel('case_north_xl')
  const slot = node('SLOT_case.frontFan.chain')
  const localUp = new Vector3(0, 1, 0).applyQuaternion(slot.quaternion)
  expect(Math.abs(localUp.y)).toBeLessThan(0.001)
})

const roofSizes = [
  ['north', 'nautilus240'],
  ['northxl', 'nautilus240'],
  ['northxl', 'nautilus360'],
] as const
it.each((['am5', 'z790'] as const).flatMap((platform) => roofSizes.map(([chassis, cooler]) => ({ platform, chassis, cooler }))))(
  'LB06 samples the populated $platform/$chassis/$cooler through the open side with the pump seated',
  async ({ platform, chassis, cooler }) => {
    const c = buildContent({ platform, chassis, cooler, gpu: 'rtx5070fe', psu: 'rm1000x' })
    let s = stateForStep(c, 's.aioRadiator')
    for (const a of [doAction('aio.uncap'), put('cooler', 'mb.cooler.tower')]) {
      const r = applyAction(c, s, a)
      if (!r.ok) throw Error(r.reason)
      s = r.state
    }
    const build = await loadBuild(s, c)
    const registry = new Map(
      [...build.models].map(([id, m]) => [id, { root: m.root, source: m.root, objects: new Set(m.nodes.values()) }]),
    )
    const hoses = hoseEnds('aioRadiator', registry)!
    const root = build.node('aioRadiator', 'PART_ROOT')
    const target = build.node('case', 'SLOT_case.radiator')
    const roof = target.getWorldPosition(new Vector3()),
      desk = root.getWorldPosition(new Vector3())
    const solids = solidMeshes(build)
    const staticParts = solids.filter((s) =>
      ['case', 'motherboard', 'cooler', 'ram1', 'ram2', 'epsCpu', 'epsCpu2', 'glassPanel', 'topPanel'].includes(s.owner),
    )
    const harness = await initialDeskLeads(c, s, build.node)
    for (const mesh of harness.flatMap((lead) => lead.meshes).filter((mesh) => /^epsCpu.* lead$/.test(mesh.name))) {
      mesh.geometry.computeBoundingBox()
      staticParts.push({
        owner: 'EPS wiring',
        mesh,
        tree: new MeshBVH(mesh.geometry),
        box: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld),
      })
    }
    const stack = solids.filter((s) => s.owner === 'aioRadiator' || /^aioFan\d$/.test(s.owner))
    const sphere = new Sphere(new Vector3(), hoseRadius)
    build.scene.attach(root)
    let crossed = false
    for (let k = 0; k <= 64; k++) {
      const t = k / 64,
        q = target.getWorldQuaternion(new Quaternion()),
        p = desk.clone().lerp(roof, t)
      root.position.copy(limitHoseTravel(hoses, p, q, new Vector3()))
      root.quaternion.copy(q)
      root.updateMatrixWorld(true)
      if (root.position.z > roof.z + 0.01 && root.position.y > roof.y + 0.095) crossed = true
      for (const solid of stack) {
        solid.box.setFromObject(solid.mesh, true)
        for (const obstacle of staticParts) {
          if (!obstacle.box.intersectsBox(solid.box)) continue
          const relative = obstacle.mesh.matrixWorld.clone().invert().multiply(solid.mesh.matrixWorld)
          expect(!!obstacle.tree.intersectsGeometry(solid.mesh.geometry, relative), k + ' stack vs ' + obstacle.mesh.name).toBe(
            false,
          )
        }
      }
      const curves = [0, 1].map((i) => {
        const a = build.node('cooler', 'ROUTE_pump.hose' + i),
          b = build.node('aioRadiator', 'ROUTE_radiator.hose' + i)
        const curve = hoseCurve(
          a.getWorldPosition(new Vector3()),
          b.getWorldPosition(new Vector3()),
          new Vector3(0, 1, 0).transformDirection(a.matrixWorld),
          new Vector3(0, 1, 0).transformDirection(b.matrixWorld),
          i,
          hoseLength(b),
        )
        expect(Math.abs(curve.getLength() - hoseLength(b)), 'length ' + k + '/' + i).toBeLessThan(0.001)
        return curve.getSpacedPoints(120)
      })
      const spacing = Math.min(...curves[0].map((a) => Math.min(...curves[1].map((b) => a.distanceTo(b)))))
      expect(spacing, 'hose spacing ' + k).toBeGreaterThan(2 * hoseRadius)
      const samples = curves.flat(),
        envelope = new Box3().setFromPoints(samples).expandByScalar(hoseRadius)
      for (const obstacle of [...staticParts, ...stack, ...solids.filter((s) => s.owner === 'aioBench')]) {
        if (!envelope.intersectsBox(obstacle.box)) continue
        const bound = obstacle.box.clone().expandByScalar(hoseRadius)
        const inverse = new Matrix4().copy(obstacle.mesh.matrixWorld).invert()
        const contact = curves.some((curve) =>
          curve.some((p) => {
            if (!bound.containsPoint(p)) return false
            if (obstacle.owner === 'cooler' && p.distanceTo(curve[0]) < 0.01) return false
            if (obstacle.owner === 'aioRadiator' && p.distanceTo(curve.at(-1)!) < 0.01) return false
            sphere.center.copy(p).applyMatrix4(inverse)
            return obstacle.tree.intersectsSphere(sphere)
          }),
        )
        expect(contact, k + ' hose vs ' + obstacle.owner + '/' + obstacle.mesh.name).toBe(false)
      }
    }
    expect(crossed).toBe(true)
    expect(root.position.distanceTo(roof)).toBeLessThan(1e-6)
  },
  60000,
)

it('LB10 seats the four-hole PWM plug to its keyed floor and rejects a half turn', async () => {
  const fan = await loadModel('fan_rs120'),
    plug = await loadModel('fan_plug_4pin')
  const branch = fan.node('HANDLE_rs120.branch'),
    slot = fan.node('SLOT_rs120.chain')
  const shell: Mesh[] = [],
    insert: Mesh[] = []
  branch.traverse((o) => {
    if (o instanceof Mesh) shell.push(o)
  })
  plug.scene.traverse((o) => {
    if (o instanceof Mesh) insert.push(o)
  })
  const detectors = shell.map((m) => ({ mesh: m, tree: new MeshBVH(m.geometry) }))
  slot.add(plug.scene)
  function interference(angle: number) {
    plug.scene.rotation.y = angle
    fan.scene.updateMatrixWorld(true)
    return detectors.some(({ mesh, tree }) =>
      insert.some((m) => tree.intersectsGeometry(m.geometry, mesh.matrixWorld.clone().invert().multiply(m.matrixWorld))),
    )
  }
  expect(interference(0)).toBe(false)
  expect(interference(Math.PI)).toBe(true)
  expect(slot.parent?.parent?.userData.name).toBe('PIVOT_rs120.branch')
  const ray = new Raycaster()
  for (const [i, hasPin] of [true, true, false, true].entries()) {
    ray.set(
      slot.localToWorld(new Vector3((i - 1.5) * 0.00254, 0.009, 0)),
      new Vector3(0, -1, 0).transformDirection(slot.matrixWorld),
    )
    ray.far = 0.005
    expect(ray.intersectObjects(shell, false).length > 0, 'pin ' + (i + 1)).toBe(hasPin)
  }
})
it('LB20/21/22 retains metal beside each real opening on the XL rails, rear and front sheet', async () => {
  const { scene, node } = await loadModel('case_north_xl')
  function hit(frame: Object3D, uv: Vector3, localDir: Vector3, range: number) {
    const ray = new Raycaster(frame.localToWorld(uv), localDir.transformDirection(frame.matrixWorld), 0, range)
    return ray.intersectObject(scene, true).length > 0
  }
  const down = () => new Vector3(0, -1, 0)
  const roof = node('SLOT_case.radiator')
  for (const x of [-0.1725, -0.0675, -0.0525, 0.0525, 0.0675, 0.1725])
    for (const z of [-0.0525, 0.0525]) {
      for (const dx of [-0.006, 0, 0.006])
        expect(hit(roof, new Vector3(x + dx, 0.01, z), down(), 0.022), 'slot ' + x + '/' + z).toBe(false)
      expect(hit(roof, new Vector3(x, 0.01, z + Math.sign(z) * 0.004), down(), 0.022), 'roof beside slot').toBe(true)
    }
  const rear = node('Rear sheet datum')
  for (const pitch of [0.105, 0.125])
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const x = 0.145 + (u * pitch) / 2,
          z = -(0.146 + (v * pitch) / 2)
        expect(hit(rear, new Vector3(x, 0.004, z), down(), 0.01), 'rear bore').toBe(false)
        expect(hit(rear, new Vector3(x + 0.005, 0.004, z), down(), 0.01), 'rear steel').toBe(true)
      }
  for (const name of ['upper', 'middle', 'lower']) {
    const frame = node('Front fan ' + name)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        expect(hit(frame, new Vector3(u * 0.0625, 0.001, v * 0.0625), down(), 0.029), 'front bore').toBe(false)
        expect(hit(frame, new Vector3(u * 0.0625 + 0.005, 0.001, v * 0.0625), down(), 0.029), 'front housing').toBe(true)
      }
  }
})
it('LB23–25 uses both XL grommet columns, three E bores and one tray datum for drive A', async () => {
  const { node, scene } = await loadModel('case_north_xl')
  const from = (x: number, row: number, y: number) => new Vector3((x - 216.75) / 1000, y / 1000, (row - 257) / 1000)
  const pierces = (x: number, row: number) => {
    const ray = new Raycaster(from(x, row, 29), new Vector3(0, -1, 0), 0, 0.006)
    return ray.intersectObject(scene, true).length === 0
  }
  for (const x of [300, 370])
    for (const row of [163, 305]) {
      expect(pierces(x, row)).toBe(true)
      expect(pierces(x + 19, row)).toBe(false)
    }
  for (const x of [79, 187]) {
    expect(pierces(x, 55)).toBe(true)
    expect(pierces(x, 66)).toBe(false)
  }
  for (const [i, row] of [83, 241, 365].entries()) {
    const hole = node('SLOT_case.hole.E' + (i + 1))
    expect(hole.getWorldPosition(new Vector3()).distanceTo(from(344, row, 26))).toBeLessThan(1e-6)
    expect(pierces(344, row)).toBe(true)
    expect(pierces(347, row)).toBe(false)
  }
  const fixed = node('Drive tray A').getWorldPosition(new Vector3())
  const active = node('SLOT_case.sataCarrier35').getWorldPosition(new Vector3())
  expect(fixed.x).toBeCloseTo(from(315, 0, 0).x, 6)
  expect(active.x - fixed.x).toBeCloseTo(0.053, 6)
})
it('LB02 leaves the middle of B open between the two pads and the four fixed bores', async () => {
  const { scene } = await loadModel('nautilus_lga1700_backplate')
  const at = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 0.01, z), new Vector3(0, -1, 0), 0, 0.023).intersectObject(scene, true)
  expect(at(0, 0)).toHaveLength(0)
  for (const z of [-0.02, 0.02]) expect(at(0, z).length).toBeGreaterThan(0)
  for (const x of [-0.039, 0.039])
    for (const z of [-0.039, 0.039]) {
      expect(at(x, z)).toHaveLength(0)
      expect(at(x + 0.0026, z).length).toBeGreaterThan(0)
    }
})

it.each([
  { platform: 'z790', chassis: 'northxl', cooler: 'nautilus360', pumpFirst: false },
  { platform: 'z790', chassis: 'northxl', cooler: 'nautilus360', pumpFirst: true },
  { platform: 'am5', chassis: 'north', cooler: 'nautilus240', pumpFirst: false },
] as const)(
  'LB06/07 exposes every roof screw past the supports on $chassis, pump first $pumpFirst',
  async ({ platform, chassis, cooler, pumpFirst }) => {
    const content = buildContent({ platform, chassis, cooler, gpu: 'rtx5070fe', psu: 'rm850x' })
    const step = content.steps.find((step) => step.id === 's.aioRadiatorScrews')!
    let state = stateForStep(content, step.id)
    if (pumpFirst) {
      for (const a of [doAction('aio.uncap'), put('cooler', 'mb.cooler.tower')]) {
        const result = applyAction(content, state, a)
        if (!result.ok) throw Error(result.reason)
        state = result.state
      }
    }
    const build = await loadBuild(state, content)
    const surfaces = [
      ...visualMeshes(build.scene),
      ...(await initialDeskLeads(content, state, build.node)).flatMap((l) => l.meshes),
    ]
    const slot = content.slots.find((s) => s.id === step.shot!.anchor)!
    const shot = resolveShot(step.shot, build.node(slot.host, 'SLOT_' + slot.id))
    for (const [width, height] of [
      [1103, 674],
      [390, 267],
    ]) {
      const frame = frameFor('case', width, height, {
        shot,
        boardOrigin: build.node('motherboard', 'PART_ROOT').getWorldPosition(new Vector3()).toArray(),
        boardInCase: true,
        towerOut: true,
        glassMounted: false,
      })
      const camera = new PerspectiveCamera(frame.fov, width / height, 0.002, 5)
      camera.position
        .setFromSphericalCoords(frame.distance, frame.alignment!.polar, frame.alignment!.azimuth)
        .add(new Vector3(...frame.target))
      camera.lookAt(...frame.target)
      camera.zoom = benchZoom(height)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      for (let i = 1; i <= (cooler === 'nautilus360' ? 12 : 8); i++) {
        const head = build.node('aioRadiator', 'HANDLE_rad.short' + i)
        const center = turnPivot(head).getWorldPosition(new Vector3()).project(camera)
        const ray = new Raycaster()
        const face = screwFaceVisibility(visualMeshes(head), surfaces, (dx, dy) => {
          ray.setFromCamera(new Vector2(center.x + (2 * dx) / width, center.y - (2 * dy) / height), camera)
          return ray
        })
        expect(face.visible, 'short screw ' + i + ' at ' + width + ': ' + face.blocked.join(', ')).toBe(9)
      }
    }
  },
)

it('LB29 reveals copper between the factory paste prints beneath a clear wraparound shell', async () => {
  const { node } = await loadModel('nautilus_360_pump')
  const cap = node('PIVOT_pump.cap'),
    compound = node('PART_ROOT.Factory thermal compound'),
    plate = node('PART_ROOT.Copper plate')
  const cover = new Box3().setFromObject(cap, true),
    copper = new Box3().setFromObject(plate, true)
  expect(cover.max.x - copper.max.x).toBeGreaterThan(0.016)
  expect(cover.min.y).toBeLessThan(copper.min.y)
  expect(cover.max.y).toBeGreaterThan(0.01)
  const transparent = visualMeshes(cap).every((mesh) => [mesh.material].flat().every((m) => m.transparent && m.opacity < 0.5))
  expect(transparent).toBe(true)
  let exposed = 0,
    printed = 0
  for (let x = -17; x <= 17; x += 2)
    for (let z = -13; z <= 13; z += 2) {
      const ray = new Raycaster(new Vector3(x / 1000, -0.005, z / 1000), new Vector3(0, 1, 0))
      const first = ray.intersectObjects([compound, plate], true)[0]
      if (first.object === compound) printed++
      if (first.object === plate) exposed++
    }
  expect(printed).toBeGreaterThan(15)
  expect(exposed).toBeGreaterThan(printed)
})
it('LB30 the RS120 has nine blades and its frame arrow points toward the radiator', async () => {
  const { node } = await loadModel('fan_rs120')
  const rotor = node('PIVOT_rs120.rotor'),
    plane = node('Airflow arrow plane')
  const blade = Array.from({ length: 360 }, (_, i) => {
    const angle = (i * Math.PI) / 180
    const ray = new Raycaster(
      rotor.localToWorld(new Vector3(0.044 * Math.cos(angle), 0.02, 0.044 * Math.sin(angle))),
      new Vector3(0, -1, 0),
    )
    return ray.intersectObject(rotor, true).length > 0
  })
  expect(blade.filter((v, i) => v && !blade[(i + 359) % 360]).length).toBe(9)
  const nearArrow = (x: number, h: number) =>
    new Raycaster(
      plane.localToWorld(new Vector3(x, 0.001, -h)),
      new Vector3(0, -1, 0).transformDirection(plane.matrixWorld),
      0,
      0.002,
    ).intersectObject(plane, true).length > 0
  expect(nearArrow(0, 0.015)).toBe(true)
  expect(nearArrow(0.002, 0.015)).toBe(false)
  expect(nearArrow(0.002, 0.009)).toBe(true)
  expect(plane.localToWorld(new Vector3(0, 0, -0.005)).y).toBeLessThan(plane.localToWorld(new Vector3(0, 0, -0.02)).y)
})
