import { expect, it } from 'vitest'
import { currentGuideStep, createAppStore } from '../../app/store'
import { applyAction } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { offeredActions } from '../__fixtures__/offered-actions'
import { isStepDone, nextStep } from '../../engine/guide'
import { evaluatePost } from '../../engine/post'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { chooseFraming } from '../../scene/bench-camera'
import { stepGuidance } from '../../scene/step-guidance'
import snapshots from '../__fixtures__/am5-v4-first-boot.json'
import { doAction } from './cooler'
import { am5Content as c } from './index'

const sequence = ['s.glassOn', 's.hdmi', 's.acIn', 's.psuOn', 's.pressPower']
const frames = ['case', 'power', 'power', 'powerRear', 'powerTop']
function run(build: BuildState, action: Action) {
  const result = applyAction(c, build, action)
  if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
  return result.state
}

it('finishes the fan, refits the glass and follows the live guide to a healthy BIOS', () => {
  const fan = c.steps.find(s => s.id === 's.rearFanPlug')!
  let build = fan.solution.reduce(run, stateForStep(c, fan.id))
  for (const [i, id] of sequence.entries()) {
    const step = nextStep(c, build)!
    expect(step?.id).toBe(id)
    expect(chooseFraming({ content: c, build, step })).toBe(frames[i])
    const { cues, highlight } = stepGuidance(c, build, step)
    expect(cues.length + highlight.length).toBeGreaterThan(0)
    if (id === 's.psuOn' || id === 's.pressPower') {
      expect(cues).toEqual([{ role: 'target', kind: 'control', node: id === 's.psuOn'
        ? { part: 'psu', name: 'HANDLE_psu.rocker.on' } : { part: 'case', name: 'HANDLE_case.powerButton' } }])
    }
    build = step.solution.reduce(run, build)
  }
  expect(nextStep(c, build)).toBeNull()
  expect(evaluatePost(c, build)).toMatchObject({ outcome: 'ok', screen: 'bios', warnings: [] })
  const disconnected = run(build, doAction('power.acOut'))
  expect(isStepDone(c.steps.at(-1)!, disconnected)).toBe(false)
  expect(c.steps.slice(0, -3).every(step => isStepDone(step, disconnected))).toBe(true)
})

it('aligns the panel tabs with the case slots when refitting the glass', () => {
  expect(c.steps.find(step => step.id === 's.glassOn')?.body).toContain('让侧板下沿的凸耳对准机箱下缘的槽')
})

it('opens complete before AC and guides a disconnected rocker back to O before AC', () => {
  const complete = completeState(c)
  expect(complete.placements.glassPanel.slot).toBe('case.side')
  expect(complete.flags).toMatchObject({ 'display.gpu': true, 'power.ac': false, 'power.on': false })
  expect(complete).toEqual(stateForStep(c, 's.acIn'))
  const atI = run(complete, doAction('power.switchOn'))
  expect(nextStep(c, atI)?.solution[0]).toEqual(doAction('power.switchOff'))
  const build = run(atI, doAction('power.acIn'))
  expect(currentGuideStep({ content: c, build, repairRule: null, guideOn: true })?.id).toBe('s.pressPower')
})

function followOpening(store: ReturnType<typeof createAppStore>) {
  for (let i = 0; i < 7; i++) {
    const state = store.getState()
    const step = currentGuideStep(state)!
    expect(step?.id).toBe(i < 4 ? 's.casePanelScrews' : 's.casePanelOff')
    expect(state.dispatch(step.solution[0])).toMatchObject({ ok: true })
  }
  expect(store.getState().build.placements.glassPanel.slot).toBe('bench.glassDesk')
}

it('opens a closed case for the missing power switch lead, then resumes its step', () => {
  const build = demoState(c, { base: 's.glassOn', actions: [
    { type: 'remove', part: 'fpPwr' }, ...c.steps.find(s => s.id === 's.glassOn')!.solution,
  ] })
  const store = createAppStore(c, { state: build }, true)
  followOpening(store)
  expect(currentGuideStep(store.getState())?.id).toBe('s.fpPwr')
})

it.each(c.postRules)('restores the live repair after opening the glass for $id', rule => {
  const fault = demoState(c, rule.demo)
  expect(fault.placements.glassPanel.slot).toBe('case.side')
  const store = createAppStore(c, { state: fault }, true)
  store.getState().repair(rule.id)
  const internal = !['post.noAc', 'post.displayOnBoard'].includes(rule.id)
  if (internal) followOpening(store)
  expect(store.getState().repairRule).toBe(rule)
  for (let actions = 0; store.getState().repairRule; actions++) {
    expect(actions, 'repair must reach the end').toBeLessThan(80)
    const { build, dispatch } = store.getState()
    const step = currentGuideStep(store.getState())!
    const repair = rule.repairStep
    const expected = typeof repair === 'string' ? repair : repair?.find(row => evalCond(row.when, build))?.step
    expect(step.id).toBe(expected ?? rule.id)
    expect(['s.casePanelScrews', 's.casePanelOff', 's.glassOn']).not.toContain(step.id)
    expect(build.placements.glassPanel.slot).toBe(internal ? 'bench.glassDesk' : 'case.side')
    const action = offeredActions(build, step).find(action => applyAction(c, build, action).ok)
    expect(action, step.id).toBeDefined()
    expect(dispatch(action!).ok).toBe(true)
  }
})

it('keeps the fan mounted when only the exposed spring screw needs tightening', () => {
  const build = demoState(c, { base: 's.glassOn', actions: [doAction('cooler.springW.to3'),
    ...c.steps.find(step => step.id === 's.glassOn')!.solution] })
  const store = createAppStore(c, { state: build }, true)
  store.getState().repair('post.coolerSprings')
  followOpening(store)
  const step = currentGuideStep(store.getState())!
  expect(step.id).toBe('s.coolerSprings')
  const tighten = doAction('cooler.springW.to4')
  expect(offeredActions(store.getState().build, step)).toContainEqual(tighten)
  expect(store.getState().dispatch(tighten).ok).toBe(true)
  expect(store.getState().repairRule).toBeNull()
  expect(store.getState().build.placements.coolerFan).toEqual(build.placements.coolerFan)
})

it('decodes three original v4 links exactly as saved', () => {
  for (const link of snapshots) {
    const { placements, flags } = JSON.parse(Buffer.from(link, 'base64url').toString('utf8'))
    expect(deserializeState(c, link)).toEqual({ placements, flags: { ...c.initialFlags, ...flags } })
  }
})

it('continues refitting the glass when that is the repair action', () => {
  const refit = c.steps.find(step => step.id === 's.glassOn')!
  const repairRule = { ...c.postRules[0], repairStep: refit.id }
  let build = stateForStep(c, refit.id)
  for (const action of refit.solution) {
    const step = currentGuideStep({ content: c, build, repairRule, guideOn: true })
    expect(step?.id).toBe(refit.id)
    expect(step?.solution[0]).toEqual(action)
    build = run(build, action)
  }
  expect(isStepDone(refit, build)).toBe(true)
})
