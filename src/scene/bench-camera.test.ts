import { inCasePolar } from '../content/am5/shots'
import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { cooler } from '../content/am5/cooler'
import { createInitialState } from '../engine/apply'
import { stateForStep } from '../engine/presets'
import type { PartDef } from '../engine/types'
import { benchCamera, chooseFraming, createFramingMotion, frameFor, initialOrbitTarget, psuWorkArea, viewingRearFanMount, towerFraming } from './bench-camera'

const tower: PartDef = { ...cooler, id: 'test-tower', model: 'other_tall_tower' }
const fan: PartDef = { id: 'test-fan', kind: 'fan', slotKinds: ['fan'], model: 'fan_tlc12c', name: '风扇' }
const parts = [tower, fan]

const build = createInitialState(content)
const inCase = { ...build, placements: {
  motherboard: { slot: 'case.tray', rotation: 0 as const },
  cooler: { slot: 'mb.cooler.towerDesk', rotation: 0 as const },
} }

it.each(['motherboard', 'glassPanel', 'psu', 'psuBracket'])('frames the case when carrying %s with automatic guidance', id => {
  expect(chooseFraming({ draggedPart: { ...fan, id }, step: { ...content.steps[0], framing: 'board' },
    content, build })).toBe('case')
})

it('frames the tray holes while carrying an interchangeable standoff', () => {
  const draggedPart = content.parts.find(p => p.id === 'standoff.F')
  expect(chooseFraming({ draggedPart, content, build, manual: 'board' })).toBe('case')
})

it('returns to the tray overview after locking the PSU with the guide off', () => {
  expect(psuWorkArea({ build: stateForStep(content, 's.psuBracketLock') })).toBe('bay')
  expect(psuWorkArea({ build: stateForStep(content, 's.boardIntoCase') })).toBeUndefined()
})

it('honours manual selection before the guide', () => {
  expect(chooseFraming({ content, build, step: { ...content.steps[0], framing: 'board' }, manual: 'case' })).toBe('case')
})

it('honours the guided framing before the tower desk rule', () => {
  expect(chooseFraming({ content, build: inCase, step: { ...content.steps[0], framing: 'board' } })).toBe('board')
})

it('frames the case when the tower is parked and the motherboard is in the case', () => {
  expect(chooseFraming({ content, build: inCase })).toBe('case')
})

it('frames the board by default and while the tower and board are both on the desk', () => {
  expect(chooseFraming({ content, build })).toBe('board')
  expect(chooseFraming({ content, build: { ...build, placements: { ...inCase.placements, ...build.placements } } })).toBe('board')
})

it('translates the board framing to the tray and tilts the orbit toward the tray normal', () => {
  const origin = new Vector3(.45, .032, -.0275)
  const frame = frameFor('board', 900, 700, { boardOrigin: origin.toArray(), boardInCase: true, towerOut: false })
  const other = frameFor('board', 900, 700, { boardOrigin: [0, 0, 0], boardInCase: true, towerOut: false })
  expect(frame.target).toEqual(origin.clone().add(new Vector3(...other.target)).toArray())
  const camera = new PerspectiveCamera(benchCamera.fov)
  const target = new Vector3(...initialOrbitTarget(900, 700))
  camera.position.set(...benchCamera.position)
  const offset = new Spherical().setFromVector3(camera.position.clone().sub(target))
  const motion = createFramingMotion(camera, target)
  // Rotate 0.1 rad in both directions before docking the board.
  offset.theta += .1
  offset.phi += .1
  camera.position.setFromSpherical(offset).add(target)
  motion.retarget(frame.target, frame.fov, 0, frame.distance, frame.polarOffset, frame.azimuthOffset)
  expect(motion.advance(1000)).toBe(false)
  const end = new Spherical().setFromVector3(camera.position.clone().sub(target))
  expect(Math.cos(end.theta - offset.theta - frame.azimuthOffset!)).toBeCloseTo(1, 10)
  expect(end.phi).toBeCloseTo(inCasePolar + .1, 10)
  expect(end.phi).toBeLessThan(offset.phi)
})

it('preserves user azimuth when switching into and out of the case overview', () => {
  const context = { boardOrigin: [0, 0, 0] as [number, number, number], towerOut: false, boardInCase: false }
  const frame = frameFor('case', 900, 700, context)
  const target = new Vector3(...initialOrbitTarget(900, 700)), camera = new PerspectiveCamera()
  const orbit = new Spherical().setFromVector3(new Vector3(...benchCamera.position).sub(target))
  const motion = createFramingMotion(camera, target)
  orbit.theta += .2
  camera.position.setFromSpherical(orbit).add(target)
  motion.retarget(frame.target, frame.fov, 0, frame.distance, frame.polarOffset, frame.azimuthOffset)
  expect(motion.advance(1000)).toBe(false)
  const live = new Spherical().setFromVector3(camera.position.clone().sub(target))
  expect(live.theta).toBeCloseTo(orbit.theta + frame.azimuthOffset!, 10)
  live.theta -= .3
  camera.position.setFromSpherical(live).add(target)
  motion.retarget([0, 0, 0], 39, 1000)
  expect(motion.advance(2000)).toBe(false)
  expect(new Spherical().setFromVector3(camera.position.clone().sub(target)).theta).toBeCloseTo(orbit.theta - .3, 10)
})

it('times a compound PSU turn by its shortest orientation angle and a subsequent small adjustment over 250 ms', () => {
  const camera = new PerspectiveCamera(39), target = new Vector3()
  const rad = MathUtils.degToRad
  camera.position.setFromSphericalCoords(1, rad(50), rad(245))
  const motion = createFramingMotion(camera, target)
  // Return from the bay to the desk, a change of 135° in azimuth and 34° in polar angle.
  motion.retarget([0, 0, 0], 39, 0, 1, rad(-34), rad(-135))
  expect(motion.advance(100)).toBe(true)
  const duration = 3 * MathUtils.radToDeg(2 * Math.acos(Math.cos(rad(135) / 2) * Math.cos(rad(34) / 2)))
  motion.advance(duration / 2)
  expect(new Spherical().setFromVector3(camera.position).phi).toBeCloseTo(rad(33), 10)
  expect(motion.advance(duration - 1)).toBe(true)
  expect(motion.advance(duration + 1)).toBe(false)
  expect(camera.position.distanceTo(new Vector3().setFromSphericalCoords(1, rad(16), rad(110)))).toBeLessThan(1e-9)

  motion.retarget([0, 0, 0], 39, 1000, 1, rad(-34), rad(-130))
  expect(motion.advance(1249)).toBe(true)
  expect(motion.advance(1250)).toBe(false)
  expect(camera.position.distanceTo(new Vector3().setFromSphericalCoords(1, rad(16), rad(115)))).toBeLessThan(1e-9)
})

it('dollies along the live sightline and settles at the requested distance in 250 ms', () => {
  const camera = new PerspectiveCamera(39)
  const target = new Vector3(1, 2, 3)
  const direction = new Vector3(.5, .7, -.4).normalize()
  camera.position.copy(target).addScaledVector(direction, .3)
  const motion = createFramingMotion(camera, target)
  motion.retarget([4, 1, -1], 45, 0, 1.3)
  motion.advance(125)
  expect(camera.position.distanceTo(target)).toBeCloseTo(.8, 10)
  direction.set(-.2, .5, .4).normalize()
  camera.position.copy(target).addScaledVector(direction, .8)
  expect(motion.advance(250)).toBe(false)
  expect(Math.abs(camera.position.distanceTo(target) - 1.3)).toBeLessThan(1e-9)
  expect(camera.position.clone().sub(target).normalize().distanceTo(direction)).toBeLessThan(1e-9)
})

it('restores a near-overhead user orbit after the tray tilt reaches the polar limit', () => {
  const camera = new PerspectiveCamera(39), target = new Vector3()
  const start = camera.position.setFromSphericalCoords(.4, .1, 1).clone()
  const motion = createFramingMotion(camera, target)
  motion.retarget([0, 0, 0], 39, 0, .4, -.4)
  motion.advance(250)
  motion.retarget([0, 0, 0], 39, 300, .4)
  motion.advance(550)
  expect(camera.position.distanceTo(start)).toBeLessThan(1e-9)
})

it('uses wide framing from tower pickup through desk and CPU placement, until returned to the tray', () => {
  expect(towerFraming([{ ...tower, model: 'cooler_ba120se', wideFraming: false }], {}, tower.id)).toBe(false)
  expect(towerFraming(parts, {})).toBe(false)
  expect(towerFraming(parts, {}, fan.id)).toBe(false)
  expect(towerFraming(parts, {}, tower.id)).toBe(true)
  for (const slot of ['mb.cooler.towerDesk', 'mb.cooler.tower']) {
    const placed = { [tower.id]: { slot, rotation: 0 as const } }
    expect(towerFraming(parts, placed)).toBe(true)
    expect(towerFraming(parts, placed, tower.id)).toBe(true)
    expect(towerFraming(parts, placed, fan.id)).toBe(true)
  }
  expect(towerFraming(parts, { [fan.id]: { slot: 'cooler.fan', rotation: 0 } })).toBe(false)
})

it('eases for 250 ms, retains live orbit and pan, and stops requesting frames at rest', () => {
  const camera = new PerspectiveCamera(39)
  const target = new Vector3()
  const motion = createFramingMotion(camera, target)
  target.set(3, 2, 1) // User panned after the initial framing was established.
  const offset = new Vector3(4, 5, 6)
  camera.position.copy(target).add(offset)
  const project = vi.spyOn(camera, 'updateProjectionMatrix')
  motion.retarget([0, 1, 0], 55, 10000)
  expect(camera.fov).toBe(39)
  expect(target.toArray()).toEqual([3, 2, 1])
  expect(motion.advance(10000)).toBe(true)
  expect(camera.fov).toBe(39)
  expect(motion.advance(10062.5)).toBe(true)
  expect(camera.fov).toBe(41.5)
  expect(target.y).toBe(2.15625)
  expect(motion.advance(10125)).toBe(true)
  expect(camera.fov).toBe(47)
  expect(camera.position.clone().sub(target)).toEqual(offset)

  // Orbit and dolly again halfway through. The remaining framing delta is additive.
  offset.set(-1, 4, 2)
  camera.position.copy(target).add(offset)
  expect(motion.advance(10250)).toBe(false)
  expect(camera.fov).toBe(55)
  expect(target.toArray()).toEqual([3, 3, 1])
  expect(camera.position.clone().sub(target)).toEqual(offset)
  project.mockClear()
  expect(motion.advance(10300)).toBe(false)
  expect(project).not.toHaveBeenCalled()
})

it('reverses an unfinished pickup from its current pose and restores the board framing', () => {
  const camera = new PerspectiveCamera(39)
  const target = new Vector3()
  const motion = createFramingMotion(camera, target)
  motion.retarget([1, 0, 0], 55, 0)
  motion.advance(125)
  motion.retarget([0, 0, 0], 39, 125)
  expect(motion.advance(125)).toBe(true)
  expect(camera.fov).toBe(47)
  expect(target.x).toBe(.5)
  expect(motion.advance(375)).toBe(false)
  expect(camera.fov).toBe(39)
  expect(target.x).toBe(0)
})

it('centres the rear view on the fan and aligns a panned camera with the outside of the bulkhead', () => {
  const ctx = { towerOut: true, boardInCase: true, boardOrigin: new Vector3().toArray() }
  const frame = frameFor('rear', 900, 700, ctx)
  const camera = new PerspectiveCamera(), target = new Vector3(.25, .12, .4)
  camera.position.set(.5, .4, .5)
  const motion = createFramingMotion(camera, target)
  motion.retarget(frame.target, frame.fov, 0, frame.distance, frame.polarOffset, frame.azimuthOffset, frame.alignment)
  expect(motion.advance(1500)).toBe(false)
  expect(target.distanceTo(new Vector3(-.60805, .1448, -.357))).toBeLessThan(1e-5)
  const view = camera.position.clone().sub(target)
  expect(view.length()).toBeGreaterThan(.14)
  expect(view.length()).toBeLessThan(.5)
  expect(view.normalize().x).toBeLessThan(-.99)
})

it.each([['rearFan', 'case'], ['rearFanScrews', 'rear']])('frames the mounting face while dragging %s', (id, expected) => {
  const draggedPart = content.parts.find(part => part.id === id)
  expect(chooseFraming({ draggedPart, content, build, manual: 'board' })).toBe(expected)
})

it('frames the board while carrying the rear lead during the exterior screw step', () => {
  const step = content.steps.find(s => s.id === 's.rearFanScrews')!
  const input = { content, build: stateForStep(content, step.id), step, manual: 'rear' as const }
  const draggedPart = content.parts.find(p => p.id === 'rearFanPlug')!
  expect(chooseFraming(input)).toBe('rear')
  expect(chooseFraming({ ...input, draggedPart, manual: undefined })).toBe('board')
  expect(chooseFraming({ ...input, draggedPart })).toBe('rear')
})

it('selects the inner rear grille for fan placement and pickup and leaves the screw and plug repair views available', () => {
  const step = content.steps.find(s => s.id === 's.rearFan')!
  const draggedPart = content.parts.find(p => p.id === 'rearFan')
  expect(viewingRearFanMount({ step })).toBe(true)
  expect(viewingRearFanMount({ draggedPart })).toBe(true)
  expect(viewingRearFanMount({ step, draggedPart, manual: 'case' })).toBe(true)
  expect(viewingRearFanMount({ draggedPart, step: { ...step, framing: 'rear' } })).toBe(true)
  for (const framing of ['rear', 'board'] as const) expect(viewingRearFanMount({ step: { ...step, framing } })).toBe(false)
  expect(viewingRearFanMount({ step, draggedPart: content.parts.find(p => p.id === 'motherboard') })).toBe(false)
})

it.each([['fpPwr', 'panel'], ['fpPled', 'panel'], ['acPlug', 'powerRear'], ['hdmiPlug', 'powerRear'],
  ['rearFanScrews', 'rear'], ['rearFan', 'case'], ['motherboard', 'case'], ['standoff.F', 'case']])(
  'temporarily overrides a pinned view for the %s drag', (id, expected) => {
    const step = content.steps[51], build = stateForStep(content, step.id)
    const input = { step, build, content, manual: 'powerTop' as const }
    expect(chooseFraming({ ...input, draggedPart: content.parts.find(p => p.id === id) })).toBe(expected)
    expect(chooseFraming(input)).toBe('powerTop')
  })

it('leaves room to circle both M.2 screws on a phone with the guide and tray open', async () => {
  const { loadBuild } = await import('../models/build-fixture')
  const { benchZoom } = await import('./bench-camera')
  const { node } = await loadBuild(stateForStep(content, 's.m2Loosen'))
  const width = 390, height = 267
  const frame = frameFor('board', width, height, { shot: { ...content.steps.find(s => s.id === 's.m2Loosen')!.shot!, target: [-.017, 0, .009] }, boardOrigin: [0, 0, 0], boardInCase: false, towerOut: false })
  const camera = new PerspectiveCamera(frame.fov, width / height, .002, 5)
  const target = new Vector3(...initialOrbitTarget(width, height))
  camera.position.fromArray(benchCamera.position)
  camera.zoom = benchZoom(height)
  const motion = createFramingMotion(camera, target)
  motion.retarget(frame.target, frame.fov, 0, frame.distance)
  motion.advance(2000)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  for (const side of ['A', 'B']) {
    const p = node('motherboard', 'PIVOT_mb.m2_1.screw' + side).getWorldPosition(new Vector3()).project(camera)
    expect((1 - Math.abs(p.x)) * width / 2).toBeGreaterThan(28)
    expect((1 - Math.abs(p.y)) * height / 2).toBeGreaterThan(28)
  }
})

it('looks at the rear faces of the glass screws before opening the empty case', () => {
  const shot = frameFor('case', 1103, 650, { shot: { ...content.steps.find(s => s.id === 's.casePanelScrews')!.shot!, target: [-.42, .15, -.24] }, boardInCase: false, glassMounted: true, boardOrigin: [0, 0, 0], towerOut: true })
  expect(Math.sin(shot.alignment?.azimuth ?? 0)).toBeLessThan(-.9)
})

const rad = MathUtils.degToRad
const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const bearings = [275, 245, -90, 110, 180, -180]
it.each(['aligned', 'relative'])('takes the shortest azimuth between every pair of authored bearings (%s)', mode => {
  for (const a of bearings) for (const b of bearings) {
    const camera = new PerspectiveCamera(), target = new Vector3()
    camera.position.setFromSphericalCoords(1, .5, 0)
    const motion = createFramingMotion(camera, target)
    function aim(deg: number, now: number) {
      motion.retarget([0, 0, 0], camera.fov, now, 1, 0, rad(deg), mode === 'aligned' ? { polar: .5, azimuth: rad(deg) } : undefined)
    }
    aim(a, 0)
    motion.advance(2000)
    aim(b, 2000)
    let previous = rad(a), travel = 0
    for (let ms = 0; ms <= 1600; ms += 10) {
      motion.advance(2000 + ms)
      const angle = Math.atan2(camera.position.x, camera.position.z)
      travel += Math.abs(shortest(angle - previous))
      previous = angle
    }
    expect(travel, a + ' → ' + b).toBeCloseTo(Math.abs(shortest(rad(b - a))), 8)
  }
})

it('continues an interrupted turn from the displayed bearing and retains orbit input during the rest', () => {
  const target = new Vector3(), camera = new PerspectiveCamera()
  camera.position.setFromSphericalCoords(1, .5, rad(-90))
  const motion = createFramingMotion(camera, target)
  motion.retarget([0, 0, 0], 39, 0, 1, 0, 0, { polar: .5, azimuth: rad(245) })
  motion.advance(125)
  const live = new Spherical().setFromVector3(camera.position)
  expect(live.theta).toBeCloseTo(rad(-102.5))
  motion.retarget([0, 0, 0], 39, 125, 1, 0, 0, { polar: .5, azimuth: rad(240) })
  motion.advance(125)
  expect(new Spherical().setFromVector3(camera.position).theta).toBeCloseTo(live.theta)
  live.theta += rad(8)
  camera.position.setFromSpherical(live)
  motion.advance(375)
  expect(new Spherical().setFromVector3(camera.position).theta).toBeCloseTo(rad(-112))
})

it('does not wake a settled camera for an equivalent pose, including an extra turn', () => {
  const camera = new PerspectiveCamera(39), target = new Vector3(.2, .4, -.1)
  camera.position.setFromSphericalCoords(.7, .4, rad(-85)).add(target)
  const motion = createFramingMotion(camera, target)
  motion.retarget(target.toArray(), 39, 0, .7, 0, 0, { polar: .4, azimuth: rad(275) })
  expect(motion.advance(10)).toBe(false)
})

it('preserves the displayed roll while panning a polar close-up', () => {
  const camera = new PerspectiveCamera(), target = new Vector3()
  camera.position.setFromSphericalCoords(.06, .0001, .9)
  camera.lookAt(target)
  const before = camera.quaternion.clone()
  const motion = createFramingMotion(camera, target)
  motion.retarget([1, 0, 1], camera.fov, 0, .06, 0, 0, { polar: .0001, azimuth: 0 })
  for (let now = 0; now <= 750; now += 10) {
    motion.advance(now)
    expect(camera.quaternion.angleTo(before)).toBeLessThan(1e-6)
  }
})

it('does not restart easing when an identical destination is requested halfway through', () => {
  const camera = new PerspectiveCamera(), target = new Vector3()
  camera.position.setFromSphericalCoords(1, .5, 0)
  const motion = createFramingMotion(camera, target)
  motion.retarget([.2, .5, 0], 32, 0, .7, 0, 0, { polar: .5, azimuth: .6 })
  motion.advance(125)
  motion.retarget([.2, .5, 0], 32, 125, .7, 0, 0, { polar: .5, azimuth: .6 + 2 * Math.PI })
  expect(motion.advance(250)).toBe(false)
  expect(target.y).toBeCloseTo(.5)
})
