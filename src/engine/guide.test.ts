import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { applyAction, createInitialState } from './apply'
import { isStepDone, nextStep } from './guide'

it('starts with s.openSocket', () => {
  expect(nextStep(mini, createInitialState(mini))?.id).toBe('s.openSocket')
})

it('recognizes RAM installed first and still guides the user to the socket', () => {
  const ram = mini.steps.find(step => step.id === 's.ram')!
  const placed = applyAction(mini, createInitialState(mini), {
    type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0,
  })
  expect(placed.ok).toBe(true)
  expect(isStepDone(ram, placed.state)).toBe(false)
  const latched = applyAction(mini, placed.state, { type: 'do', action: 'mb.dimm.A2.latch' })
  expect(latched.ok).toBe(true)
  expect(isStepDone(ram, latched.state)).toBe(true)
  expect(nextStep(mini, latched.state)?.id).toBe('s.openSocket')
})

it('skips a step waiting on a prerequisite, falling back when none are ready', () => {
  const [open, place] = mini.steps
  const initial = createInitialState(mini)
  expect(nextStep({ ...mini, steps: [place, open] }, initial)).toBe(open)
  expect(nextStep({ ...mini, steps: [place, { ...open, after: [place.id] }] }, initial)).toBe(place)
})

it('prefers another ready step and falls back to the deferred step once it is the only ready one', () => {
  const [open, place, , ram] = mini.steps
  const deferred = { ...open, deferWhen: { flag: 'mb.socket.open', is: false } }
  // The first unfinished step ("place") still needs "open", so it cannot be the ready fallback.
  const content = { ...mini, steps: [place, deferred, ram] }
  let state = createInitialState(content)
  expect(nextStep(content, state)).toBe(ram)
  for (const action of ram.solution) state = applyAction(content, state, action).state
  expect(nextStep(content, state)).toBe(deferred)
})
