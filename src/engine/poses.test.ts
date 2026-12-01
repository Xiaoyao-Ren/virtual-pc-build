import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { targetPoses } from './poses'
import type { Content } from './types'

it('takes the first matching rule per part and node, including the final fallback', () => {
  const c: Content = { ...mini, poses: [
    { part: 'motherboard', node: 'PIVOT_x', rules: [
      { when: { flag: 'open', is: true }, pose: { rot: [{ axis: 'x', deg: -95 }] } },
      { when: { placed: 'cpu' }, pose: { pos: [0, 0.005, 0] } },
      { when: { all: [] }, pose: { visible: true } },
    ] },
    { part: 'cpu', node: 'PIVOT_x', rules: [{ when: { all: [] }, pose: { visible: false } }] },
  ] }
  const placements = { cpu: { slot: 'socket', rotation: 0 as const } }
  expect(targetPoses(c, { placements, flags: { open: true } })).toEqual({
    'motherboard:PIVOT_x': { rot: [{ axis: 'x', deg: -95 }] }, 'cpu:PIVOT_x': { visible: false },
  })
  expect(targetPoses(c, { placements, flags: {} })['motherboard:PIVOT_x']).toEqual({ pos: [0, 0.005, 0] })
  expect(targetPoses(c, { placements: {}, flags: {} })['motherboard:PIVOT_x']).toEqual({ visible: true })
})
