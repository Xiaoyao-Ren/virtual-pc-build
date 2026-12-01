import { caseGestures } from './case'
import { coolerGestures, cpuBlocked, all, not, towerSeated } from './cooler'
import { m2Gestures } from './m2'
import type { Cond, GestureStage, LiveTrack, Vec3 } from '../../engine/types'
import { coverRaised, coverStored, isSet, lever, leverHalfOpen, plate } from './flags'
import {
  leverHingeNode, leverIn, leverLocked, leverOut, leverPressed, leverRaised, leverReleased,
  leverSwingNode, plateFlat, plateHingeNode, plateRaised, plateResting, plateRestingBare,
} from './poses'
import { dimmInteractions } from './dimm-interactions'
import { cpuPlaced } from './slots'

export const leverHandle = 'HANDLE_mb.socket.lever'
export const plateHandle = 'HANDLE_mb.socket.plate'

const canLower: Cond = { any: [isSet(lever.open), leverHalfOpen] }
const coverPresent: Cond = { flag: coverStored, is: false }
const popCover: Cond = { all: [cpuPlaced, coverPresent] }
const lowerLever: LiveTrack = { node: leverHingeNode, from: leverRaised, to: leverPressed }

// Axes use the moving handle's local glTF frame. At +110° the handle's local
// -Y points above the board. The +Z component keeps the return stroke boardward.
const push = {
  handle: leverHandle, axis: [0, -1 / Math.sqrt(5), 2 / Math.sqrt(5)] as Vec3, distance: 0.024, resistance: 2,
  label: '握稳压杆，向下压到底', wrongHint: '扶稳主板，握住压杆向主板方向压到底。遇到异常阻力先停手，复查对位。',
}
const tuck = {
  handle: leverHandle, axis: [-1, 0, 0] as Vec3, distance: 0.03, sound: 'snap' as const,
  label: '往里勾回挂钩', wrongHint: '保持下压，把压杆末端往插槽一侧拨进挂钩。',
  live: [
    { node: leverSwingNode, from: leverOut, to: leverIn },
    { node: leverHingeNode, from: leverPressed, to: leverLocked, range: [0.9, 1] },
  ] satisfies LiveTrack[],
}
const closePlate = {
  handle: plateHandle, axis: [0, -1 / Math.sqrt(5), -2 / Math.sqrt(5)] as Vec3, distance: 0.048,
  label: '合上载板', wrongHint: '握住载板下沿，往插槽方向翻下来。',
}

type StageSpec = Omit<GestureStage, 'id' | 'part' | 'action'>
export const socketStages = {
  'lever.press': {
    handle: leverHandle, when: isSet(lever.locked), axis: [0, -1, 0], distance: 0.03, resistance: 1.5,
    label: '先往下压', wrongHint: '先握住压杆末端，朝主板轻压到能脱钩。',
    live: [{ node: leverHingeNode, from: leverLocked, to: leverPressed }],
  },
  'lever.unhook': {
    handle: leverHandle, when: isSet(lever.pressed), axis: [1, 0, 0], distance: 0.03, sound: 'click',
    label: '往外拨，脱开挂钩', wrongHint: '一直握住末端，保持下压，向内存侧拨出挂钩。',
    live: [
      { node: leverSwingNode, from: leverIn, to: leverOut },
      { node: leverHingeNode, from: leverPressed, to: leverReleased, range: [0.9, 1] },
    ],
  },
  'lever.raise': {
    handle: leverHandle, when: leverHalfOpen, axis: [0, 1, 0], distance: 0.041,
    label: '往上抬起', wrongHint: '压杆已脱钩，握住末端向后上方抬起。',
    live: [{ node: leverHingeNode, from: leverReleased, to: leverRaised }],
  },
  'plate.open': {
    handle: plateHandle, when: { all: [isSet(lever.open), { any: [isSet(plate.flat), isSet(plate.resting)] }] },
    axis: [0, 1, 0], distance: 0.05, label: '勾住载板下沿往上翻', wrongHint: '勾住载板靠近压杆转轴的下沿，向上翻开。',
    live: [{ node: plateHingeNode, from: plateFlat, to: plateRaised }],
  },
  'plate.closeOnCpu': {
    ...closePlate, when: { all: [isSet(plate.open), cpuPlaced] },
    live: [{ node: plateHingeNode, from: plateRaised, to: plateResting }],
  },
  'plate.closeEmpty': {
    ...closePlate, when: { all: [isSet(plate.open), { not: cpuPlaced }] },
    live: [{ node: plateHingeNode, from: plateRaised, to: plateFlat }],
  },
  // For flatten and retry, startTracks replaces the plateResting origin with the plate's current pose.
  'lever.pushDown.flatten': {
    ...push, when: { all: [isSet(lever.open), isSet(plate.resting)] },
    live: [lowerLever, { node: plateHingeNode, from: plateResting, to: plateFlat, range: [0.7, 1] }],
  },
  'lever.pushDown.retry': {
    ...push, distance: 0.022, when: { all: [leverHalfOpen, isSet(plate.resting)] },
    // The half-open lever starts at the cam contact, already in the final part of its travel.
    live: [
      { node: leverHingeNode, from: leverReleased, to: leverPressed },
      { node: plateHingeNode, from: plateResting, to: plateFlat },
    ],
  },
  'lever.pushDown': {
    ...push, when: { all: [canLower, isSet(plate.flat)] }, live: [lowerLever],
  },
  'lever.tuck.popCover': { ...tuck, when: { all: [isSet(lever.down), popCover] } },
  'lever.tuck': { ...tuck, when: { all: [isSet(lever.down), { not: popCover }] } },
} satisfies Record<string, StageSpec>

export const gestures: GestureStage[] = [
  ...Object.entries(socketStages).flatMap(([id, stage]): GestureStage[] => {
    const gesture = { id, action: id, part: 'motherboard', ...stage, when: all(not(towerSeated), stage.when) }
    if (id !== 'plate.closeOnCpu') return [gesture]
    // startTracks takes each stroke's origin from the current pose. Only the closing endpoint varies.
    return [
      { ...gesture, when: { all: [gesture.when, { flag: coverRaised, is: false }] } },
      { ...gesture, id: id + '.bare', when: { all: [gesture.when, isSet(coverRaised)] },
        live: [{ node: plateHingeNode, from: plateRaised, to: plateRestingBare }] },
    ]
  }),
  ...dimmInteractions.flatMap(slot => slot.gestures),
  ...m2Gestures,
  ...[leverHandle, plateHandle].map((handle): GestureStage => ({
    id: handle + '.coolerBlocked', handle, part: 'motherboard', when: towerSeated,
    axis: [0, 1, 0], distance: 0.07, live: [], wrongHint: cpuBlocked.reason, sources: cpuBlocked.sources,
  })),
  ...coolerGestures,
  ...caseGestures,
]
