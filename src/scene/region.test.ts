import { expect, it } from 'vitest'
import { regionAt } from './region'

it('puts the +X outer third at the active latch and the −X third at the fixed end', () => {
  expect([-60, -20, -19.99, 0, 19.99, 20, 60].map(x => regionAt(x, 60))).toEqual([
    'end-b', 'end-b', 'middle', 'middle', 'middle', 'end-a', 'end-a',
  ])
})
