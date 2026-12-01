import type { Cond, FlagId, SlotId } from '../../engine/types'

export const lever = {
  locked: 'mb.socket.lever.locked',
  pressed: 'mb.socket.lever.pressed',
  released: 'mb.socket.lever.released',
  sprung: 'mb.socket.lever.sprung',
  open: 'mb.socket.lever.open',
  down: 'mb.socket.lever.down',
}
export const plate = {
  flat: 'mb.socket.plate.flat',
  open: 'mb.socket.plate.open',
  resting: 'mb.socket.plate.resting',
}
export const coverRaised = 'mb.socket.coverRaised'
export const coverStored = 'mb.socket.coverStored'

export const dimmNames = ['A1', 'A2', 'B1', 'B2'] as const
export type DimmName = typeof dimmNames[number]
export const dimmEnds = ['a', 'b'] as const
export type DimmEnd = typeof dimmEnds[number]
export const dimmSlot = (name: DimmName) => 'mb.dimm.' + name
export const latchEnds: Record<SlotId, DimmEnd[]> = Object.fromEntries(dimmNames.map(name => [dimmSlot(name), ['a']]))
export const latchOpen = (name: DimmName, end: DimmEnd = 'a') => dimmSlot(name) + (end === 'a' ? '.latchOpen' : '.latchOpenB')
export const seatFlag = (name: DimmName, end: DimmEnd) => dimmSlot(name) + '.seat' + end.toUpperCase()

export function dimmInitialFlags(name: DimmName, latches: DimmEnd[]): Record<FlagId, boolean> {
  const flags = [dimmSlot(name) + '.ejected', ...dimmEnds.map(end => seatFlag(name, end)), ...latches.map(end => latchOpen(name, end))]
  return Object.fromEntries(flags.map(flag => [flag, false]))
}

export const isSet = (flag: FlagId): Cond => ({ flag, is: true })
export const leverHalfOpen: Cond = { any: [isSet(lever.released), isSet(lever.sprung)] }
export const m2Slot = 'mb.m2_1'
export const m2PadSlot = m2Slot + '.pad'
export const m2Heatsink = { onBoard: m2Slot + '.heatsink.onBoard', onDesk: m2Slot + '.heatsink.onDesk' }
export const m2ScrewIds = ['A', 'B'] as const
export type ScrewId = typeof m2ScrewIds[number]
export const m2Screw = (id: ScrewId) => {
  const prefix = m2Slot + '.screw' + id + '.turn'
  return { turn0: prefix + 0, turn1: prefix + 1, turn2: prefix + 2, turn3: prefix + 3 }
}
export const m2Film = m2Slot + '.film.on'
export const m2LatchOpen = m2Slot + '.latch.open'
export const m2Ssd = { inserted: m2Slot + '.ssd.inserted', pressed: m2Slot + '.ssd.pressed', latched: m2Slot + '.ssd.latched' }

export const sides = ['E', 'W'] as const
export const ends = ['N', 'S'] as const
export const hookId = (end: string) => 'mb.cooler.hook' + end
export const hookPositions = (end: string) => ({ onBoard: hookId(end) + '.onBoard', onDesk: hookId(end) + '.onDesk' })
export const hookScrew = (end: string, side: string) => hookId(end) + '.screw' + side
export const bracketScrew = (side: string, end: string) => 'cooler.bracket' + side + '.screw' + end
export const spring = (side: string) => 'cooler.spring' + side
export const clip = (side: string) => 'cooler.fan.clip' + side
export const film = 'cooler.film.on'
export const paste = { none: 'mb.cpu.paste.none', stroke1: 'mb.cpu.paste.stroke1', x: 'mb.cpu.paste.x', used: 'mb.cpu.paste.used' }
export const turnFlags = (id: string, max: number) =>
  Array.from({ length: max + 1 }, (_, i) => id + '.turn' + i)
export function initialTurn(id: string, turns: number, initial: number) {
  return Object.fromEntries(turnFlags(id, turns).map((flag, k) => [flag, k === initial]))
}
export const boardPhase = { staged: 'case.board.staged', pushed: 'case.board.pushed', seated: 'case.board.seated' }
export const psuBracketPhase = { seated: 'psu.bracket.seated', pulled: 'psu.bracket.pulled' }
export const psuPhase = { staged: 'case.psu.staged', inserted: 'case.psu.inserted' }
export const rearFanScrewIds = [1, 2, 3, 4].map(i => 'rearFan.screw' + i)
export const psuThumbIds = ['psuBracket.thumbT', 'psuBracket.thumbB']
export const psuScrewIds = [1, 2, 3, 4].map(i => 'psuScrew.' + i)
export const psuFlagGroups = [
  selectPosition(psuBracketPhase, 'seated'), selectPosition(psuPhase, 'staged'),
  ...psuThumbIds.map(id => initialTurn(id, 2, 2)), ...psuScrewIds.map(id => initialTurn(id, 2, 0)),
]

export const gpuSlot = 'mb.pcie16_1'
export const gpuSeated = 'gpu.seated'
export const twoSeated = 'pcie.twoSeated'
export const pcieLatch = { open: 'mb.pcieLatch.open', closed: 'mb.pcieLatch.closed' }
export const pciRows = [2, 3] as const
export const pciScrew = (row: number) => 'case.pciScrew' + row
const pciGroups = [selectPosition(pcieLatch, 'open'), ...pciRows.map(row => initialTurn(pciScrew(row), 2, 2))]
export const gpuInitialFlags: Record<FlagId, boolean> = Object.assign({ [gpuSeated]: false, [twoSeated]: false }, ...pciGroups)

const coolerInitial = [
  selectPosition(paste, 'none'),
  ...ends.map(end => selectPosition(hookPositions(end), 'onBoard')),
  ...ends.flatMap(end => sides.map(side => initialTurn(hookScrew(end, side), 2, 2))),
  ...sides.flatMap(side => ends.map(end => initialTurn(bracketScrew(side, end), 2, 0))),
  ...sides.map(side => initialTurn(spring(side), 4, 0)),
]

export const oneHot: FlagId[][] = [Object.values(lever), Object.values(plate), Object.values(m2Heatsink),
  ...m2ScrewIds.map(id => Object.values(m2Screw(id))), ...[...coolerInitial, ...pciGroups].map(group => Object.keys(group))]

// Each transition writes the entire group, including positions it leaves.
export function selectPosition<T extends string>(group: Record<T, FlagId>, position: T): Record<FlagId, boolean> {
  return Object.fromEntries(Object.values(group).map(flag => [flag, flag === group[position]]))
}
export const powerInitialFlags = {
  'power.ac': false, 'power.switch': false, 'power.on': false, 'power.attempt': false,
  'display.gpu': false, 'display.board': false,
}
export const initialFlags: Record<FlagId, boolean> = {
  ...Object.assign({}, ...coolerInitial), ...gpuInitialFlags, ...powerInitialFlags,
  [film]: true, [clip('E')]: false, [clip('W')]: false,
  ...selectPosition(lever, 'locked'),
  ...selectPosition(plate, 'flat'),
  [coverRaised]: false,
  [coverStored]: false,
  ...selectPosition(m2Heatsink, 'onBoard'),
  ...selectPosition(m2Screw('A'), 'turn3'),
  ...selectPosition(m2Screw('B'), 'turn3'),
  [m2Film]: true, [m2LatchOpen]: false,
  [m2Ssd.inserted]: false, [m2Ssd.pressed]: false, [m2Ssd.latched]: false,
  ...Object.assign({}, ...dimmNames.map(name => dimmInitialFlags(name, latchEnds[dimmSlot(name)]))),
}
