import { expect, it } from 'vitest'
import { applyAction } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import { am5Content } from '../am5'
import { doAction, put } from '../am5/cooler'
import { validateContent } from '../validate'
import { withIntelPlatform } from './platform'

const c = withIntelPlatform(am5Content)
it('enforces removing the LGA1700 lever sleeve before the first lock', () => {
  const state = stateForStep(c, 's.intelLeverSleeve')
  expect(applyAction(c, state, doAction('lever.pushDown.flatten')).ok).toBe(false)
  const ready = applyAction(c, state, doAction('intel.removeLeverSleeve'))
  expect(ready.ok).toBe(true)
  expect(applyAction(c, ready.state, doAction('lever.pushDown.flatten')).ok).toBe(true)
  expect(am5Content.initialFlags).not.toHaveProperty('mb.socket.leverSleeveRemoved')
})

it('allows either EPS cable in either board connector and restores swapped placements', () => {
  const state = stateForStep(c, 's.epsCpu')
  const swapped = applyAction(c, state, put('epsCpu2', 'mb.atx12v1'))
  expect(swapped.ok).toBe(true)
  expect(applyAction(c, state, put('pcieGpu', 'mb.atx12v1')).ok).toBe(false)
  const done = applyAction(c, swapped.state, put('epsCpu', 'mb.atx12v2'))
  expect(done.ok).toBe(true)
  expect(evalCond(c.steps.find((s) => s.id === 's.epsCpu2')!.done, done.state)).toBe(true)
  expect(deserializeState(c, serializeState(done.state))).toEqual(done.state)
})

it('replays the Intel installation and both EPS POST repairs', () => {
  expect(validateContent(c)).toEqual([])
  expect(completeState(c).placements.epsCpu2.slot).toBe('mb.atx12v2')
  for (const id of ['post.singleEps', 'post.noEps']) {
    const rule = c.postRules.find((r) => r.id === id)!
    expect(evalCond(rule.when, demoState(c, rule.demo))).toBe(true)
  }
})
