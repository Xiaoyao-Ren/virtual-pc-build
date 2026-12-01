import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { nextStep } from './guide'
import { completeState, demoState, stateForStep } from './presets'
import type { Action } from './types'

it('starts s.closeSocket with the CPU installed and the socket still open', () => {
  const state = stateForStep(mini, 's.closeSocket')
  expect(state.placements.cpu).toEqual({ slot: 'mb.cpuSocket', rotation: 0 })
  expect(state.flags['mb.socket.open']).toBe(true)
  expect(nextStep(mini, state)?.id).toBe('s.closeSocket')
})

it('completes every guide step', () => {
  expect(nextStep(mini, completeState(mini))).toBeNull()
})

it('names unknown steps and blocked solutions', () => {
  expect(() => stateForStep(mini, 'nope')).toThrow(/nope/)
  const removeCpu: Action = { type: 'remove', part: 'cpu' }
  const [open, ...rest] = mini.steps
  const content = { ...mini, steps: [{ ...open, solution: [removeCpu] }, ...rest] }
  expect(() => stateForStep(content, 's.placeCpu')).toThrow(/s\.openSocket/)
})

it('replays demo actions from each supported base', () => {
  const mistake = mini.mistakes[0]
  expect(demoState(mini, mistake.demo).placements).toEqual({ ram1: { slot: 'mb.dimm.A2', rotation: 0 } })
  expect(demoState(mini, { base: 's.closeSocket', actions: [{ type: 'do', action: 'mb.socket.close' }] }))
    .toEqual(stateForStep(mini, 's.ram'))
  expect(demoState(mini, { base: 'complete', actions: [{ type: 'remove', part: 'ram1' }] }))
    .toEqual(stateForStep(mini, 's.ram'))
  expect(() => demoState(mini, { base: 'initial', actions: [{ type: 'remove', part: 'cpu' }] })).toThrow()
})
