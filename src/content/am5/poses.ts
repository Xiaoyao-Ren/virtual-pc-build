import { casePoses } from './case'
import { coolerPoses } from './cooler'
import { m2Poses } from './m2'
import type { Axis, Cond, PivotPoses, Transform } from '../../engine/types'
import { coverRaised, coverStored, dimmEnds, dimmNames, dimmSlot, isSet, latchEnds, latchOpen, lever, leverHalfOpen, plate,
  seatFlag, type DimmEnd, type DimmName } from './flags'
import { dimmParts } from './parts'

export const leverSwingNode = 'PIVOT_mb.socket.leverUnhook'
export const leverHingeNode = 'PIVOT_mb.socket.leverOpen'
export const plateHingeNode = 'PIVOT_mb.socket.plateOpen'
export const PLATE_RESTING_DEG = -2.86284 // First IHS/cover contact, exported as plate pivot extras.restingDeg.
export const PLATE_RESTING_BARE_DEG = 0 // At flat, the bare plate still clears the IHS flange by 0.015 mm.

const rotate = (axis: Axis, deg: number): Transform => ({ rot: [{ axis, deg }] })
export const leverIn = rotate('y', 0)
export const leverOut = rotate('y', -5) // The tip points toward -Z. Negative yaw clears the hook toward +X.
export const leverLocked = rotate('x', 0)
export const leverPressed = rotate('x', -2)
export const leverReleased = rotate('x', 18)
export const leverRaised = rotate('x', 110)
export const plateFlat = rotate('x', 0)
export const plateResting = rotate('x', PLATE_RESTING_DEG)
export const plateRestingBare = rotate('x', PLATE_RESTING_BARE_DEG)
export const plateRaised = rotate('x', -95)

const always: Cond = { all: [] }
export const dimmLiftNode = 'PIVOT_dimm.lift'
export const tiltNode = (end: DimmEnd) => 'PIVOT_dimm.tilt' + end.toUpperCase()
const looseHeight = 0.004
export const dimmRaised: Transform = { pos: [0, looseHeight, 0] }
export const dimmDown: Transform = { pos: [0, 0, 0] }
export const dimmLevel = rotate('z', 0)
// A 4 mm difference across the 133.35 mm PCB. Rotate around the seated end.
const tiltDegrees = Math.asin(looseHeight / 0.13335) * 180 / Math.PI
export const dimmTilt = { a: rotate('z', -tiltDegrees), b: rotate('z', tiltDegrees) }
export const latchClosed = rotate('x', 0)
// The shipped latch first clears a raised, level PCB at 8.5°, or a tilted one at 7.1°.
export const latchJammed = { a: rotate('x', -8.6), b: rotate('x', 8.6) }
// Both latch pivots use motherboard +X. Rotating upright +Y toward the a end
// (board -Z) takes -25°; a mirrored b latch opens toward board +Z at +25°.
export const latchRaised = { a: rotate('x', -25), b: rotate('x', 25) }

export function raisedModuleEnd(name: DimmName, end: DimmEnd): Cond {
  return { all: [{ occupied: dimmSlot(name) }, { flag: seatFlag(name, end), is: false }] }
}

function latchPoses(name: DimmName, end: DimmEnd): PivotPoses {
  const flag = latchOpen(name, end)
  return { part: 'motherboard', node: 'PIVOT_' + flag, rules: [
    { when: isSet(flag), pose: latchRaised[end] },
    { when: raisedModuleEnd(name, end), pose: latchJammed[end] },
    { when: always, pose: latchClosed },
  ] }
}

export const poses: PivotPoses[] = [
  {
    part: 'motherboard', node: leverSwingNode, rules: [
      { when: { any: [leverHalfOpen, isSet(lever.open), isSet(lever.down)] }, pose: leverOut },
      { when: always, pose: leverIn },
    ],
  },
  {
    part: 'motherboard', node: leverHingeNode, rules: [
      { when: isSet(lever.open), pose: leverRaised },
      { when: leverHalfOpen, pose: leverReleased },
      { when: { any: [isSet(lever.pressed), isSet(lever.down)] }, pose: leverPressed },
      { when: always, pose: leverLocked },
    ],
  },
  {
    part: 'motherboard', node: plateHingeNode, rules: [
      { when: isSet(plate.open), pose: plateRaised },
      { when: { all: [isSet(plate.resting), isSet(coverRaised)] }, pose: plateRestingBare },
      { when: isSet(plate.resting), pose: plateResting },
      { when: always, pose: plateFlat },
    ],
  },
  {
    part: 'motherboard', node: 'PIVOT_mb.socket.coverRaised', rules: [
      { when: isSet(coverRaised), pose: { pos: [0, 0.005, 0] } },
      { when: always, pose: { pos: [0, 0, 0] } },
    ],
  },
  {
    part: 'motherboard', node: 'PIVOT_mb.socket.coverStored', rules: [
      { when: isSet(coverStored), pose: { visible: false } },
      { when: always, pose: { visible: true } },
    ],
  },
  ...dimmNames.flatMap(name => latchEnds[dimmSlot(name)].map(end => latchPoses(name, end))),
  ...dimmParts.map(({ id: part }): PivotPoses => ({ part, node: dimmLiftNode, rules: [
    { when: { any: dimmNames.map(name => ({ all: [{ placed: part, in: dimmSlot(name) },
      { not: { all: dimmEnds.map(end => isSet(seatFlag(name, end))) } }] })) }, pose: dimmRaised },
    { when: always, pose: dimmDown },
  ] })),
  ...m2Poses,
  ...coolerPoses,
  ...casePoses,
]
