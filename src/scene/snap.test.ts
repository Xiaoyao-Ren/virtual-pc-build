import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { findSnap, projectedDrop, projectScreen, SNAP_RADIUS, type SlotPose } from './snap'

const slots: SlotPose[] = [
  { id: 'mb.cpuSocket', kind: 'cpu', pos: [0, 0, 0] },
  { id: 'mb.dimm.A2', kind: 'dimm', pos: [0.1, 0, 0] },
  { id: 'mb.dimm.B2', kind: 'dimm', pos: [0.11, 0, 0] },
]

test('snaps to the nearest compatible slot within 30 mm', () => {
  expect(SNAP_RADIUS).toBe(0.03)
  expect(findSnap([0.01, 0, 0], slots, ['cpu'], 0.03)?.id).toBe('mb.cpuSocket')
  expect(findSnap([0.09, 0, 0], slots, ['cpu'], 0.03)).toBeNull()
  expect(findSnap([0.5, 0, 0], slots, ['dimm'], 0.03)).toBeNull()
  expect(findSnap([0.108, 0, 0], slots, ['dimm'], 0.03)?.id).toBe('mb.dimm.B2')
})

test('includes the boundary and measures distance in all three dimensions', () => {
  expect(findSnap([0, 0, SNAP_RADIUS], slots, ['cpu'], SNAP_RADIUS)).toBe(slots[0])
  expect(findSnap([0, 0.025, 0.025], slots, ['cpu'], SNAP_RADIUS)).toBeNull()
})

test('a model and socket behind the camera cannot create a mirrored drop target', () => {
  const camera = new PerspectiveCamera(45, 1, .01, 100)
  const rect = { left: 0, top: 0, right: 400, bottom: 400, width: 400, height: 400 } as DOMRect
  const source = new Mesh(new BoxGeometry(.2, .2, .2)), root = source.clone()
  const seat = new Group()
  root.add(seat)
  const part = { id: 'board', model: 'board', name: 'board', kind: 'board', slotKinds: ['tray'] }
  const slot = { id: 'tray', host: 'case', kind: 'tray', dropZone: { parts: ['case'] } }
  const drop = () => projectedDrop({
    camera, rect, models: new Map([['case', { root, source, objects: new Set() }]]),
    slots: [slot], sockets: new Map([['tray', seat]]), build: { placements: {}, flags: {} },
    session: { part, pointerId: 1, startX: 0, startY: 0 }, travelPx: 100, minTravelPx: 40,
    pointer: [200, 200], center: null, reachable: () => true, legal: () => true, originFor: () => null,
  })
  root.position.z = 1
  expect(drop()).toBeNull()
  root.position.z = -1
  expect(drop()).toBe('tray')
})

test('projects in front of the live camera and ignores points on and behind its eye plane', () => {
  const camera = new PerspectiveCamera(45, 2, .01, 100)
  camera.position.set(5, 0, 0)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const rect = { left: 10, top: 20, width: 400, height: 200 } as DOMRect
  const center = projectScreen(new Vector3(), camera, rect)!
  expect(center[0]).toBeCloseTo(210)
  expect(center[1]).toBeCloseTo(120)
  expect(projectScreen(camera.position, camera, rect)).toBeNull()
  expect(projectScreen(new Vector3(6, 0, 0), camera, rect)).toBeNull()
})

test('seats a tower held by an outer fin 80 CSS pixels from the CPU cue', () => {
  const camera = new PerspectiveCamera(45, 1, .01, 100)
  const rect = { left: 0, top: 0, right: 400, bottom: 400, width: 400, height: 400 } as DOMRect
  const seat = new Group()
  seat.position.z = -1
  const part = { id: 'cooler', model: 'tower', name: '塔体', kind: 'cooler', slotKinds: ['cooler'], bodyGrip: true as const }
  expect(projectedDrop({ camera, rect, models: new Map(), slots: [{ id: 'mount', host: 'board', kind: 'cooler' }],
    sockets: new Map([['mount', seat]]), build: { placements: {}, flags: {} },
    session: { part, pointerId: 1, startX: 0, startY: 0, grabOffset: new Vector3(.05, .1, 0) },
    pointer: [280, 200], center: null, travelPx: 200, minTravelPx: 40,
    reachable: () => true, legal: () => true, originFor: () => new Vector3(.3, 0, -1) })).toBe('mount')
})

test.each([[390, 267], [1103, 674]])('resolves both ends of a high tower grip before parking at %i × %i', (width, height) => {
  const rect = { left: 0, top: 0, right: width, bottom: height, width, height } as DOMRect
  const camera = new PerspectiveCamera(45, width / height, .01, 10)
  camera.rotation.z = Math.PI / 2 // Even a 140mm fin stays on the short phone canvas.
  camera.updateMatrixWorld()
  // Calibrate to CSS pixels so either fin projects beyond the 110px mount radius.
  const depth = height / (2 * Math.tan(Math.PI / 8) * 1000)
  const cpu = new Group(), desk = new Group()
  cpu.position.z = desk.position.z = -depth
  desk.position.x = -.18
  const part = { id: 'cooler', model: 'tower', name: '塔体', kind: 'cooler', slotKinds: ['cooler'] }
  const run = (grab: number, baseY: number, mateY = baseY) => {
    const grabOffset = new Vector3(0, grab, 0), base = cpu.position.clone()
    base.y += baseY
    return projectedDrop({ camera, rect, models: new Map(), slots: [
      { id: 'mount', host: 'board', kind: 'cooler' }, { id: 'park', host: 'bench', kind: 'cooler', dropZone: 'desk' }],
      sockets: new Map([['mount', cpu], ['park', desk]]), build: { placements: {}, flags: {} },
      session: { part, pointerId: 1, startX: 0, startY: 0, grabOffset },
      pointer: projectScreen(base.clone().add(grabOffset), camera, rect)!, base, center: null,
      travelPx: 200, minTravelPx: 40, reachable: () => true, legal: () => true,
      originFor: () => new Vector3(0, mateY, -depth), overBareDesk: () => true })
  }
  for (const grip of [.12, .14]) {
    expect(run(grip, 0)).toBe('mount') // Base centred, fingertip 120 or 140px away.
    expect(run(grip, -grip)).toBe('mount') // Fingertip inside, base outside.
    expect(run(grip, 0, -.16)).toBe('mount') // Visible base and mating-plane origin differ.
    expect(run(grip, -.28, -.025)).toBe('mount') // Mating origin within range.
    expect(run(grip, -.28)).toBe('park')
  }
})
