import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { createInitialState } from './apply'
import { handleNode, pickHandleAction } from './handles'
import type { Content } from './types'

const shared = 'HANDLE_mb.socket.lever'
const [open, close, latch] = mini.actions
const c: Content = {
  ...mini,
  actions: [
    { ...open, handle: shared, requires: { flag: 'mb.socket.open', is: false } },
    { ...close, handle: shared, requires: { flag: 'mb.socket.open', is: true } },
    latch,
  ],
}
const initial = createInitialState(c)

it('uses an explicit handle or the conventional node for a single action', () => {
  expect(handleNode(c.actions[0])).toBe(shared)
  expect(handleNode(latch)).toBe('HANDLE_' + latch.id)
  expect(pickHandleAction(c, initial, 'HANDLE_missing')).toBeNull()
})

it('chooses the enabled action for the clicked mesh in the current state', () => {
  expect(pickHandleAction(c, initial, shared)).toBe(open.id)
  expect(pickHandleAction(c, { ...initial, flags: { 'mb.socket.open': true } }, shared)).toBe(close.id)
})

it('respects content order among eligible actions, including actions without a guard', () => {
  const both = { ...c, actions: [{ ...close, handle: shared }, c.actions[0], latch] }
  expect(pickHandleAction(both, initial, shared)).toBe(close.id)
})

it('returns the first blocked action so its reason can be displayed', () => {
  const blocked = { ...c, actions: c.actions.map(action => ({ ...action, requires: { placed: 'cpu' } })) }
  expect(pickHandleAction(blocked, initial, shared)).toBe(open.id)
  expect(pickHandleAction(blocked, initial, handleNode(latch)!)).toBe(latch.id)
})
