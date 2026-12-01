import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { releaseActions } from './holds'
import type { Content } from './types'

it('returns matching release actions in declaration order', () => {
  const c: Content = { ...mini, holds: [
    { when: { flag: 'pressed', is: true }, releaseAction: 'springBack' },
    { when: { flag: 'lifted', is: true }, releaseAction: 'settle' },
  ] }
  expect(releaseActions(c, { placements: {}, flags: { lifted: true } })).toEqual(['settle'])
  expect(releaseActions(c, { placements: {}, flags: { lifted: true, pressed: true } })).toEqual(['springBack', 'settle'])
  expect(releaseActions(c, { placements: {}, flags: {} })).toEqual([])
})
