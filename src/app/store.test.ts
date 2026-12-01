import { describe, expect, it } from 'vitest'
import { openDimmLatches } from '../content/am5/dimm-interactions'
import { am5Content } from '../content/am5'
import { activeMistakes } from '../engine/mistakes'
import { mini } from '../engine/__fixtures__/mini'
import { offeredActions } from '../content/__fixtures__/offered-actions'
import type { Action } from '../engine/types'
import { stepGuidance } from '../scene/step-guidance'
import { applyAction, createInitialState } from '../engine/apply'
import { evaluatePost } from '../engine/post'
import { completeState, demoState, stateForStep } from '../engine/presets'
import { createAppStore, currentGuideStep } from './store'

describe('装机仓库', () => {
  it('保留受阻的进度、显示原因，成功后清除提示', () => {
    const state = createInitialState(mini)
    const store = createAppStore(mini, { state }, true)
    const { dispatch } = store.getState()
    expect(dispatch({ type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 }))
      .toEqual({ ok: false, state, reason: '先打开CPU插槽扣具' })
    expect(store.getState().notice).toBe('先打开CPU插槽扣具')
    expect(store.getState().build).toBe(state)
    const opened = dispatch({ type: 'do', action: 'mb.socket.open' })
    expect(opened.ok).toBe(true)
    expect(store.getState().build).toBe(opened.state)
    expect(store.getState().notice).toBeNull()
  })

  it('跳转到步骤并重置到初始状态', () => {
    const state = createInitialState(mini)
    const store = createAppStore(mini, { state }, false)
    store.getState().jumpTo('s.closeSocket')
    expect(store.getState().build).toEqual(stateForStep(mini, 's.closeSocket'))
    store.getState().setGuide(true)
    store.getState().reset()
    expect(store.getState().guideOn).toBe(true)
    expect(store.getState().build).toEqual(state)
  })

  it('保留入口提示直到清除', () => {
    const notice = '链接里的进度无法识别，已从头开始'
    const store = createAppStore(mini, { state: createInitialState(mini), notice }, false)
    expect(store.getState().notice).toBe(notice)
    store.getState().clearNotice()
    expect(store.getState().notice).toBeNull()
  })
})

it.each([false, true])('受阻取件只更新提示，保留原有犯错（底膜仍在：%s）', filmOn => {
  const state = completeState(am5Content)
  state.flags['cooler.film.on'] = filmOn
  const expected = filmOn ? ['cooler.filmOn'] : []
  const store = createAppStore(am5Content, { state }, true)
  const before = store.getState()
  expect(activeMistakes(am5Content, state).map(m => m.id)).toEqual(expected)
  for (const part of ['cpu', 'ram1', 'm2ssd', 'cooler', 'coolerFan']) {
    const result = before.dispatch({ type: 'remove', part })
    if (result.ok) throw new Error('unexpected removal: ' + part)
    expect(result.state).toBe(state)
    expect(store.getState()).toEqual({ ...before, notice: result.reason })
    expect(activeMistakes(am5Content, store.getState().build).map(m => m.id)).toEqual(expected)
  }
})

it.each(am5Content.postRules)('offers a live repair for $id on its own demo build', rule => {
  const fault = demoState(am5Content, rule.demo)
  const store = createAppStore(am5Content, { state: fault }, false)
  store.getState().repair(rule.id)
  const { build, repairRule } = store.getState()
  expect(repairRule).toBe(rule)
  expect(build).toEqual({ placements: fault.placements, flags: {
    ...fault.flags, 'power.ac': false, 'power.switch': false, 'power.on': false, 'power.attempt': false,
  } })
  const step = currentGuideStep(store.getState())!
  const actions = offeredActions(build, step)
  expect(actions.some(action => applyAction(am5Content, build, action).ok), JSON.stringify(actions)).toBe(true)
})

it.each([
  ['post.noAc', ['power.acIn', 'power.switchOn'], ['SLOT_psu.ac', 'HANDLE_psu.rocker.on']],
  ['post.displayOnBoard', ['display.toGpu'], ['SLOT_gpu.hdmi']],
] as const)('targets the external operation at each stage of %s', (id, commands, nodes) => {
  const rule = am5Content.postRules.find(rule => rule.id === id)!
  const fault = demoState(am5Content, rule.demo)
  const store = createAppStore(am5Content, { state: fault }, false)
  store.getState().repair(id)
  if (id === 'post.displayOnBoard') {
    const step = currentGuideStep(store.getState())
    expect(store.getState().build.flags['display.board']).toBe(true)
    expect(step?.solution).toEqual([{ type: 'do', action: 'display.toGpu' }])
    expect(stepGuidance(am5Content, store.getState().build, step).highlight).toEqual(['HANDLE_plug.body', 'SLOT_gpu.hdmi'])
    // Lifting the plug out of the board socket is only halfway through this repair.
    expect(store.getState().dispatch({ type: 'do', action: 'display.off' }).ok).toBe(true)
  }
  for (const [i, command] of commands.entries()) {
    const step = currentGuideStep(store.getState())
    const action = { type: 'do', action: command } as const
    expect(step?.solution).toEqual([action])
    expect(step?.framing).toBe('powerRear')
    expect(stepGuidance(am5Content, store.getState().build, step).highlight).toEqual(nodes[i].startsWith('SLOT_') ? ['HANDLE_plug.body', nodes[i]] : [nodes[i]])
    expect(store.getState().dispatch(action).ok).toBe(true)
  }
  expect(store.getState().repairRule).toBeNull()
  expect(store.getState().build.placements).toEqual(fault.placements)
})

it.each([
  ['post.unseatedRam', [...openDimmLatches('A2', 'open.eject'), { type: 'remove', part: 'ram1' },
    ...openDimmLatches('B2', 'open.eject')], 's.ramB2'],
  ['post.chaFanEmpty', [{ type: 'remove', part: 'rearFanPlug' }], 's.rearFanPlug'],
  ['post.chaFanEmpty', [{ type: 'remove', part: 'frontFanLowerPlug' }], 's.frontFanHeader'],
] as const)('locates %s from the affected components', (id, actions, stepId) => {
  const state = demoState(am5Content, { base: 's.glassOn', actions: [...actions] })
  const store = createAppStore(am5Content, { state }, false)
  store.getState().repair(id)
  expect(currentGuideStep(store.getState())?.id).toBe(stepId)
})

it('ignores stale repair requests before changing power or guidance', () => {
  const store = createAppStore(am5Content, { state: demoState(am5Content, am5Content.postRules.find(r => r.id === 'post.frontAudio')!.demo) }, false)
  const before = store.getState()
  before.repair('post.noRam')
  expect(store.getState()).toBe(before)
})

it.each(['post.coolerTowerReversed', 'post.coolerFanReversed', 'post.extraStandoff'])(
  'guides every disassembly action for %s on the live build', id => {
    const rule = am5Content.postRules.find(r => r.id === id)!
    const store = createAppStore(am5Content, { state: demoState(am5Content, rule.demo) }, false)
    store.getState().repair(id)
    const actions = []
    while (store.getState().repairRule && actions.length < 80) {
      const step = currentGuideStep(store.getState())!
      const action = step.solution[0]
      expect(action, JSON.stringify(actions)).toBeDefined()
      const result = store.getState().dispatch(action)
      expect(result.ok, JSON.stringify(action)).toBe(true)
      actions.push(action)
    }
    expect(actions.length).toBeGreaterThan(1)
    expect(store.getState().repairRule).toBeNull()
    const lastPart = id === 'post.extraStandoff' ? 'standoff.spare' : id === 'post.coolerFanReversed' ? 'coolerFan' : 'cooler'
    expect(actions.at(-1)).toMatchObject({ part: lastPart })
  })

it.each(am5Content.postRules.map(rule => rule.id))(
  'follows the repair cues through reassembly and a healthy boot for %s', id => {
    const rule = am5Content.postRules.find(rule => rule.id === id)!
    const store = createAppStore(am5Content, { state: demoState(am5Content, rule.demo) }, false)
    store.getState().repair(id)
    const history: Action[] = []
    let step = currentGuideStep(store.getState())
    while (step && history.length < 180) {
      const { build, dispatch } = store.getState()
      const actions = offeredActions(build, step)
      const action = actions.find(action => applyAction(am5Content, build, action).ok)
      expect(action, JSON.stringify({ step: step.id, actions, history })).toBeDefined()
      expect(dispatch(action!).ok).toBe(true)
      history.push(action!)
      step = currentGuideStep(store.getState())
    }
    expect(step, JSON.stringify(history)).toBeNull()

    expect(evaluatePost(am5Content, store.getState().build)).toMatchObject({ outcome: 'ok', screen: 'bios', warnings: [] })
  })

it.each(['post.singleDimm', 'post.sameChannel', 'post.otherPair'])(
  'finishes seating the moved DIMM before closing the %s repair', id => {
    const rule = am5Content.postRules.find(r => r.id === id)!
    const store = createAppStore(am5Content, { state: demoState(am5Content, rule.demo) }, true)
    store.getState().repair(id)
    for (let count = 0; store.getState().repairRule; count++) {
      expect(count).toBeLessThan(35)
      const state = store.getState()
      const step = currentGuideStep(state)!
      const action = offeredActions(state.build, step).find(a => applyAction(am5Content, state.build, a).ok)
      expect(action, step.id).toBeDefined()
      expect(state.dispatch(action!).ok).toBe(true)
    }
    for (const action of ['power.acIn', 'power.switchOn', 'power.button']) {
      expect(store.getState().dispatch({ type: 'do', action }).ok).toBe(true)
    }
    expect(evaluatePost(am5Content, store.getState().build)).toMatchObject({ screen: 'bios', warnings: [] })
  })
