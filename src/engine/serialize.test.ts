import baselineSteps from '../content/__fixtures__/am5-steps-f852c9e.json'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { put, turns } from '../content/am5/cooler'
import { lever, plate, selectPosition } from '../content/am5/flags'
import { nextStep } from './guide'
import { completeState, demoState, stateForStep } from './presets'
import { anchored } from './__fixtures__/anchored'
import { route } from './__fixtures__/route'
import { mini } from './__fixtures__/mini'
import { deserializeState, serializeState } from './serialize'
import type { BuildState } from './types'

const state: BuildState = {
  placements: { cpu: { slot: 'mb.cpuSocket', rotation: 0 } },
  flags: { ...mini.initialFlags, 'mb.socket.open': true },
}

function encode(payload: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

it('round-trips UTF-8 state using version 4 base64url JSON', () => {
  const content = { ...mini, initialFlags: { ...mini.initialFlags, '测试🎛': true } }
  const unicodeState = { ...state, flags: { ...state.flags, '测试🎛': false } }
  const str = serializeState(unicodeState)
  expect(str).toMatch(/^[A-Za-z0-9_-]+$/)
  const binary = atob(str.replaceAll('-', '+').replaceAll('_', '/'))
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual({ v: 4, ...unicodeState })
  expect(deserializeState(content, str)).toEqual(unicodeState)
})

it('rejects a fixed part even if its slot kind matches', () => {
  const parts = mini.parts.map(part => part.id === 'cpu' ? { ...part, fixed: true } : part)
  expect(deserializeState({ ...mini, parts }, serializeState(state))).toBeNull()
})

it('rejects a slot kind the part cannot use', () => {
  const placements = { ram1: state.placements.cpu }
  expect(deserializeState(mini, serializeState({ ...state, placements }))).toBeNull()
})

it('rejects two compatible parts occupying the same slot', () => {
  const parts = [...mini.parts, { ...mini.parts.find(part => part.id === 'cpu')!, id: 'cpu2' }]
  const placements = { ...state.placements, cpu2: state.placements.cpu }
  expect(deserializeState({ ...mini, parts }, serializeState({ ...state, placements }))).toBeNull()
})

it.each(['ghost', 'constructor'])('rejects undeclared flag %s', name => {
  expect(deserializeState(mini, serializeState({ ...state, flags: { [name]: true } }))).toBeNull()
})

it('fills missing flags with defaults and preserves explicit overrides', () => {
  const flags = { 'mb.socket.open': true }
  expect(deserializeState(mini, serializeState({ ...state, flags }))).toEqual(state)
})

it('rejects garbage', () => {
  expect(deserializeState(mini, 'garbage')).toBeNull()
})

it('rejects unknown versions', () => {
  expect(deserializeState(mini, encode({ v: 5, ...state }))).toBeNull()
})

it('restores old AM5 links with installed components on the board at desk.board', () => {
  const old = baselineSteps['s.coolerFilm']
  expect(old.placements.cpu.slot).toBe('mb.cpuSocket')
  expect(deserializeState(am5Content, encode({ v: 1, ...old }))).toEqual({
    flags: { ...am5Content.initialFlags, ...old.flags }, placements: { ...am5Content.initialPlacements, ...old.placements },
  })
})

it.each(['psu', 'psuBracket', 'pciCover2', 'pciCover3'])('rejects a v4 link missing the anchored %s', id => {
  const placements = { ...am5Content.initialPlacements }
  delete placements[id]
  expect(deserializeState(am5Content, encode({ v: 4, placements, flags: {} }))).toBeNull()
})

it('restores a 3a-1 v2 link with its original nine fully tightened standoffs', () => {
  const holes = ['F', 'J', 'M', 'C', 'L', 'A', 'G', 'K', 'H']
  const placements = { motherboard: { slot: 'desk.board', rotation: 0 }, glassPanel: { slot: 'case.side', rotation: 0 },
    ...Object.fromEntries(holes.map(h => ['standoff.' + h, { slot: 'case.hole.' + h, rotation: 0 }])) }
  const state = deserializeState(am5Content, encode({ v: 2, placements, flags: {} }))
  expect(state?.placements).toEqual({ ...placements,
    psu: { slot: 'bench.psuDesk', rotation: 0 }, psuBracket: { slot: 'case.psuBracket', rotation: 0 },
    pciCover2: { slot: 'case.pci2', rotation: 0 }, pciCover3: { slot: 'case.pci3', rotation: 0 },
  })
  for (const hole of holes) {
    expect([0, 1, 2, 3].map(k => state?.flags['case.hole.' + hole + '.turn' + k])).toEqual([false, false, false, true])
  }
})

it('round-trips an empty ATX hole and a partly tightened locator in an extra hole', () => {
  const moved = demoState(am5Content, { base: 's.boardIntoCase', actions: [
    ...turns('case.hole.H', 2, 1, 0), put('standoff.H', 'case.hole.R'), ...turns('case.hole.R', 1),
  ] })
  expect(moved.flags['case.hole.H.turn0']).toBe(true)
  expect(moved.flags['case.hole.R.turn1']).toBe(true)
  expect(deserializeState(am5Content, serializeState(moved))).toEqual(moved)
})

const chip = { slot: 'board.s', rotation: 0 as const }
const movedBoard = { slot: 'root.b', rotation: 0 as const }

it.each([1, 2, 3])('restores a v%i chip placement on a missing anchored host', v => {
  const link = encode({ v, placements: { chip }, flags: {} })
  expect(deserializeState(anchored, link)).toEqual({
    placements: { chip, board: { slot: 'root.a', rotation: 0 } }, flags: {},
  })
})

it.each([1, 2, 3, 4])('preserves an explicitly moved anchored board in v%i', v => {
  const moved = { placements: { chip, board: movedBoard }, flags: {} }
  expect(deserializeState(anchored, encode({ v, ...moved }))).toEqual(moved)
})

it.each([1, 2, 3])('rejects a v%i link when another part occupies the missing anchor’s home', v => {
  const spare = { ...anchored.parts.find(part => part.id === 'board')!, id: 'spare', anchored: false }
  const content = { ...anchored, parts: [...anchored.parts, spare] }
  const link = encode({ v, placements: { spare: { slot: 'root.a', rotation: 0 } }, flags: {} })
  expect(deserializeState(content, link)).toBeNull()
})

it.each([2, 3, 4])('keeps an initially installed ordinary part in the tray when restoring v%i', v => {
  const content = { ...anchored, initialPlacements: { ...anchored.initialPlacements, chip } }
  const removed = { placements: { board: movedBoard }, flags: {} }
  expect(deserializeState(content, encode({ v, ...removed }))).toEqual(removed)
})

it('rejects an unknown part', () => {
  expect(deserializeState(mini, encode({ v: 1, ...state, placements: { ghost: state.placements.cpu } }))).toBeNull()
})

it('rejects an unknown slot', () => {
  expect(deserializeState(mini, encode({ v: 1, ...state, placements: { cpu: { slot: 'ghost', rotation: 0 } } }))).toBeNull()
})

it.each([45, '90', null])('rejects invalid rotation %j', rotation => {
  expect(deserializeState(mini, encode({ v: 1, ...state, placements: { cpu: { slot: 'mb.cpuSocket', rotation } } }))).toBeNull()
})

it.each([null, { placements: [] }, { flags: [] }, { flags: { 'mb.socket.open': 1 } }, { placements: { cpu: null } }])(
  'rejects malformed state %j', override => {
    const payload = override === null ? null : { v: 1, ...state, ...override }
    expect(deserializeState(mini, encode(payload))).toBeNull()
  },
)

it.each([
  ['two lever positions', { [lever.open]: true }],
  ['no plate position', { [plate.flat]: false }],
  ['held pressed lever', selectPosition(lever, 'pressed')],
  ['held down lever', selectPosition(lever, 'down')],
])('rejects an AM5 link with %s', (_case, flags) => {
  const encoded = serializeState({ placements: { ...am5Content.initialPlacements }, flags })
  expect(deserializeState(am5Content, encoded)).toBeNull()
})

it('round-trips the AM5 lock lever step preset', () => {
  const preset = stateForStep(am5Content, 's.lockLever')
  expect(deserializeState(am5Content, serializeState(preset))).toEqual(preset)
})

it('checks occupied-slot invariants on decode and preserves placement-time guards', () => {
  const c = structuredClone(route)
  const header = c.slots.find(s => s.id === 'room.header')!
  header.requires = { placed: 'box', in: 'room.a' }
  const saved: BuildState = { flags: {}, placements: { ...c.initialPlacements, tip: { slot: header.id, rotation: 0 } } }
  expect(deserializeState(c, serializeState(saved))).toBeNull()
  saved.placements.box = { slot: 'room.b', rotation: 0 }
  expect(deserializeState(c, serializeState(saved))).toEqual(saved)
  delete saved.placements.tip
  saved.placements.box = { slot: 'room.a', rotation: 0 }
  expect(deserializeState(c, serializeState(saved))).toEqual(saved)
})

it('opens a completed pre-GPU v3 link at the two original tight PCI covers', () => {
  const before = demoState(am5Content, { base: 's.atx24Mb', actions: [put('atx24Mb', 'mb.atxPwr')] })
  delete before.placements.pciePsu
  const placements = { ...before.placements }
  delete placements.pciCover2
  delete placements.pciCover3
  const flags = Object.fromEntries(Object.entries(before.flags).filter(([id]) => !/^(pcie\.|gpu\.|mb\.pcieLatch\.|case\.pciScrew)/.test(id)))
  const restored = deserializeState(am5Content, encode({ v: 3, placements, flags }))
  expect(restored).toEqual(before)
  expect(restored?.placements).toMatchObject({ pciCover2: { slot: 'case.pci2' }, pciCover3: { slot: 'case.pci3' } })
  expect(restored?.flags).toMatchObject({ 'case.pciScrew2.turn2': true, 'case.pciScrew3.turn2': true, 'mb.pcieLatch.open': true })
  expect(nextStep(am5Content, restored!)?.id).toBe('s.pciScrews')
})

it('round-trips the installed card or partially loosened screws and rejects inconsistent v4 groups', () => {
  const installed = completeState(am5Content)
  const partial = demoState(am5Content, { base: 's.glassOn', actions: turns('case.pciScrew2', 1) })
  for (const state of [installed, partial]) {
    expect(deserializeState(am5Content, serializeState(state))).toEqual(state)
  }
  for (const flag of ['mb.pcieLatch.open', 'case.pciScrew2.turn0', 'case.pciScrew3.turn1']) {
    const invalid = { ...installed, flags: { ...installed.flags, [flag]: true } }
    expect(deserializeState(am5Content, serializeState(invalid))).toBeNull()
  }
})

it('rejects a seated GPU flag with an empty PCIEX16_1 slot', () => {
  const empty = stateForStep(am5Content, 's.gpuSeat')
  expect(deserializeState(am5Content, serializeState(empty))).toEqual(empty)
  const stray = { ...empty, flags: { ...empty.flags, 'gpu.seated': true } }
  expect(deserializeState(am5Content, serializeState(stray))).toBeNull()
})
