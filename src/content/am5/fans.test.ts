import { expect, it } from 'vitest'
import { applyAction, canLift } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { isStepDone, nextStep } from '../../engine/guide'
import { activeMistakes } from '../../engine/mistakes'
import { bootPost } from '../__fixtures__/am5-post'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { eligibleStages } from '../../interaction/gesture'
import { stepGuidance } from '../../scene/step-guidance'
import { boardGrips } from './case'
import { doAction, put, turns } from './cooler'
import { boardPhase, selectPosition } from './flags'
import { am5Content as c } from './index'

const upper = 'frontFanUpperPlug', lower = 'frontFanLowerPlug', chain = 'case.frontFan.chain'
const cha = [1, 2, 3, 4].map(i => 'mb.fan.CHA_FAN' + i)
const cpu = ['CPU_FAN', 'CPU_OPT', 'AIO_PUMP'].map(name => 'mb.fan.' + name)
const unplug = '本演练只绘制了主板入箱落平后的风扇走线。搬板前先拔下接到主板的机箱风扇线。'
const remove = (part: string): Action => ({ type: 'remove', part })
function run(s: BuildState, action: Action) {
  const result = applyAction(c, s, action)
  if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
  return result.state
}

it('resumes a complete 4c-1 v4 link through both fan steps and restores both plugs in the standoff demo', () => {
  const old = { ...c, steps: c.steps.slice(0, c.steps.findIndex(s => s.id === 's.fpHda') + 1) }
  let state = deserializeState(c, serializeState(completeState(old)))!
  for (const [id, part, name, kind, slot] of [
    ['s.frontFanChain', upper, '上前扇风扇线', 'fanChain', chain],
    ['s.frontFanHeader', lower, '下前扇风扇线', 'fanPlug', cha[1]],
  ]) {
    const step = nextStep(c, state)
    expect(step).toMatchObject({ id, certainty: 'hint', solution: [put(part, slot)] })
    expect(step!.variantNote).toContain('也可以在装卡前接')
    expect(c.parts.find(p => p.id === part)).toMatchObject({ name, kind: 'caseFanPlug',
      slotKinds: part === upper ? ['fanChain', 'fanPlug'] : [kind], model: 'fan_plug_4pin', tether: { host: 'case' } })
    expect(state.placements[part]).toBeUndefined()
    state = run(state, step!.solution[0])
    expect(isStepDone(step!, state)).toBe(true)
  }
  expect(nextStep(c, state)?.id).toBe('s.rearFan')
  expect(state).toEqual(stateForStep(c, 's.rearFan'))
  for (const rule of [...c.postRules, ...c.mistakes]) {
    const demo = demoState(c, rule.demo)
    expect(evalCond(rule.when, demo), rule.id).toBe(true)
    if (rule.id === 'post.extraStandoff') {
      expect(demo.placements[upper]).toEqual(state.placements[upper])
      expect(demo.placements[lower]).toEqual(state.placements[lower])
      expect(demo.placements.rearFanPlug?.slot).toBe(cha[0])
    }
  }
})

it('keys the upper plug to the chain socket and blocks insertion and removal behind glass', () => {
  const open = stateForStep(c, 's.boardIntoCase')
  for (const action of [put(upper, chain, 180), put(lower, chain), ...[...cha, ...cpu].map(slot => put(upper, slot))]) {
    expect(applyAction(c, open, action).ok).toBe(false)
  }
  const connected = run(open, put(upper, chain))
  for (const [state, action] of [[open, put(upper, chain)], [connected, remove(upper)]] as const) {
    expect(applyAction(c, run(state, put('glassPanel', 'case.side')), action)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })
  }
  expect(run(connected, remove(upper))).toEqual(open)
  const seated = run(stateForStep(c, 's.mbScrewsPlace'), put(upper, chain))
  expect(run(seated, doAction('case.board.lift')).placements[upper].slot).toBe(chain)
})

it.each([lower, 'rearFanPlug'])('guides unplugging %s from CPU_FAN before reconnecting the cooler', plug => {
  const complete = stateForStep(c, 's.glassOn')
  const wrong = run(run(complete, remove('coolerFanPlug')), put(plug, 'mb.fan.CPU_FAN'))
  const step = nextStep(c, wrong)!
  expect(step.id).toBe('s.coolerPlug')
  const relocate = step.solution[0]
  expect(relocate).toMatchObject({ type: 'place', part: plug, slot: expect.stringMatching(/CHA_FAN/) })
  expect(stepGuidance(c, wrong, step).cues.map(cue => cue.role)).toEqual(['source', 'target'])
  const relocated = run(wrong, relocate)
  expect(run(relocated, nextStep(c, relocated)!.solution[0]).placements.coolerFanPlug.slot).toBe('mb.fan.CPU_FAN')
  const closed = run(wrong, put('glassPanel', 'case.side'))
  expect(applyAction(c, closed, relocate)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })

  const unplugged = run(wrong, remove(plug))
  expect(stepGuidance(c, unplugged, step)).toMatchObject({ highlight: [...c.parts.find(p => p.id === 'coolerFanPlug')!.grips!, 'SLOT_mb.fan.CPU_FAN'], arrows: [] })
  const coolerConnected = run(unplugged, nextStep(c, unplugged)!.solution[0])
  const fanStep = nextStep(c, coolerConnected)!
  expect(fanStep.id).toBe(plug === lower ? 's.frontFanHeader' : 's.rearFanPlug')
  expect(run(coolerConnected, fanStep.solution[0])).toEqual(complete)
})

it.each([...cha, ...cpu])('accepts either plug at %s with the correct feedback, board invariant and glass access', slot => {
  const desk = stateForStep(c, 's.coolerPlug')
  const warned = (s: BuildState) => activeMistakes(c, s).some(m => m.id === 'cooler.fanHeader')
  const withCooler = run(desk, put('coolerFanPlug', slot))
  expect(warned(withCooler)).toBe(slot !== cpu[0])
  expect(warned(run(withCooler, remove('coolerFanPlug')))).toBe(false)
  expect(deserializeState(c, serializeState(withCooler))).toEqual(withCooler)
  const open = run(stateForStep(c, 's.boardIntoCase'), remove('coolerFanPlug'))
  for (const state of [open, run(open, put('motherboard', 'case.tray'))]) {
    expect(applyAction(c, state, put(lower, slot))).toMatchObject({ ok: false, reason: unplug })
    const invalid = { ...state, placements: { ...state.placements, [lower]: { slot, rotation: 0 as const } } }
    expect(deserializeState(c, serializeState(invalid))).toBeNull()
  }
  const seated = run(stateForStep(c, 's.mbScrewsPlace'), remove('coolerFanPlug'))
  const connected = run(seated, put(lower, slot))
  const step = c.steps.find(s => s.id === 's.frontFanHeader')!
  expect(isStepDone(step, connected)).toBe(cha.includes(slot))
  expect(activeMistakes(c, connected)).toEqual(activeMistakes(c, seated))
  expect(deserializeState(c, serializeState(connected))).toEqual(connected)
  for (const [state, action] of [[seated, put(lower, slot)], [connected, remove(lower)]] as const) {
    expect(applyAction(c, run(state, put('glassPanel', 'case.side')), action)).toMatchObject({ ok: false, reason: '先拆下玻璃侧板' })
  }
  for (const [stroke, phase] of [['lift', 'seated'], ['pull', 'pushed']] as const) {
    const state = { ...connected, flags: { ...connected.flags, ...selectPosition(boardPhase, phase) } }
    expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: unplug })
    for (const a of [doAction('case.board.' + stroke), put('motherboard', 'desk.board')]) {
      expect(applyAction(c, state, a)).toMatchObject({ ok: false, reason: unplug })
    }
    for (const grip of boardGrips) expect(eligibleStages(c, state, grip)).toEqual([])
  }
  expect(canLift(c, run(connected, put('fpPwr', 'mb.panel.pwr')), 'motherboard')).toEqual({ ok: false, reason: '先拔下前面板线' })
  expect(run(run(connected, remove(lower)), doAction('case.board.lift')).flags[boardPhase.pushed]).toBe(true)
})

const rear = 'rearFan', rearSlot = 'case.rearFan', screws = 'rearFanScrews', screwSlot = 'case.rearFan.screws'
const lead = 'rearFanPlug'
const screwIds = [1, 2, 3, 4].map(i => 'rearFan.screw' + i)

it('resumes the complete 4c-2a v4 payload through all three optional rear fan steps', () => {
  const previous = { ...c, steps: c.steps.slice(0, c.steps.findIndex(s => s.id === 's.frontFanHeader') + 1) }
  const saved = completeState(previous)
  for (const id of Object.keys(saved.flags)) if (id.startsWith('rearFan.')) delete saved.flags[id]
  let state = deserializeState(c, serializeState(saved))!
  const post = bootPost(state)
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
  for (const part of [rear, screws, lead]) expect(state.placements[part]).toBeUndefined()
  for (const id of screwIds) expect(state.flags[id + '.turn0']).toBe(true)
  for (const [id, title, framing] of [
    ['s.rearFan', '把后扇贴到机尾格栅内侧，支撑筋朝外', 'case'],
    ['s.rearFanScrews', '从机外放上四颗风扇螺丝，对角拧紧', 'rear'],
    ['s.rearFanPlug', '把后扇风扇线接到 CHA_FAN', 'board'],
  ]) {
    const step = nextStep(c, state)!
    expect(step).toMatchObject({ id, title, framing, certainty: 'hint' })
    expect(step.body).toContain('后扇选装。原配后位可以留空。')
    for (const action of step.solution) {
      expect(isStepDone(step, state)).toBe(false)
      state = run(state, action)
    }
    expect(isStepDone(step, state)).toBe(true)
    expect(deserializeState(c, serializeState(state))).toEqual(state)
  }
  expect(state.placements).toMatchObject({ rearFan: { slot: rearSlot, rotation: 0 }, rearFanScrews: { slot: screwSlot },
    rearFanPlug: { slot: cha[0] } })
  for (const id of screwIds) expect(state.flags[id + '.turn2']).toBe(true)
  expect(nextStep(c, state)?.id).toBe('s.glassOn')
  expect(state).toEqual(stateForStep(c, 's.glassOn'))
})

it('fastens and wires a reversed rear fan, then unplugs, unscrews and flips it to clear the hint', () => {
  let state = stateForStep(c, 's.rearFan')
  expect(applyAction(c, state, put(screws, screwSlot))).toMatchObject({ ok: false, reason: '先把后扇贴到机尾格栅内侧' })
  expect(applyAction(c, state, put(lead, cha[0])).ok).toBe(false)
  state = run(state, put(rear, rearSlot, 180))
  expect(deserializeState(c, serializeState(state))).toEqual(state)
  const warning = () => activeMistakes(c, state).find(m => m.id === 'rearFanReversed')
  expect(warning()).toMatchObject({ hint: '后扇装反了。获电转动时会向箱内送风。', certainty: 'hint' })
  const first = nextStep(c, state)!
  expect(first.id).toBe('s.rearFan')
  const fastening = c.steps.find(s => s.id === 's.rearFanScrews')!
  expect(fastening.turn).toBe(1)
  for (const action of fastening.solution) state = run(state, action)
  expect(isStepDone(fastening, state)).toBe(true)
  state = run(state, put(lead, cha[0]))
  expect(canLift(c, state, rear)).toEqual({ ok: false, reason: '先拔下风扇线。' })
  state = run(state, remove(lead))
  for (const id of screwIds) {
    expect(canLift(c, state, rear)).toEqual({ ok: false, reason: '先拧下四颗风扇螺丝' })
    expect(canLift(c, state, screws)).toEqual({ ok: false, reason: '先把四颗风扇螺丝拧下来' })
    for (const action of turns(id, 1, 0)) state = run(state, action)
  }
  state = run(run(state, remove(screws)), remove(rear))
  state = run(state, put(rear, rearSlot))
  expect(warning()).toBeUndefined()
  expect(isStepDone(first, state)).toBe(true)
})

it.each([...cha, ...cpu])('rear lead at %s obeys the seated-board invariant and unplug-before-lift rule', slot => {
  const desk = run(run(stateForStep(c, 's.boardIntoCase'), remove('coolerFanPlug')), put(rear, rearSlot))
  expect(applyAction(c, desk, put(lead, slot))).toMatchObject({ ok: false, reason: unplug })
  const invalid = { ...desk, placements: { ...desk.placements, [lead]: { slot, rotation: 0 as const } } }
  expect(deserializeState(c, serializeState(invalid))).toBeNull()
  let state = run(desk, put('motherboard', 'case.tray'))
  state = run(run(state, doAction('case.board.push')), doAction('case.board.seat'))
  state = run(state, put(lead, slot))
  expect(deserializeState(c, serializeState(state))).toEqual(state)
  expect(isStepDone(c.steps.find(s => s.id === 's.rearFanPlug')!, state)).toBe(cha.includes(slot))
  expect(activeMistakes(c, state)).toEqual(activeMistakes(c, run(state, remove(lead))))
  expect(canLift(c, state, 'motherboard')).toEqual({ ok: false, reason: unplug })
  expect(applyAction(c, state, doAction('case.board.lift'))).toMatchObject({ ok: false, reason: unplug })
  for (const grip of boardGrips) expect(eligibleStages(c, state, grip)).toEqual([])
  const free = run(state, remove(lead))
  expect(run(run(free, doAction('case.board.lift')), doAction('case.board.pull')).placements[rear].slot).toBe(rearSlot)
})

it('guides each action from a wired, reversed and fully tightened fan through a complete repair', () => {
  const fastening = c.steps.find(step => step.id === 's.rearFanScrews')!
  let state = demoState(c, { base: 's.rearFan', actions: [
    put(rear, rearSlot, 180), ...fastening.solution, put(lead, cha[0]),
  ] })
  const sequence = [remove(lead), ...[1, 0].flatMap(level => screwIds.map(id => doAction(id + '.to' + level))),
    remove(screws), remove(rear), put(rear, rearSlot), ...fastening.solution, put(lead, cha[0])]
  for (const expected of sequence) {
    const step = nextStep(c, state)!
    const guidance = stepGuidance(c, state, step)
    expect(step.solution[0]).toEqual(expected)
    if (step.id === 's.rearFan') {
      expect(step.variantNote).toContain('拧松')
      if (expected.type === 'remove' && expected.part === lead) {
        expect(step.framing).toBe('board')
        expect(guidance.arrows[0]?.stage).toMatchObject({ part: lead, wrongHint: '握住插头外壳，拔下插头。' })
      } else if (expected.type === 'do') {
        expect(step.framing).toBe('rear')
        const engaged = screwIds.filter(id => !state.flags[id + '.turn0'])
        expect(guidance.arrows.map(a => a.stage.handle).sort()).toEqual(engaged.map(id => 'HANDLE_' + id).sort())
        expect(guidance.arrows.every(a => a.stage.turn === -1)).toBe(true)
      } else if (expected.type === 'remove') {
        expect(guidance.highlight).toEqual(c.parts.find(p => p.id === expected.part)!.grips)
      } else expect(guidance.highlight).toEqual(['SLOT_' + rearSlot])
    }
    state = run(state, step.solution[0])
  }
  expect(nextStep(c, state)?.id).toBe('s.glassOn')
  expect(state).toEqual(stateForStep(c, 's.glassOn'))
})

it('guides the rear lead to the first free CHA header when the front lead occupies CHA_FAN1', () => {
  const build = run(stateForStep(c, 's.rearFanPlug'), put(lower, cha[0]))
  const step = nextStep(c, build)!
  expect(step.solution).toEqual([put(lead, cha[1])])
  expect(stepGuidance(c, build, step).highlight).toEqual(['HANDLE_plug.body', 'SLOT_' + cha[1]])
  expect(nextStep(c, run(build, step.solution[0]))?.id).toBe('s.glassOn')
})

it('highlights CHA_FAN1 for the front lead when the rear lead already occupies CHA_FAN2', () => {
  const build = demoState(c, { base: 's.frontFanHeader', actions: [put(rear, rearSlot), put(lead, cha[1])] })
  const step = nextStep(c, build)!
  expect(step.id).toBe('s.frontFanHeader')
  expect(step.solution).toEqual([put(lower, cha[0])])
  expect(stepGuidance(c, build, step).highlight).toEqual(['HANDLE_plug.body', 'SLOT_' + cha[0]])
  expect(isStepDone(step, run(build, step.solution[0]))).toBe(true)
})

it('requires removal of the loose screw group before lifting the fan and rejects orphan screws on restore', () => {
  const build = run(stateForStep(c, 's.rearFanScrews'), put(screws, screwSlot))
  expect(canLift(c, build, rear)).toEqual({ ok: false, reason: '先拧下四颗风扇螺丝' })
  const orphan = structuredClone(build)
  delete orphan.placements[rear]
  expect(deserializeState(c, serializeState(orphan))).toBeNull()
  const empty = run(run(build, remove(screws)), remove(rear))
  expect(empty).toEqual(stateForStep(c, 's.rearFan'))
  expect(deserializeState(c, serializeState(empty))).toEqual(empty)
})
