import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseOffset, continuedArrow, turnRadius, walkthroughRandom } from './aim.mjs'

test('retains a press only when the visible next stroke uses its handle and grip region', () => {
  const first = { arrow: 'one', handle: 'h', part: 'p', region: 'end-a' }
  const next = { ...first, arrow: 'two' }
  assert.equal(continuedArrow(first, [{ ...next, region: 'end-b' }, next]), next)
  assert.equal(continuedArrow(first, [{ ...next, part: 'other' }]), undefined)
})

test('uses seeded bearings, accepting an empty pixel within the padded drop zone', async () => {
  const values = [.5, .25], offered = []
  const end = await chooseOffset([90, 40], 80, () => values.shift(), {left: 0, top: 0, right: 200, bottom: 180},
    xy => { offered.push(xy); return xy[1] > 100 })
  assert.deepEqual(offered.map(xy => xy.map(Math.round)), [[10, 40], [90, 120]])
  assert.deepEqual(end, [90, 120])
})

test('records the exact Fiber clock warning and fails every other warning or error', async () => {
  const { recordConsole } = await import('./chrome.mjs')
  const clock = 'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.'
  const warnings = [], errors = []
  recordConsole('warning', clock, warnings, errors)
  recordConsole('warning', clock + ' (other)', warnings, errors)
  recordConsole('error', clock, warnings, errors)
  assert.deepEqual(warnings, [clock, clock + ' (other)'])
  assert.deepEqual(errors, [clock + ' (other)', clock])
})

test('samples a seeded turn radius within the canvas and the 27–110 px range', () => {
  const canvas = { left: 20, right: 420, top: 40, bottom: 340 }
  assert.equal(turnRadius([220, 190], canvas, () => 0), 27)
  assert.equal(turnRadius([220, 190], canvas, () => .99999), 110)
  assert.equal(turnRadius([220, 80], canvas, () => .99999), 39)
})

test('adding screw turns keeps the existing seeded body and drop samples reproducible', () => {
  const { turn, placement } = walkthroughRandom(3)
  let state = 3
  for (let i = 0; i < 8; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    for (let j = 0; j <= i; j++) turn()
    assert.equal(placement(), state / 4294967296)
  }
})
