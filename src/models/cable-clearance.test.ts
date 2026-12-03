import { Box3, CurvePath, Mesh, type Object3D, Quaternion, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { am5Content as c } from '../content/am5'
import { buildContent } from '../content/builds'
import { defaultSelection, type BuildSelection } from '../content/catalog'
import { doAction, put } from '../content/am5/cooler'
import { completeState, demoState } from '../engine/presets'
import type { Action, Rotation } from '../engine/types'
import { activeDepartureMm, activeRoute, CASE_TRAY_Y_M, freeLength, outletReach, plugCableSpec, routedCurves } from '../scene/cable'
import { dragPosition } from '../scene/drag'
import { firstContact, hangCableEnd, loadBuild } from './build-fixture'

async function cableFixture(partId: string, { socket = 1, rotation = 0, hanging = false, selection = defaultSelection }: {
  socket?: number; rotation?: Rotation; hanging?: boolean; selection?: BuildSelection
} = {}) {
  const content = buildContent(selection)
  const unplug: Action[] = hanging ? [{ type: 'remove', part: partId }] : []
  const state = demoState(content, { base: 's.glassOn', actions: [...unplug, put('glassPanel', 'case.side'),
    doAction('case.glass.flatten'), doAction('case.glass.close')] })
  state.placements.psu.rotation = rotation
  const sampledHead = partId === 'pcieGpu' ? 'pciePsu' : 'epsPsu'
  const otherHead = sampledHead === 'epsPsu' ? 'pciePsu' : 'epsPsu'
  state.placements[sampledHead].slot = 'psu.cpuPcie' + socket
  state.placements[otherHead].slot = 'psu.cpuPcie' + (socket === 1 ? 2 : 1)
  const { node } = await loadBuild(state, content)
  const part = content.parts.find(p => p.id === partId)!
  const tether = part.tether!
  const frame = node('case', 'PART_ROOT')
  const plugNode = hanging ? (await hangCableEnd(part.id, state, node)).node : (name: string) => node(part.id, name)
  const outlet = node(tether.host, tether.node), end = plugNode('CABLE_plug.out')
  const routes = new Map(tether.route!.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, state, routes)
  const points = [outlet, ...via, end].map(p => frame.worldToLocal(p.getWorldPosition(new Vector3())).toArray())
  const departure = new Vector3(0, activeDepartureMm(tether, state) / 1000, 0)
    .applyQuaternion(outlet.getWorldQuaternion(new Quaternion())).applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert()).toArray()
  const terminal = new Vector3(0, (tether.terminalMm ?? 0) / 1000, 0)
    .applyQuaternion(end.getWorldQuaternion(new Quaternion())).applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert()).toArray()
  return { content, node, frame, part, tether, outlet, end, via, points, plugNode, departure, terminal }
}

const mounts = [1, 2, 3, 4, 5].flatMap(socket => ([0, 180] as const).map(rotation => ({ socket, rotation })))
it.each(mounts)('samples the installed EPS tube at 200 positions from socket $socket at $rotation°', async ({ socket, rotation }) => {
  const { node, frame, tether, points, via, departure, terminal } = await cableFixture('epsCpu', { socket, rotation })
  const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
  expect(spec.radiusM).toBe(.003)
  const path = new CurvePath<Vector3>()
  path.curves = routedCurves(points, spec, undefined, departure, terminal)
  expect(path.curves).toHaveLength(via.length + 2)
  expect(path.getLength()).toBeLessThanOrEqual(tether.lengthMm / 1000)
  const bounds = [
    node('motherboard', 'ATX PCB'), node('cooler', 'PART_ROOT'),
    node('ram1', 'PART_ROOT'), node('ram2', 'PART_ROOT'), node('glassPanel', 'HANDLE_glass.panel'),
  ].map(object => new Box3().setFromObject(object, true).expandByScalar(spec.radiusM + .0005))
  for (let i = 0; i < 200; i++) {
    const p = frame.localToWorld(path.getPoint(i / 199))
    expect(bounds.findIndex(box => box.containsPoint(p)), 'EPS 采样点 ' + i).toBe(-1)
  }
  // The tray shares an exported mesh with other coated steelwork. Probe solid sheet beside hole F.
  const probe = node('case', 'SLOT_case.hole.F').getWorldPosition(new Vector3()).add(new Vector3(.01, .02, 0))
  const [tray] = new Raycaster(probe, new Vector3(0, -1, 0)).intersectObject(node('case', 'Chassis.Graphite powder coat'))
  expect(tray).toBeDefined()
  const behind = via.findIndex(point => point.userData.name === 'ROUTE_case.psu.eps.pass')
  expect(behind).toBeGreaterThan(0)
  for (const point of path.curves.slice(behind + 1, -2).flatMap(curve => curve.getSpacedPoints(199))) {
    expect(frame.localToWorld(point).y + spec.radiusM + .0005).toBeLessThan(tray.point.y)
  }
})

it.each([['epsCpu', 'mb.atx12v1'], ['atx24Mb', 'mb.atxPwr']])(
  'leaves %s outside the drag radius when its routed cable is shortened to 200 mm', async (id, slotId) => {
  const { node, part, tether, outlet, end, via, points } = await cableFixture(id)
  const socket = node('motherboard', 'SLOT_' + slotId), target = socket.getWorldPosition(new Vector3())
  const anchor = via.at(-1)!, distance = anchor.getWorldPosition(new Vector3()).distanceTo(target)
  const short = { ...tether, lengthMm: 200 }
  for (const cable of [tether, short]) {
    const lengthM = cable.lengthMm / 1000
    const freeLengthM = outletReach(outlet, via, lengthM)
    expect(freeLengthM).toBeCloseTo(freeLength(points, lengthM), 8)
    expect(freeLengthM >= distance).toBe(cable === tether)
    const drag = { part: { ...part, tether: cable }, pointerId: 1, startX: 0, startY: 0,
      cable: { outlet, via, anchor, freeLengthM, pickup: socket, endOffset: socket.worldToLocal(end.getWorldPosition(new Vector3())) } }
    const constrained = dragPosition(drag, target, socket.getWorldQuaternion(new Quaternion()))
    expect(constrained.distanceToSquared(target) <= 1e-16).toBe(cable === tether)
  }
})

const atxPoses = ([0, 180] as const).flatMap(rotation => [true, false].map(hanging => ({ rotation, hanging })))
it.each(atxPoses)('samples the 8 mm ATX tube at 200 positions at $rotation° (hanging: $hanging)', async ({ rotation, hanging }) => {
  const { node, frame, tether, points, via, end, plugNode, departure, terminal } = await cableFixture('atx24Mb', { rotation, hanging })
  const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
  expect(spec).toMatchObject({ lengthM: .610, radiusM: .004 })
  const socket = node('motherboard', 'SLOT_mb.atxPwr')
  const approach = hanging ? undefined : c.slots.find(s => s.id === 'mb.atxPwr')!.cableApproach
  const direction = approach && new Vector3(...approach).applyQuaternion(socket.getWorldQuaternion(new Quaternion()))
    .applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert()).toArray()
  const path = new CurvePath<Vector3>()
  path.curves = routedCurves(points, spec, direction, departure, terminal)
  expect(path.curves).toHaveLength(via.length + 2)
  expect(path.getLength()).toBeLessThanOrEqual(spec.lengthM)
  const samples = path.getSpacedPoints(199).map(p => frame.localToWorld(p))
  const solids = [
    node('case', 'Chassis.Graphite powder coat'), node('case', 'Chassis.Grommet rubber'),
    node('case', 'Shroud roof datum.Charcoal panels'), node('motherboard', 'ATX PCB'),
    node('motherboard', 'PART_ROOT.Connector resin'), node('motherboard', 'PART_ROOT.Stamped steel'),
    plugNode('HANDLE_atx24Mb.body'), node('atx24Psu', 'HANDLE_atx24Psu.body'), node('atx10', 'HANDLE_atx10.body'),
    node('atx10', 'Wire entry.Black insulated leads'), node('glassPanel', 'HANDLE_glass.panel'),
  ]
  for (const solid of solids) {
    expect(solid).toBeInstanceOf(Mesh)
    expect(firstContact(solid as Mesh, samples, spec.radiusM), solid.name).toBe(-1)
  }
  const entry = plugNode('Wire entry.Black insulated leads') as Mesh
  const joint = end.getWorldPosition(new Vector3())
  // The final cross-section joins the exposed leads. Only this outward-facing joint may touch.
  const free = samples.filter(point => point.distanceTo(joint) > spec.radiusM || end.worldToLocal(point.clone()).y < -.00001)
  const hit = firstContact(entry, free, spec.radiusM)
  expect(hit, entry.name + (hit >= 0 ? ' ' + end.worldToLocal(free[hit].clone()).multiplyScalar(1000).toArray() : '')).toBe(-1)
  for (const part of ['cooler', 'coolerFan', 'ram1', 'ram2']) {
    const box = new Box3().setFromObject(node(part, 'PART_ROOT'), true).expandByScalar(spec.radiusM)
    expect(samples.some(p => box.containsPoint(p)), part).toBe(false)
  }
})

const pilotSelection: BuildSelection = { gpu: 'pulse9060xt', psu: 'rm1000x' }
const pcieMounts = [defaultSelection, pilotSelection].flatMap(selection => {
  const slots = buildContent(selection).slots.filter(slot => slot.id.startsWith('psu.cpuPcie'))
  return slots.flatMap((_, i) => ([0, 180] as const).flatMap(rotation => [false, true]
    .map(hanging => ({ selection, socket: i+1, rotation, hanging }))))
})
it.each(pcieMounts)('$selection.gpu PCIe tube at 200 positions from socket $socket at $rotation° (hanging: $hanging)', async mount => {
  const { hanging } = mount
  const { content, node, frame, tether, points, via, plugNode, departure, terminal } = await cableFixture('pcieGpu', mount)
  expect(via.map(v => v.userData.name)).toEqual([mount.rotation === 180 ? 'ROUTE_case.psu.pcie.flipped1' : 'ROUTE_case.psu.pcie.relief',
    'ROUTE_case.psu.pcie.drop', 'ROUTE_case.shroudGpu', 'ROUTE_case.nativeGpuExit'])
  const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
  expect(spec).toMatchObject({ lengthM: .650, radiusM: .004 })
  const slot = node('gpu', 'SLOT_gpu.pcie8')
  const offset = content.slots.find(s => s.id === 'gpu.pcie8')!.cableApproach!
  const approach = new Vector3(...offset).applyQuaternion(slot.getWorldQuaternion(new Quaternion()))
    .applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert()).toArray()
  const path = new CurvePath<Vector3>()
  path.curves = routedCurves(points, spec, hanging ? undefined : approach, departure, terminal)
  expect(path.getLength()).toBeLessThanOrEqual(spec.lengthM)
  const samples = path.getSpacedPoints(199).map(p => frame.localToWorld(p))
  const solids = [node('motherboard', 'ATX PCB'), node('glassPanel', 'HANDLE_glass.panel'),
    node('case', 'Shroud roof datum.Charcoal panels'), node('case', 'Chassis.Graphite powder coat')] as Mesh[]
  // Card datum contains the physical card; the mounted plug lives under its socket on the seat pivot.
  const card: Mesh[] = []
  node('gpu', 'Card datum').traverse(n => { if (n instanceof Mesh) card.push(n) })
  solids.push(...card, plugNode('HANDLE_pcieGpu.body') as Mesh, plugNode('HANDLE_pcieGpu.two') as Mesh,
    node('motherboard', 'PART_ROOT.Graphite heatsink') as Mesh)
  for (const solid of solids) expect(firstContact(solid, samples, spec.radiusM), solid.name).toBe(-1)
  for (const obstacle of [node('motherboard', 'PIVOT_mb.m2_1.heatsink'), node('ram1', 'PART_ROOT'), node('ram2', 'PART_ROOT')]) {
    const box = new Box3().setFromObject(obstacle, true).expandByScalar(spec.radiusM)
    expect(samples.some(point => box.containsPoint(point)), obstacle.name).toBe(false)
  }
  if (!hanging) {
    // Removing the socket approach sends the same bundle through the card.
    path.curves = routedCurves(points, spec)
    path.updateArcLengths()
    const direct = path.getSpacedPoints(199).map(p => frame.localToWorld(p))
    expect(card.some(mesh => firstContact(mesh, direct, spec.radiusM) >= 0)).toBe(true)
  }
})

it.each(['epsCpu', 'pcieGpu'])('checks fitted and cross-keyed snap reach from every PSU mount for %s', async id => {
  for (const { socket, rotation } of mounts) {
    const { node, tether, part, via, outlet, end, plugNode } = await cableFixture(id, { socket, rotation, hanging: true })
    const pickup = plugNode('PART_ROOT')
    const cable = { outlet, via, anchor: via.at(-1)!, freeLengthM: outletReach(outlet, via, tether.lengthMm / 1000),
      pickup, endOffset: pickup.worldToLocal(end.getWorldPosition(new Vector3())) }
    for (const target of [node('gpu', 'SLOT_gpu.pcie8'), node('motherboard', 'SLOT_mb.atx12v1')]) {
      const position = target.getWorldPosition(new Vector3())
      const snap = dragPosition({ part, cable, pointerId: 1, startX: 0, startY: 0 }, position, target.getWorldQuaternion(new Quaternion()))
      const anchor = cable.anchor.getWorldPosition(new Vector3())
      const boot = position.clone().add(cable.endOffset.clone().applyQuaternion(target.getWorldQuaternion(new Quaternion())))
      const reachable = Math.max(position.distanceTo(anchor), boot.distanceTo(anchor)) <= cable.freeLengthM
      if (target === node('motherboard', 'SLOT_mb.atx12v1') && id === 'epsCpu') expect(reachable).toBe(true)
      expect(snap.distanceToSquared(position) <= 1e-16, target.name + ' ' + socket + '/' + rotation).toBe(reachable)
    }
  }
})

// A tube can meet the rim at an oblique angle. Exclude only the outward joint;
// a sample doubling back behind the terminal face still counts as a collision.
function outsideJoint(face: Object3D, samples: Vector3[], radius: number) {
  return samples.filter(p => {
    const local = face.worldToLocal(p.clone())
    return local.y < -1e-8 || local.y > radius || Math.hypot(local.x, local.z) > 2 * radius
  })
}

const frontPanelTargets = [
  ...['fpPwr', 'fpPled'].flatMap(id => ['pwr', 'pled', 'reset', 'hdd'].map(pair => [id, 'mb.panel.' + pair])),
  ['fpUsb3', 'mb.usb3'], ['fpUsbc', 'mb.usbc'], ['fpHda', 'mb.aafp'],
]

const fanTargets = [
  ['frontFanUpperPlug', 'case.frontFan.chain'],
  ...['CPU_FAN', 'CPU_OPT', 'AIO_PUMP', 'CHA_FAN1', 'CHA_FAN2', 'CHA_FAN3', 'CHA_FAN4'].flatMap(name => ['frontFanLowerPlug', 'frontFanUpperPlug'].map(part => [part, 'mb.fan.' + name])),
]
const looseFrontPlugs = [...new Set([...frontPanelTargets, ...fanTargets].map(([id]) => id))].map(id => [id, 'hanging'])

const rearTargets = ['CPU_FAN', 'CPU_OPT', 'AIO_PUMP', 'CHA_FAN1', 'CHA_FAN2', 'CHA_FAN3', 'CHA_FAN4']
  .map(name => 'mb.fan.' + name).concat('hanging')
const cableTargets = [
  ...[...frontPanelTargets, ...fanTargets, ...looseFrontPlugs].map(([id, slotId]) => ({ id, slotId, rotation: 0 as const })),
  ...([0, 180] as const).flatMap(rotation => rearTargets.map(slotId => ({ id: 'rearFanPlug', slotId, rotation }))),
]

const cableCases = [defaultSelection, pilotSelection].flatMap(selection =>
  cableTargets.map(target => ({ ...target, selection })))
it.each(cableCases)('$selection.gpu cable reach and 200-point clearance for $id at $slotId, rear fan $rotation°', async ({ id, slotId, rotation, selection }) => {
  const content = buildContent(selection)
  const hanging = slotId === 'hanging'
  const occupant = Object.entries(completeState(content).placements).find(([, p]) => p.slot === slotId)?.[0]
  const unplug: Action[] = occupant && occupant !== id ? [{ type: 'remove', part: occupant }] : []
  const state = demoState(content, { base: 's.glassOn', actions: [...unplug,
    hanging ? { type: 'remove', part: id } : put(id, slotId), put('glassPanel', 'case.side'),
    doAction('case.glass.flatten'), doAction('case.glass.close')] })
  if (id === 'rearFanPlug') state.placements.rearFan.rotation = rotation
  const { node } = await loadBuild(state, content)
  if (occupant && occupant !== id) await hangCableEnd(occupant, state, node)
  const plug = hanging ? await hangCableEnd(id, state, node) : { node: (name: string) => node(id, name) }
  const part = content.parts.find(p => p.id === id)!, tether = part.tether!
  const frame = node('case', 'PART_ROOT'), outlet = node(tether.host, tether.node)
  const routes = new Map(tether.route!.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, state, routes)
  const end = plug.node('CABLE_plug.out'), pickup = plug.node('PART_ROOT')
  let approach
  if (!hanging) {
    const slot = content.slots.find(s => s.id === slotId)!
    const socket = node(slot.host, 'SLOT_' + slotId), target = socket.getWorldPosition(new Vector3())
    approach = new Vector3(...(tether.approaches?.[slotId] ?? slot.cableApproach!)).applyQuaternion(socket.getWorldQuaternion(new Quaternion()))
      .applyQuaternion(frame.getWorldQuaternion(new Quaternion()).invert()).toArray()
    // At pickup the plug is still parked. Destination-specific guides engage once it seats.
    const loose = { ...state, placements: { ...state.placements } }
    delete loose.placements[id]
    const pickupRoute = activeRoute(tether, loose, routes)
    const cable = { outlet, via: pickupRoute, anchor: pickupRoute.at(-1)!, pickup, endOffset: pickup.worldToLocal(end.getWorldPosition(new Vector3())),
      freeLengthM: outletReach(outlet, pickupRoute, tether.lengthMm / 1000) }
    const snap = dragPosition({ part, cable, pointerId: 1, startX: 0, startY: 0 }, target, socket.getWorldQuaternion(new Quaternion()))
    expect(snap.distanceToSquared(target)).toBeLessThan(1e-16)
  }

  const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
  const points = [outlet, ...via, end].map(p => frame.worldToLocal(p.getWorldPosition(new Vector3())).toArray())
  const path = new CurvePath<Vector3>()
  path.curves = routedCurves(points, spec, approach)
  expect(path.getLength()).toBeLessThanOrEqual(spec.lengthM)
  // Keep the 200-point samples and also resolve grazing contact at the smaller rear lead joints.
  const samples = path.getSpacedPoints(199).map(p => frame.localToWorld(p))
  if (id === 'rearFanPlug') samples.push(...path.getSpacedPoints(999).map(p => frame.localToWorld(p)))
  const from = outlet.getWorldPosition(new Vector3())
  const fan = part.kind === 'caseFanPlug'
  const reliefName = id === 'rearFanPlug' ? 'Fan moulding plane.Lead and motor badge'
    : fan ? 'Front fan ' + (id === 'frontFanUpperPlug' ? 'upper' : 'lower') + '.Grommet rubber' : 'Top I-O module.Grommet rubber'
  const sourceRelief = node(tether.host, reliefName)
  const plugRelief = plug.node(fan ? 'HANDLE_plug.body' : 'Wire entry.Insulated cable')
  frame.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh)) return
    // Each tube joins its own moulded relief. Exclude only the contact at the mating face.
    let free = samples
    if (mesh === sourceRelief) free = fan ? outsideJoint(outlet, samples, spec.radiusM) : samples.filter(p => p.distanceTo(from) > spec.radiusM)
    if (mesh === plugRelief) free = outsideJoint(end, samples, spec.radiusM)
    expect(firstContact(mesh, free, spec.radiusM), [id, slotId, mesh.name].join(' ')).toBe(-1)
  })
})
