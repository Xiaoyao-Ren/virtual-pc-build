import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { put, turns } from '../content/am5/cooler'
import { createInitialState } from '../engine/apply'
import { demoState } from '../engine/presets'
import type { Action } from '../engine/types'
import { standoffMarkers } from './standoff-markers'

const normal = ['F', 'J', 'M', 'C', 'L', 'A', 'G', 'K', 'H'].map(hole => ({ hole, state: 'ok' }))
const removeF: Action[] = [...turns('case.hole.F', 2, 1, 0), { type: 'remove', part: 'standoff.F' }]
const after = (...actions: Action[]) => standoffMarkers(demoState(am5Content, { base: 's.boardIntoCase', actions }))
const missingF = normal.map(marker => marker.hole === 'F' ? { ...marker, state: 'missing' } : marker)

it('marks all nine factory-installed supports and omits empty extra holes', () => {
  expect(standoffMarkers(createInitialState(am5Content))).toEqual(normal)
})

it.each(['F', 'H'])('marks an occupied ATX hole %s as loose until tight and as missing once empty', hole => {
  const slot = 'case.hole.' + hole
  const loose = normal.map(marker => marker.hole === hole ? { hole, state: 'loose' } : marker)
  for (const levels of [[2], [2, 1], [2, 1, 0]]) expect(after(...turns(slot, ...levels))).toEqual(loose)
  expect(after(...turns(slot, 2, 1, 0), { type: 'remove', part: 'standoff.' + hole }))
    .toEqual(normal.map(marker => marker.hole === hole ? { hole, state: 'missing' } : marker))
})

it('requires a threaded support at F and the original locator at H', () => {
  const moved = [...removeF, ...turns('case.hole.H', 2, 1, 0), put('standoff.H', 'case.hole.F'),
    ...turns('case.hole.F', 1, 2, 3), put('standoff.spare', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3)]
  expect(after(...moved)).toEqual(normal.map(marker => ['F', 'H'].includes(marker.hole) ? { ...marker, state: 'wrong' } : marker))
})

it.each(['B', 'R', 'S'])('marks both holes after F is tightened at %s under the board', hole => {
  const slot = 'case.hole.' + hole
  const moved = [...removeF, put('standoff.F', slot), ...turns(slot, 1, 2)]
  expect(after(...moved)).toEqual([...missingF, { hole, state: 'loose' }])
  expect(after(...moved, ...turns(slot, 3))).toEqual([...missingF, { hole, state: 'extra' }])
})
