import { expect, it } from 'vitest'
import { mini } from '../engine/__fixtures__/mini'
import { createInitialState } from '../engine/apply'
import { completeState, stateForStep } from '../engine/presets'
import { serializeState } from '../engine/serialize'
import { resolveStartState } from './start'
import { readUrlParams } from './url'

it('reads guide and debug switches with their defaults', () => {
  expect(readUrlParams('?step=s.ram&guide=0')).toStrictEqual({ step: 's.ram', guide: false, debug: false })
  expect(readUrlParams('?debug=1')).toStrictEqual({ guide: true, debug: true })
})

it('starts at the beginning without a notice or enters the named step', () => {
  expect(resolveStartState(mini, readUrlParams(''))).toStrictEqual({ state: createInitialState(mini) })
  expect(resolveStartState(mini, readUrlParams('?step=s.ram'))).toStrictEqual({ state: stateForStep(mini, 's.ram') })
})

it('prefers serialized progress when both parameters are present', () => {
  const state = stateForStep(mini, 's.closeSocket')
  const params = readUrlParams(`?step=s.ram&state=${serializeState(state)}`)
  expect(resolveStartState(mini, params)).toStrictEqual({ state })
})

it('opens the completed build and the A2 measurement link', () => {
  expect(resolveStartState(mini, readUrlParams('?step=complete'))).toStrictEqual({ state: completeState(mini) })
  expect(resolveStartState(mini, readUrlParams('?step=s.ramA2'))).toStrictEqual({ state: stateForStep(mini, 's.ram') })
})

it.each(['?step=nope', '?state=garbage', '?step=', '?state=&step=s.ram'])('recovers from an invalid link %s', search => {
  expect(resolveStartState(mini, readUrlParams(search))).toStrictEqual({
    state: createInitialState(mini), notice: '链接里的进度无法识别，已从头开始',
  })
})
