import { expect, it } from 'vitest'
import { screwContent } from '../engine/__fixtures__/screw'
import type { ScreenVector } from './gesture'
import { createScrewPull, createTurnTracker, MIN_TURN_RADIUS_PX, trackTurn, turnProgress } from './turn'

const center: ScreenVector = [85, 92]
const stage = screwContent.gestures[0]
function point(degrees: number, radius = 50): ScreenVector {
  const radians = degrees * Math.PI / 180
  return [center[0] + radius * Math.cos(radians), center[1] + radius * Math.sin(radians)]
}

it('counts one clockwise screen turn in 36 steps and interprets it from the head', () => {
  const tracker = createTurnTracker()
  for (let degrees = 0; degrees <= 360; degrees += 10) trackTurn(tracker, center, point(degrees))
  expect(tracker.turns).toBeCloseTo(1, 2)
  expect(turnProgress(stage, 1, 1)).toEqual({ progress: 1, wrongDirection: false })
  expect(turnProgress(stage, 1, -1)).toEqual({ progress: 0, wrongDirection: true })
  expect(turnProgress({ ...stage, turn: -1 }, 1, 1)).toEqual({ progress: 0, wrongDirection: true })
})

it('accumulates the short signed angle across the atan2 boundary', () => {
  const tracker = createTurnTracker()
  trackTurn(tracker, center, point(170))
  trackTurn(tracker, center, point(-170))
  expect(tracker.turns * 360).toBeCloseTo(20)
  trackTurn(tracker, center, point(170))
  expect(tracker.turns).toBeCloseTo(0)
})

it('reacquires the angle outside the 18px inner radius without counting the gap', () => {
  const tracker = createTurnTracker()
  expect(MIN_TURN_RADIUS_PX).toBe(18)
  trackTurn(tracker, center, point(0))
  trackTurn(tracker, center, point(90))
  expect(trackTurn(tracker, center, point(180, 10))).toEqual({ tooClose: true })
  expect(tracker).toEqual({ turns: 0.25, last: null })
  expect(trackTurn(tracker, center, point(180, 18))).toEqual({ tooClose: false })
  expect(tracker.turns).toBe(0.25)
  trackTurn(tracker, center, point(270))
  expect(tracker.turns).toBeCloseTo(0.5)
})

it('scales the required turns by resistance and warns only past a tenth of a reverse turn', () => {
  expect(turnProgress({ ...stage, distance: 2, resistance: 1.5 }, -1.5, -1).progress).toBe(0.5)
  expect(turnProgress(stage, -0.1, 1).wrongDirection).toBe(false)
  expect(turnProgress(stage, -0.101, 1).wrongDirection).toBe(true)
})

it.each([.97, .969])('tests straightness against the whole path at a ratio of %f', ratio => {
  const pull = createScrewPull([0, 0], 25)
  const x = ratio * 100
  expect(pull([x, Math.sqrt(100 ** 2 - x ** 2)], 0)).toBe(false)
  expect(pull([2 * x, 0], 0)).toBe(false)
  expect(pull([300, 0], 0)).toBe(ratio >= .97)
})

it('disqualifies a pull when accumulated turns, including reversals, reach exactly 1/4', () => {
  const pull = createScrewPull([0, 0], 25)
  expect(pull([60, 0], 1 / 8)).toBe(false)
  expect(pull([120, 0], -1 / 8)).toBe(false)
  expect(pull([160, 0], 0)).toBe(false)
})

it('accepts a straight pull with hand tremor from beside the screw centre', () => {
  const tracker = createTurnTracker(), pull = createScrewPull([12, 0], 25)
  let picked = false
  trackTurn(tracker, [0, 0], [12, 0])
  for (let i = 0; i <= 60; i++) {
    const at: [number, number] = [12 + 2 * Math.sin(i * 2.4), i < 4 ? (i % 2) * 3 : i * 3 + 2 * Math.cos(i * 1.7)]
    const before = tracker.turns
    trackTurn(tracker, [0, 0], at)
    picked ||= pull(at, tracker.turns - before)
  }
  expect(picked).toBe(true)
})

it.each([25, 60, 120])('never mistakes a circle of radius %d for a pull', r => {
  const tracker = createTurnTracker(), pull = createScrewPull([0, 0], 25)
  const path = [...Array(8).keys()].map(i => [r * (i + 1) / 8, 0] as [number, number])
  for (let a = 0; a <= 720; a += 6) path.push([r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)])
  trackTurn(tracker, [0, 0], [0, 0])
  for (const at of path) {
    const before = tracker.turns
    trackTurn(tracker, [0, 0], at)
    expect(pull(at, tracker.turns - before)).toBe(false)
  }
})
