import { fanSlots } from './fans'
import { frontPanelSlots } from './frontpanel'
import { gpuSlots } from './gpu'
import { cableSlots } from './cables'
import { psuSlots } from './psu'
import { caseSlots } from './case'
import { coolerSlots, cpuBlocked } from './cooler'
import { m2Slots } from './m2'
import type { Cond, SlotDef } from '../../engine/types'
import { dimmEnds, dimmNames, dimmSlot, isSet, latchEnds, latchOpen, lever, plate, seatFlag, type DimmEnd, type DimmName } from './flags'

export const cpuSlot = 'mb.cpuSocket'
export const cpuPlaced: Cond = { placed: 'cpu', in: cpuSlot }
export { dimmSlot, latchEnds }
const socketOpen: Cond = { all: [isSet(lever.open), isSet(plate.open)] }

export function latchesOpen(name: DimmName, latches = latchEnds[dimmSlot(name)]): Cond {
  return { all: latches.map(end => isSet(latchOpen(name, end))) }
}

export function seated(name: DimmName): Cond {
  return { all: dimmEnds.map(end => isSet(seatFlag(name, end))) }
}

export function makeDimmSlot(name: DimmName, latches: DimmEnd[]): SlotDef {
  const open = latchesOpen(name, latches)
  return {
    id: dimmSlot(name), kind: 'dimm', host: 'motherboard', marker: { center: [0, .0051, 0], size: [.13455, .0058] },
    requires: open, blockedReason: '先打开内存槽的卡扣',
    validRotation: 0, rotationReason: '转动内存条，让金手指上的缺口对准插槽里的定位条。',
    removeRequires: open, removeBlockedReason: `先向外拨开 ${name} 的卡扣，再取出内存条。`,
    resetOnVacate: [...dimmEnds.map(end => seatFlag(name, end)), dimmSlot(name) + '.ejected'],
  }
}

export const slots: SlotDef[] = [
  { id: 'desk.board', dropZone: 'desk', kind: 'motherboard', host: 'bench', validRotation: 0 },
  {
    id: cpuSlot, kind: 'cpu', host: 'motherboard', marker: { center: [0, 0, 0], size: [.04, .04] },
    requires: socketOpen, blockedReason: '先下压压杆，向外拨开挂钩并抬起，再翻开金属载板。',
    validRotation: 0, rotationReason: '转动 CPU，让两侧豁口对准插槽凸起，金色三角对准插槽三角。',
    removeBlockers: [cpuBlocked], removeRequires: socketOpen, removeBlockedReason: '先抬起压杆并翻开金属载板，再拿起 CPU。',
  },
  ...dimmNames.map(name => makeDimmSlot(name, latchEnds[dimmSlot(name)])),
  ...m2Slots,
  ...coolerSlots,
  ...caseSlots,
  ...psuSlots,
  ...cableSlots,
  ...gpuSlots,
  ...frontPanelSlots,
  ...fanSlots,
]
