import { expect, it } from 'vitest'
import type { LiveTrack, Transform } from '../engine/types'
import { lerpTransform, trackPose } from './pose-math'

const from: Transform = { rot: [{ axis: 'x', deg: 0 }, { axis: 'y', deg: 20 }], pos: [0, 2, 3], visible: true }
const to: Transform = { rot: [{ axis: 'x', deg: 100 }, { axis: 'y', deg: -20 }], pos: [4, 6, -1], visible: false }

it('interpolates rotations in order and translates each component, switching visibility at completion', () => {
  expect(lerpTransform(from, to, 0.25)).toEqual({
    rot: [{ axis: 'x', deg: 25 }, { axis: 'y', deg: 10 }], pos: [1, 3, 2], visible: true,
  })
  expect(lerpTransform(from, to, 1)).toEqual(to)
})

it('rejects mismatching rotation axes or counts', () => {
  expect(() => lerpTransform(from, { rot: [{ axis: 'y', deg: 0 }, { axis: 'x', deg: 0 }] }, 0.5)).toThrow()
  expect(() => lerpTransform(from, {}, 0.5)).toThrow()
})

it('maps stage progress into the live track range and holds both endpoints', () => {
  const track: LiveTrack = { node: 'PIVOT_plate', from, to, range: [0.7, 1] }
  expect(trackPose(track, 0.5)).toEqual(from)
  expect(trackPose(track, 0.85).rot?.[0].deg).toBeCloseTo(50)
  expect(trackPose(track, 1.2)).toEqual(to)
  expect(trackPose({ node: track.node, from, to }, 0.25)).toEqual(lerpTransform(from, to, 0.25))
})
