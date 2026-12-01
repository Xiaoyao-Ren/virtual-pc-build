import { expect, it } from 'vitest'
import { anchored } from './__fixtures__/anchored'
import { mini } from './__fixtures__/mini'
import { route } from './__fixtures__/route'
import { tether } from './__fixtures__/tether'
import { deserializeState, serializeState } from './serialize'
import { validateContent } from '../content/validate'
import {
  applyAction, canLift, createInitialState, REASON_ANCHORED, REASON_NOT_PLACED, REASON_OCCUPIED,
  REASON_UNKNOWN, REASON_WRONG_KIND, REASON_WRONG_ROTATION_DEFAULT,
} from './apply'
import type { Action, ApplyResult, BuildState, Content } from './types'

function frozenCopy<T>(value: T): T {
  function freeze(node: unknown) {
    if (node && typeof node === 'object') {
      Object.values(node).forEach(freeze)
      Object.freeze(node)
    }
  }
  const copy = structuredClone(value)
  freeze(copy)
  return copy
}

function act(state: BuildState, action: Action, content: Content = mini) {
  const input = frozenCopy(state)
  const result = applyAction(frozenCopy(content), input, frozenCopy(action))
  if (!result.ok) expect(result.state).toBe(input)
  return result
}

function success(result: ApplyResult) {
  expect(result.ok).toBe(true)
  return result.state
}

const initial = () => createInitialState(frozenCopy(mini))
const open = () => success(act(initial(), { type: 'do', action: 'mb.socket.open' }))
const cpu: Action = { type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 }
const ram: Action = { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 }
const latch: Action = { type: 'do', action: 'mb.dimm.A2.latch' }
const latched = () => success(act(success(act(initial(), ram)), latch))
const closedCpu = () => success(act(success(act(open(), cpu)), { type: 'do', action: 'mb.socket.close' }))

it('starts with empty placements and a copy of the initial flags', () => {
  const content = frozenCopy(mini)
  const state = createInitialState(content)
  expect(state).toEqual({ placements: {}, flags: content.initialFlags })
  expect(state.flags).not.toBe(content.initialFlags)
})

const placeChip: Action = { type: 'place', part: 'chip', slot: 'board.s', rotation: 0 }
const moveBoard: Action = { type: 'place', part: 'board', slot: 'root.b', rotation: 0 }

it('starts with a copy of the initial board placement', () => {
  const state = createInitialState(anchored)
  expect(state.placements).toEqual({ board: { slot: 'root.a', rotation: 0 } })
  expect(state.placements).not.toBe(anchored.initialPlacements)
})

it('can lift an anchored board but cannot return it to the tray', () => {
  const state = createInitialState(anchored)
  expect(canLift(anchored, state, 'board')).toEqual({ ok: true })
  expect(act(state, { type: 'remove', part: 'board' }, anchored)).toEqual({ ok: false, state, reason: REASON_ANCHORED })
  expect(REASON_ANCHORED).toBe('这个零件只能换位置，不能放回零件区')
})

it('keeps the chip seated when the board moves between mounts', () => {
  const state = success(act(createInitialState(anchored), placeChip, anchored))
  expect(success(act(state, moveBoard, anchored)).placements).toEqual({
    board: { slot: 'root.b', rotation: 0 }, chip: { slot: 'board.s', rotation: 0 },
  })
})

it('reports the same source blocker when lifting or moving an anchored board', () => {
  const reason = '先取下芯片'
  const slots = anchored.slots.map(slot => slot.id === 'root.a'
    ? { ...slot, removeBlockers: [{ when: { placed: 'chip' }, reason, sources: [] }] } : slot)
  const content = { ...anchored, slots }
  const state = success(act(createInitialState(content), placeChip, content))
  expect(canLift(content, state, 'board')).toEqual({ ok: false, reason })
  expect(act(state, moveBoard, content)).toEqual({ ok: false, state, reason })
})

it('accepts initial positions for an anchored board and an ordinary chip', () => {
  const initialPlacements = { ...anchored.initialPlacements, chip: { slot: 'board.s', rotation: 0 as const } }
  expect(validateContent({ ...anchored, initialPlacements })).toEqual([])
})

const mountA = { slot: 'root.a', rotation: 0 as const }
const mountB = { slot: 'root.b', rotation: 0 as const }

it.each<[BuildState['placements'], RegExp]>([
  [{ board: mountA, ghost: mountB }, /未知零件.*ghost/],
  [{ board: { slot: 'unknown', rotation: 0 } }, /未知槽位.*unknown/],
  [{ board: { slot: 'board.s', rotation: 0 } }, /board.*种类不匹配/],
  [{ board: mountA, chip: mountA }, /root\.a.*重复占用/],
  [{}, /锚定零件 board 缺少初始位置/],
  [{ board: mountA, root: mountB }, /固定零件 root/],
])('reports invalid initial placements %j', (initialPlacements, issue) => {
  expect(validateContent({ ...anchored, initialPlacements }).join(' ')).toMatch(issue)
})

it('blocks CPU placement while the socket is closed', () => {
  const state = initial()
  expect(act(state, cpu)).toEqual({ ok: false, state, reason: '先打开CPU插槽扣具' })
})

it('explains the CPU orientation when the socket is open', () => {
  expect(act(open(), { ...cpu, rotation: 90 })).toMatchObject({ ok: false, reason: '方向不对，对准三角标记' })
})

it('places an aligned CPU in the open socket', () => {
  expect(success(act(open(), cpu)).placements.cpu).toEqual({ slot: 'mb.cpuSocket', rotation: 0 })
})

it('blocks placing a CPU in a DIMM slot', () => {
  expect(act(initial(), { ...cpu, slot: 'mb.dimm.A2' })).toMatchObject({ ok: false, reason: REASON_WRONG_KIND })
})

it('blocks a second DIMM in an occupied slot', () => {
  const first = mini.parts.find(part => part.id === 'ram1')!
  const content = { ...mini, parts: [...mini.parts, { ...first, id: 'ram2' }] }
  expect(act(success(act(initial(), ram)), { ...ram, part: 'ram2' }, content))
    .toMatchObject({ ok: false, reason: REASON_OCCUPIED })
})

it('resets the latch when removing a DIMM', () => {
  const state = latched()
  expect(state.flags['mb.dimm.A2.latched']).toBe(true)
  const removed = success(act(state, { type: 'remove', part: 'ram1' }))
  expect(removed.flags['mb.dimm.A2.latched']).toBe(false)
  expect(removed.placements).toEqual({})
})

it('requires opening the socket before removing its CPU', () => {
  expect(canLift(mini, closedCpu(), 'cpu')).toEqual({ ok: false, reason: '先打开扣具再取CPU' })
  expect(act(closedCpu(), { type: 'remove', part: 'cpu' })).toMatchObject({ ok: false, reason: '先打开扣具再取CPU' })
})

it('blocks latching an empty DIMM slot', () => {
  expect(act(initial(), latch).ok).toBe(false)
})

it('blocks an unknown action', () => {
  expect(act(initial(), { type: 'do', action: 'nope' })).toMatchObject({ ok: false, reason: REASON_UNKNOWN })
})

it('reports removal of an unplaced part', () => {
  expect(act(initial(), { type: 'remove', part: 'cpu' })).toMatchObject({ ok: false, reason: REASON_NOT_PLACED })
})

it('moves a DIMM and clears the old latch', () => {
  const moved = success(act(latched(), { ...ram, slot: 'mb.dimm.B2' }))
  expect(moved.placements.ram1).toEqual({ slot: 'mb.dimm.B2', rotation: 0 })
  expect(moved.flags['mb.dimm.A2.latched']).toBe(false)
})

it('preserves the placement and latch on destination failure', () => {
  const state = latched()
  expect(act(state, { ...ram, slot: 'mb.cpuSocket' })).toEqual({ ok: false, state, reason: REASON_WRONG_KIND })
})

it('checks removal before checking the destination of a move', () => {
  const state = closedCpu()
  expect(act(state, { ...cpu, slot: 'mb.dimm.B2' })).toEqual({ ok: false, state, reason: '先打开扣具再取CPU' })
})

it('uses the default rotation reason when the slot omits one', () => {
  const slots = mini.slots.map(slot => ({ ...slot, rotationReason: undefined }))
  expect(act(open(), { ...cpu, rotation: 180 }, { ...mini, slots }))
    .toMatchObject({ ok: false, reason: REASON_WRONG_ROTATION_DEFAULT })
})

const mount: Action = { type: 'place', part: 'host', slot: 'mount', rotation: 0 }
const connect: Action = { type: 'place', part: 'plug', slot: 'h1', rotation: 0 }

it.each<Action>([
  { type: 'place', part: 'box', slot: 'room.a', rotation: 0 },
  { type: 'remove', part: 'box' },
  { type: 'do', action: 'powerOff' },
])('preserves the seated tip and its prerequisites on a rejected $type', action => {
  const c = structuredClone(route)
  const header = c.slots.find(s => s.id === 'room.header')!
  header.invariant = { all: [header.invariant!, { flag: 'power', is: true }] }
  header.blockedReason = '先把测试电源推入机箱'
  if (action.type !== 'remove') header.invariantReason = '先拔下测试插头'
  c.initialFlags.power = true
  c.actions.push({ id: 'powerOff', label: '', host: 'room', set: { power: false }, sources: [] })
  if (action.type === 'remove') c.parts.find(p => p.id === 'box')!.anchored = false

  const dock: Action = { type: 'place', part: 'box', slot: 'room.b', rotation: 0 }
  const docked = success(act(createInitialState(c), dock, c))
  const seated = success(act(docked, { type: 'place', part: 'tip', slot: header.id, rotation: 0 }, c))
  expect(act(seated, action, c)).toEqual({
    ok: false, state: seated, reason: action.type === 'remove' ? '这样会拉扯已插好的线' : '先拔下测试插头',
  })
  // Checking the intermediate lift here would incorrectly reject a valid reseat.
  expect(success(act(seated, dock, c))).toEqual(seated)
})

it('requires the tether host before connecting a plug or restoring a connected plug', () => {
  const empty = createInitialState(tether)
  expect(act(empty, connect, tether)).toEqual({ ok: false, state: empty, reason: '先装好测试宿主' })
  const orphan = { ...empty, placements: { plug: { slot: 'h1', rotation: 0 as const } } }
  expect(deserializeState(tether, serializeState(orphan))).toBeNull()
})

it('unplugs before removing or moving a tether host and round-trips each resting state', () => {
  const mounted = success(act(createInitialState(tether), mount, tether))
  const connected = success(act(mounted, connect, tether))
  expect(canLift(tether, connected, 'host')).toEqual({ ok: false, reason: '先拔下测试插头' })
  expect(connected.placements.plug).toEqual({ slot: 'h1', rotation: 0 })
  expect(deserializeState(tether, serializeState(connected))).toEqual(connected)
  for (const action of [mount, { type: 'remove', part: 'host' } as const]) {
    expect(act(connected, action, tether)).toEqual({ ok: false, state: connected, reason: '先拔下测试插头' })
  }
  const moved = success(act(connected, { ...connect, slot: 'h2' }, tether))
  const unplugged = success(act(moved, { type: 'remove', part: 'plug' }, tether))
  expect(unplugged).toEqual(mounted)
  expect(deserializeState(tether, serializeState(unplugged))).toEqual(mounted)
  expect(success(act(unplugged, { type: 'remove', part: 'host' }, tether))).toEqual(createInitialState(tether))
})

it('accepts a fixed tether host and reports unknown or self-referencing hosts', () => {
  expect(validateContent(tether)).toEqual([])
  function withHost(host: string): Content {
    return { ...tether, parts: tether.parts.map(p => p.tether ? { ...p, tether: { ...p.tether, host } } : p) }
  }
  expect(validateContent(withHost('unknown')).join(' ')).toContain('plug.tether.host')
  expect(validateContent(withHost('plug')).join(' ')).toContain('plug.tether.host')
  const fixed = withHost('board')
  const connected = success(act(createInitialState(fixed), connect, fixed))
  expect(deserializeState(fixed, serializeState(connected))).toEqual(connected)
})

it.each([2, 4])('rejects a tether cycle of %i parts and accepts each plug attached directly to a host', count => {
  const plug = tether.parts.find(p => p.id === 'plug')!
  const chain = Array.from({ length: count }, (_, i) => ({
    ...plug, id: 'plug' + i, tether: { ...plug.tether!, host: 'plug' + ((i + 1) % count) },
  }))
  const content = { ...tether, parts: [...tether.parts, ...chain] }
  expect(validateContent(content).join(' ')).toMatch(/tether\.host.*循环/)
  for (const part of chain) part.tether.host = 'host'
  expect(validateContent(content)).toEqual([])
})

it('uses the mount’s unplug instruction before its screw blocker and before the generic tether message', () => {
  const c = structuredClone(tether)
  c.slots.find(slot => slot.id === 'mount')!.removeBlockers = [
    { when: { placed: 'plug' }, reason: '先拔下风扇线。', sources: [] },
    { when: { flag: 'fastened', is: true }, reason: '先拧下四颗风扇螺丝', sources: [] },
  ]
  c.initialFlags.fastened = true
  const mounted = success(act(createInitialState(c), mount, c))
  const wired = success(act(mounted, connect, c))
  const lift: Action = { type: 'remove', part: 'host' }
  expect(act(wired, lift, c)).toEqual({ ok: false, reason: '先拔下风扇线。', state: wired })
  const unplugged = success(act(wired, { type: 'remove', part: 'plug' }, c))
  expect(act(unplugged, lift, c)).toEqual({ ok: false, reason: '先拧下四颗风扇螺丝', state: unplugged })
})
