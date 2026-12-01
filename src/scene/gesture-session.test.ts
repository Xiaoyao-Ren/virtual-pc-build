import { expect, it } from 'vitest'
import { am5Content as content } from '../content/am5'
import { createSession, chooseCandidate, startTracks } from './gesture-session'
import type { GestureStage } from '../engine/types'

const press = content.gestures.find(stage => stage.id === 'lever.press')!
const down = { dir: [0, 1] as [number, number], lengthPx: 100 }
const right = { dir: [1, 0] as [number, number], lengthPx: 100 }

it('reverts a partial stroke and reports a reverse stroke past the dead zone', () => {
  const session = createSession(press, down)
  expect(session.update([0, 60])).toEqual({ progress: 0.4, wrongDirection: false, committed: false })
  expect(session.update([0, -12])).toEqual({ progress: 0, wrongDirection: true, committed: false })
  expect(session.release()).toBe('revert')
})

it('keeps a completed stroke committed until release', () => {
  const session = createSession(press, down)
  expect(session.update([0, 149]).committed).toBe(false)
  expect(session.update([0, 150]).committed).toBe(true)
  expect(session.update([0, 30]).progress).toBe(1)
  expect(session.release()).toBe('commit')
})

it('selects competing stages by projected direction only after 8 px', () => {
  const candidates = [{ stage: press, projected: down }, { stage: press, projected: right }]
  expect(chooseCandidate(candidates, [8, 0])).toBeUndefined()
  expect(chooseCandidate(candidates, [20, 1])).toBe(candidates[1])
  expect(chooseCandidate(candidates, [-13, 20])).toBe(candidates[0])
})

it('uses the current pose for every track, including ranged and cross-part tracks', () => {
  const stage: GestureStage = { ...press, live: [
    { ...press.live[0], range: [0.7, 1] },
    { part: 'ram2', node: 'lift', from: {}, to: {} },
  ] }
  const poses = { ['motherboard:' + press.live[0].node]: { rot: [{ axis: 'x' as const, deg: 18 }] },
    'ram2:lift': { pos: [0, 0.004, 0] as [number, number, number] } }
  expect(startTracks(stage, poses).map(track => track.from)).toEqual(Object.values(poses))
})

it('commits a wipe only after the full return stroke and cancels a half wipe on release', () => {
  const wipe = content.gestures.find(stage => stage.id === 'cooler.paste.wipe')!
  const half = createSession(wipe, { dir: [1, 0], lengthPx: 40 })
  expect(half.update([42, 0])).toMatchObject({ progress: 0.5, committed: false })
  expect(half.release()).toBe('revert')
  const full = createSession(wipe, { dir: [1, 0], lengthPx: 40 })
  full.update([42, 0])
  expect(full.update([22, 0])).toMatchObject({ progress: 0.75, committed: false })
  expect(full.update([1, 0])).toMatchObject({ progress: 1, committed: true })
})
