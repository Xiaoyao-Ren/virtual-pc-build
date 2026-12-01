import { expect, it } from 'vitest'
import { mini } from '../engine/__fixtures__/mini'
import type { GestureStage } from '../engine/types'
import { pickStage, projectAxis, stageProgress } from './gesture'

const stage: GestureStage = {
  id: 'press', part: 'motherboard', handle: 'lever', when: { all: [] },
  axis: [0, -1, 0], distance: 0.005, live: [], action: 'press', label: '先往下压', wrongHint: '先用力往下压',
}
const projected = { dir: [0, -1] as [number, number], lengthPx: 100 }

it('normalizes a screen projection only when it spans at least 24 pixels', () => {
  expect(projectAxis([10, 0], 1)).toBeNull()
  expect(projectAxis([0, -100], 1)).toEqual(projected)
  expect(projectAxis([24, 0], 1)).toEqual({ dir: [1, 0], lengthPx: 24 })
})

it('projects drag along the axis, applies resistance and clamps travel', () => {
  expect(stageProgress(stage, [0, -50], projected)).toEqual({ progress: 0.5, wrongDirection: false })
  expect(stageProgress({ ...stage, resistance: 2 }, [0, -50], projected).progress).toBe(0.25)
  expect(stageProgress(stage, [0, -150], projected).progress).toBe(1)
})

it('accepts 45 degrees and rejects larger deviations after the 8 pixel tolerance', () => {
  expect(stageProgress(stage, [50, -50], projected)).toEqual({ progress: 0.5, wrongDirection: false })
  for (const drag of [[51, -50], [0, 50]] as [number, number][]) {
    expect(stageProgress(stage, drag, projected)).toEqual({ progress: 0, wrongDirection: true })
  }
  for (const drag of [[3, 4], [0, 8]] as [number, number][]) {
    expect(stageProgress(stage, drag, projected)).toEqual({ progress: 0, wrongDirection: false })
  }
})

it('selects the first eligible stage for the handle, state and hit region', () => {
  const end: GestureStage = { ...stage, id: 'end', region: 'end-a', when: { flag: 'ready', is: true } }
  const c = { ...mini, gestures: [end, stage] }
  const ready = { placements: {}, flags: { ready: true } }
  expect(pickStage(c, ready, 'lever', 'end-a')).toBe(end)
  expect(pickStage(c, { placements: {}, flags: {} }, 'lever', 'end-a')).toBe(stage)
  expect(pickStage(c, ready, 'lever', 'end-b')).toBe(stage)
  expect(pickStage(c, ready, 'lever')).toBe(stage)
  expect(pickStage(c, ready, 'plate')).toBeNull()
})
