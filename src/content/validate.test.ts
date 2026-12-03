import { expect, it } from 'vitest'
import { route } from '../engine/__fixtures__/route'
import { validateContent } from './validate'

it('validates a routed tether, its part and condition references, and its node prefix', () => {
  const c = structuredClone(route)
  expect(validateContent(c)).toEqual([])
  const tether = c.parts.find(p => p.id === 'tip')!.tether!
  const point = tether.route![0]
  Object.assign(point, { part: 'missing-room', node: 'SLOT_wrong', when: { placed: 'missing-box' } })
  tether.departureOverride = { when: { placed: 'missing-psu' }, mm: 5 }
  const issues = validateContent(c).join('\n')
  for (const value of ['missing-room', 'SLOT_wrong', 'missing-box', 'missing-psu']) expect(issues).toContain(value)
})

it('rejects a tether whose host is itself tethered', () => {
  const c = structuredClone(route)
  c.parts.find(p => p.id === 'lead')!.tether = { host: 'box', node: 'CABLE_box.out', lengthMm: 50 }
  expect(validateContent(c).some(issue => issue.includes('tip.tether.host') && issue.includes('lead'))).toBe(true)
})

it('accepts offsets for the outlet and declared waypoints and reports every unknown anchor', () => {
  const c = structuredClone(route)
  const tether = c.parts.find(p => p.id === 'tip')!.tether!
  tether.restOffsets = { outlet: { 180: [0, 0, .01] }, 'ROUTE_room.hole': [.01, 0, 0] }
  expect(validateContent(c)).toEqual([])
  tether.restOffsets['ROUTE_room.typo'] = [0, 0, 0]
  tether.restOffsets['180'] = [0, 0, 0]
  const issues = validateContent(c)
  for (const key of ['ROUTE_room.typo', '180']) {
    expect(issues.some(issue => issue.includes('tip.tether.restOffsets') && issue.includes(key))).toBe(true)
  }
})

it('checks the invariant of an occupied slot at each solution action', () => {
  const c = structuredClone(route)
  c.slots.find(s => s.id === 'room.header')!.invariantReason = '先拔下测试插头'
  c.sources.push({ id: 'test', title: '', url: '', accessed: '' })
  c.steps.push({ id: 'install', title: '', body: '', after: [], done: { all: [] }, certainty: 'hint', sources: [{ id: 'test' }],
    solution: [{ type: 'place', part: 'tip', slot: 'room.header', rotation: 0 }, { type: 'remove', part: 'tip' }] })
  const issues = validateContent(c).join('\n')
  expect(issues).toContain('install.solution')
  expect(issues).toContain('先拔下测试插头')
})
