import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { applyAction, createInitialState } from './apply'
import { activeMistakes } from './mistakes'

it('reports an unlatched DIMM in A2 until the latch is closed', () => {
  const initial = createInitialState(mini)
  expect(activeMistakes(mini, initial)).toEqual([])

  const placed = applyAction(mini, initial, { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 })
  expect(placed.ok).toBe(true)
  expect(activeMistakes(mini, placed.state).map(m => m.id)).toEqual(['ram.unlatched.A2'])

  const latched = applyAction(mini, placed.state, { type: 'do', action: 'mb.dimm.A2.latch' })
  expect(latched.ok).toBe(true)
  expect(activeMistakes(mini, latched.state)).toEqual([])
})

it.each(mini.mistakes)('activates mistake $id when its demo is replayed', mistake => {
  expect(mistake.demo.base).toBe('initial')
  let state = createInitialState(mini)
  for (const action of mistake.demo.actions) {
    const result = applyAction(mini, state, action)
    expect(result.ok).toBe(true)
    state = result.state
  }
  expect(activeMistakes(mini, state)).toContain(mistake)
})
