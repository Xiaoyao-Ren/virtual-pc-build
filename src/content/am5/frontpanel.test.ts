import { Group, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { applyAction, canLift, createInitialState } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { isStepDone, nextStep } from '../../engine/guide'
import { activeMistakes } from '../../engine/mistakes'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { eligibleStages } from '../../interaction/gesture'
import { chooseFraming } from '../../scene/bench-camera'
import { createDragStore } from '../../scene/drag'
import { boardGrips } from './case'
import { doAction, put } from './cooler'
import { boardPhase, selectPosition } from './flags'
import { am5Content as c } from './index'

const plugs = [
  ['fpPwr', '开机键线', 'mb.panel.pwr'], ['fpPled', '电源灯线', 'mb.panel.pled'],
  ['fpUsb3', 'USB 3.0 线', 'mb.usb3'], ['fpUsbc', 'USB-C 线', 'mb.usbc'], ['fpHda', 'HD Audio 线', 'mb.aafp'],
]
const remove = (part: string): Action => ({ type: 'remove', part })
const unplugFirst = '先拔下前面板线'
function run(state: BuildState, action: Action) {
  const result = applyAction(c, state, action)
  if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
  return result.state
}

it('extends the previous complete v4 build through five guided connections and restores all five in the standoff demo', () => {
  const previous = { ...c, steps: c.steps.slice(0, c.steps.findIndex(s => s.id === 's.fpPwr')) }
  let state = deserializeState(c, serializeState(completeState(previous)))!
  for (const [part, name, slot] of plugs) {
    const step = nextStep(c, state)
    expect(step).toMatchObject({ id: 's.' + part, after: ['s.pcieGpu'], certainty: 'hint', framing: 'board' })
    expect(step!.variantNote).toContain('也可以在装卡前接')
    expect(step!.deferWhen).toBeUndefined()
    expect(c.parts.find(p => p.id === part)).toMatchObject({ name, tether: { host: 'case' } })
    expect(state.placements[part]).toBeUndefined()
    state = run(state, put(part, slot))
    expect(isStepDone(step!, state)).toBe(true)
  }
  expect(nextStep(c, state)?.id).toBe('s.frontFanChain')
  expect(state).toEqual(stateForStep(c, 's.frontFanChain'))
  for (const rule of [...c.mistakes, ...c.postRules]) {
    const demo = demoState(c, rule.demo)
    expect(evalCond(rule.when, demo), rule.id).toBe(true)
    if (rule.id === 'post.extraStandoff') {
      for (const [part, , slot] of plugs) expect(demo.placements[part]).toEqual({ slot, rotation: 0 })
    }
  }
})

it.each([
  ['fp.pwrWrongPins', 'fpPwr', 'mb.panel.pwr', '开机键要插在 PANEL 的 6、8 针（PWRBTN# 和 GND）上，不然按机箱开机键没有反应。'],
  ['fp.pledWrongPins', 'fpPled', 'mb.panel.pled', 'PLED 接在了其他针位。接到 HDD_LED 时，灯可能随存储活动变化。断电后按 2 正、4 负接回。'],
  ['fp.pledReversed', 'fpPled', 'mb.panel.pled', '电源灯分正负，接反时该亮不亮。把插头掉个头。'],
])('shows %s in its demo and clears it on unplug or correction', (id, part, slot, hint) => {
  const rule = c.mistakes.find(m => m.id === id)
  expect(rule).toMatchObject({ hint, certainty: id === 'fp.pledWrongPins' ? 'hint' : 'confirmed', demo: { base: 's.' + part } })
  const demo = demoState(c, rule!.demo)
  const warnings = (s: BuildState) => activeMistakes(c, s).filter(m => m.id.startsWith('fp.')).map(m => m.id)
  expect(warnings(demo)).toEqual([id])
  expect(warnings(run(demo, remove(part)))).toEqual([])
  expect(warnings(run(demo, put(part, slot)))).toEqual([])
  const step = c.steps.find(s => s.id === 's.' + part)!
  for (const pins of ['pwr', 'pled', 'reset', 'hdd']) for (const rotation of [0, 180] as const) {
    const target = 'mb.panel.' + pins
    const installed = run(stateForStep(c, 's.fpPwr'), put(part, target, rotation))
    const expected = target !== slot ? (part === 'fpPwr' ? 'fp.pwrWrongPins' : 'fp.pledWrongPins')
      : part === 'fpPled' && rotation === 180 ? 'fp.pledReversed' : undefined
    expect(isStepDone(step, installed)).toBe(!expected)
    expect(warnings(installed)).toEqual(expected ? [expected] : [])
  }
})

it.each(['fpPwr', 'fpPled'])('frames PANEL for %s only after the board seats', id => {
  const draggedPart = c.parts.find(p => p.id === id)!
  const desk = createInitialState(c)
  const staged = stateForStep(c, 's.boardSeat')
  const seated = stateForStep(c, 's.mbScrewsPlace')
  expect(chooseFraming({ draggedPart, build: desk, content: c })).toBe('board')
  expect(chooseFraming({ draggedPart, build: staged, content: c, step: nextStep(c, staged) })).toBe('case')
  expect(chooseFraming({ draggedPart, build: seated, content: c, manual: 'case' })).toBe('panel')
})

it.each(['fpPwr', 'fpPled'])('toggles %s only between 0° and 180°', id => {
  const part = c.parts.find(p => p.id === id)!
  const outlet = new Group()
  new Group().add(outlet)
  const cable = { outlet, via: [], anchor: outlet, pickup: outlet, freeLengthM: 1, endOffset: new Vector3() }
  const drag = createDragStore(), pointer = { button: 0, isPrimary: true } as PointerEvent
  expect(drag.getState().begin(part, pointer, undefined, cable)).toBe(true)
  for (const rotation of [0, 180, 0]) {
    expect(drag.getState().rotation).toBe(rotation)
    drag.getState().rotate()
  }
})

it.each([...plugs.map(([part, , slot]) => [part, slot]), ['fpPwr', 'mb.panel.reset'], ['fpPled', 'mb.panel.hdd']])(
  'enforces seated-board and glass access for %s at %s, including v4 links', (part, slot) => {
    const place = put(part, slot)
    const desk = stateForStep(c, 's.boardIntoCase'), staged = run(desk, put('motherboard', 'case.tray'))
    const seated = stateForStep(c, 's.mbScrewsPlace')
    for (const state of [desk, staged]) {
      expect(applyAction(c, state, place).ok).toBe(false)
      const encoded = serializeState({ ...state, placements: { ...state.placements, [part]: { slot, rotation: 0 } } })
      expect(deserializeState(c, encoded)).toBeNull()
    }
    const connected = run(seated, place)
    expect(deserializeState(c, serializeState(connected))).toEqual(connected)
    for (const [state, action] of [[seated, place], [connected, remove(part)]] as const) {
      const closed = run(state, put('glassPanel', 'case.side'))
      expect(applyAction(c, closed, action)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })
    }
    for (const [stroke, phase] of [['lift', 'seated'], ['pull', 'pushed']] as const) {
      const state = { ...connected, flags: { ...connected.flags, ...selectPosition(boardPhase, phase) } }
      for (const action of [doAction('case.board.' + stroke), put('motherboard', 'desk.board')]) {
        expect(applyAction(c, state, action)).toMatchObject({ ok: false, reason: unplugFirst })
      }
      expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: unplugFirst })
      for (const grip of boardGrips) expect(eligibleStages(c, state, grip)).toEqual([])
    }
    expect(run(run(connected, remove(part)), doAction('case.board.lift')).flags[boardPhase.pushed]).toBe(true)
  })

it('reports board power, then the installed card, before the front-panel blocker', () => {
  const wired = stateForStep(c, 's.glassOn')
  const withoutPower = run(run(wired, remove('epsCpu')), remove('atx24Mb'))
  for (const [state, reason] of [[wired, '先拔下主板上的电源线'], [withoutPower, '先拆下显卡']] as const) {
    expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason })
    expect(applyAction(c, state, doAction('case.board.lift'))).toMatchObject({ ok: false, reason })
  }
})
