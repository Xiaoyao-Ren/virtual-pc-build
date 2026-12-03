import { expect, it } from 'vitest'
import { applyAction, cableHeadAction, canLift } from '../../engine/apply'
import { handleNode, pickHandleAction } from '../../engine/handles'
import { evaluatePost } from '../../engine/post'
import { stateForStep, completeState, demoState } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, BuildState } from '../../engine/types'
import { doAction, put, removeCooler } from './cooler'
import { loosenPciScrews } from './gpu'
import { am5Content as c } from './index'
import { modelPlacement } from '../../engine/poses'

const complete = stateForStep(c, 's.glassOn')
const remove = (part: string): Action => ({ type: 'remove', part })
const lockReason = '先拔下电源线，再装拆机箱里的零件。'
const connect = ['power.acIn', 'power.switchOn'].map(doAction)
const press = doAction('power.button')
const boot = [...connect, press]
const restore = (s: BuildState) => deserializeState(c, serializeState(s))

function run(state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return state
}

it('replays a lone failed button press and preserves the attempt in a v4 link', () => {
  const tried = demoState(c, { base: 'complete', actions: [press] })
  expect(complete.flags).toMatchObject({ 'power.attempt': false, 'power.on': false })
  expect(tried.flags).toMatchObject({ 'power.attempt': true, 'power.on': false })
  expect(restore(tried)).toEqual(tried)
})

it('requires AC, the rocker, both PSU plugs, the board plug and the correct power-switch pins', () => {
  // Skip the 10-pin connection on the accessible PSU before installing it in the case.
  const without10 = completeState({ ...c, steps: c.steps.map(step => ({ ...step,
    solution: step.solution.filter(a => !(a.type === 'place' && a.part === 'atx10')) })) })
  for (const broken of [
    run(complete, doAction('power.switchOn')), run(complete, doAction('power.acIn')),
    run(complete, remove('atx24Mb'), ...connect), run(without10, ...connect),
    run(complete, put('fpPwr', 'mb.panel.reset'), ...connect),
    run(complete, remove('fpPwr'), ...connect),
  ]) {
    expect(run(broken, press).flags).toMatchObject({ 'power.attempt': true, 'power.on': false })
    expect(restore({ ...broken, flags: { ...broken.flags, 'power.on': true } })).toBeNull()
  }
  for (const rotation of [0, 180] as const) {
    const wired = run(complete, put('fpPwr', 'mb.panel.pwr', rotation), ...connect)
    expect(wired.flags['power.on']).toBe(false)
    expect(run(wired, press).flags['power.on']).toBe(true)
  }
})

it('pauses before power when the tower is missing and upgrades an old running v4 link', () => {
  const running = run(complete, ...removeCooler, ...boot)
  expect(running.flags['power.on']).toBe(false)
  expect(restore({ ...running, flags: { ...running.flags, 'power.on': true } })).toEqual(running)
  expect(evaluatePost(c, running)).toMatchObject({ outcome: 'paused', fatal: { id: 'post.noCooler' } })
  expect(restore(running)).toEqual(running)
})

it('blocks place, remove, do and lifting while AC is connected, including after a repeated press or rocker O', () => {
  const ready = run(complete, ...connect)
  const running = run(ready, press)
  const shortPress = run(running, press)
  const switchedOff = run(running, doAction('power.switchOff'))
  expect(shortPress.flags).toMatchObject({ 'power.on': true, 'power.attempt': true, 'power.switch': true, 'power.ac': true })
  expect(switchedOff.flags).toMatchObject({ 'power.on': false, 'power.attempt': false, 'power.switch': false, 'power.ac': true })
  for (const state of [ready, running, shortPress, switchedOff]) {
    for (const action of [put('fpPwr', 'mb.panel.reset'), remove('fpPwr'), remove('psu'), doAction('case.pciScrew2.to1')]) {
      expect(applyAction(c, state, action)).toEqual({ ok: false, state, reason: lockReason })
    }
    expect(canLift(c, state, 'fpPwr')).toEqual({ ok: false, reason: lockReason })
    expect(restore(state)).toEqual(state)
  }
  expect(run(switchedOff, doAction('power.switchOn')).flags['power.on']).toBe(false)
})

it('unplugging cuts power, preserves rocker I, and permits assembly again', () => {
  const unplugged = run(complete, ...boot, doAction('power.acOut'))
  expect(unplugged.flags).toMatchObject({ 'power.ac': false, 'power.switch': true, 'power.on': false, 'power.attempt': false })
  expect(restore(unplugged)).toEqual(unplugged)
  expect(canLift(c, unplugged, 'fpPwr')).toEqual({ ok: true })
  const repaired = run(unplugged, remove('fpPwr'), put('fpPwr', 'mb.panel.pwr'), doAction('case.pciScrew2.to1'))
  expect(run(repaired, doAction('power.acIn')).flags['power.on']).toBe(false)
})

it('keeps the display positions exclusive when changing cables on a running build', () => {
  const running = run(complete, ...boot)
  let state = running
  for (const [id, gpu, board] of [
    ['display.toGpu', true, false], ['display.toBoard', false, true], ['display.off', false, false],
  ] as const) {
    state = run(state, doAction(id))
    expect(state).toEqual({ ...running, flags: { ...running.flags, 'display.gpu': gpu, 'display.board': board } })
    expect(restore(state)).toEqual(state)
  }
})

it('permits exactly five cable-head commands and three physical buttons on AC', () => {
  const running = run(complete, ...boot)
  const heads = [
    ['acPlug', 'psu.ac', 'power.acIn'], ['acPlug', null, 'power.acOut'],
    ['hdmiPlug', 'gpu.hdmi', 'display.toGpu'], ['hdmiPlug', 'mb.hdmi', 'display.toBoard'],
    ['hdmiPlug', null, 'display.off'],
  ] as const
  const buttons = [
    ['psu', 'HANDLE_psu.rocker.on', 'power.switchOn'], ['psu', 'HANDLE_psu.rocker.off', 'power.switchOff'],
    ['case', 'HANDLE_case.powerButton', 'power.button'],
  ] as const
  const allowed = [...heads, ...buttons].map(([, , id]) => id)
  expect(c.power?.allowedActions.toSorted()).toEqual(allowed.toSorted())
  for (const [part, target, id] of heads) {
    const command = cableHeadAction(c, part, target)
    expect(command).toEqual(doAction(id))
    const action = c.actions.find(a => a.id === id)!
    expect(handleNode(action)).toBeNull()
    expect(pickHandleAction(c, running, 'HANDLE_' + id)).toBeNull()
    expect(applyAction(c, running, command!).ok, id).toBe(true)
  }
  for (const [host, node, id] of buttons) {
    const action = c.actions.find(a => a.id === id)!
    expect(action.host).toBe(host)
    expect(handleNode(action)).toBe(node)
    expect(pickHandleAction(c, running, node)).toBe(id)
    expect(applyAction(c, running, doAction(id)).ok, id).toBe(true)
  }
  expect(cableHeadAction(c, 'hdmiPlug', 'gpu.dp')).toBeNull()
  expect(cableHeadAction(c, 'acPlug', 'mb.hdmi')).toBeNull()
  expect(cableHeadAction(c, 'epsCpu', null)).toBeNull()
  const other = { ...c.actions[0], id: 'power.assembly' }
  expect(applyAction({ ...c, actions: [...c.actions, other] }, running, doAction(other.id)))
    .toEqual({ ok: false, state: running, reason: lockReason })
})

it('replays a failed press, retries with the AC head, then hot-swaps and unplugs the running display', () => {
  let build = run(complete, press)
  expect(evaluatePost(c, build)).toMatchObject({ outcome: 'no-power', fatal: { id: 'post.noAc' } })
  expect(modelPlacement(c, build, 'acPlug')).toBeUndefined()
  expect(modelPlacement(c, build, 'hdmiPlug')).toBeUndefined()
  build = run(build, cableHeadAction(c, 'acPlug', 'psu.ac')!)
  expect(modelPlacement(c, build, 'acPlug')?.slot).toBe('psu.ac')
  expect(build.flags['power.attempt']).toBe(false)
  build = run(build, doAction('power.switchOn'), press)
  for (const [target, position, screen] of [
    ['gpu.hdmi', 'gpu.hdmi', 'bios'], ['mb.hdmi', 'mb.hdmi', 'no-signal'],
    [null, undefined, 'no-signal'], ['gpu.hdmi', 'gpu.hdmi', 'bios'], [null, undefined, 'no-signal'],
  ] as const) {
    build = run(build, cableHeadAction(c, 'hdmiPlug', target)!)
    expect(modelPlacement(c, build, 'hdmiPlug')?.slot).toBe(position)
    expect(build.flags).toMatchObject({ 'power.on': true, 'power.attempt': true })
    expect(evaluatePost(c, build).screen).toBe(screen)
  }
  build = run(build, cableHeadAction(c, 'acPlug', null)!)
  expect(modelPlacement(c, build, 'acPlug')).toBeUndefined()
  expect(build.flags['power.on']).toBe(false)
  expect(build.placements).toEqual(complete.placements)
})

it.each([
  [true, false, 'gpu.hdmi'], [false, true, 'mb.hdmi'], [false, false, undefined],
] as const)('derives both cable heads from a powered 5a v4 link (gpu %s, board %s)', (gpu, board, at) => {
  // Construct the old wire format independently of the current encoder and power actions.
  const placements = { ...complete.placements }
  delete placements.acPlug
  delete placements.hdmiPlug
  const flags = { ...complete.flags, 'power.ac': true, 'power.switch': true, 'power.on': true,
    'power.attempt': true, 'display.gpu': gpu, 'display.board': board }
  const link = btoa(JSON.stringify({ v: 4, placements, flags }))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  const build = deserializeState(c, link)!
  expect(modelPlacement(c, build, 'acPlug')?.slot).toBe('psu.ac')
  expect(modelPlacement(c, build, 'hdmiPlug')?.slot).toBe(at)
  expect(build.placements).toEqual(placements)
})

it('opens a pre-power v4 link with its assembly intact and rejects a display wired to both outputs', () => {
  const oldFlags = Object.fromEntries(Object.entries(complete.flags).filter(([id]) => !/^(power|display)\./.test(id)))
  const restored = restore({ ...complete, flags: oldFlags })
  expect(restored).toEqual(complete)
  expect(restored?.flags).toMatchObject({ 'power.ac': false, 'power.switch': false, 'power.on': false,
    'power.attempt': false, 'display.gpu': false, 'display.board': false })
  expect(restore({ ...complete, flags: { ...complete.flags, 'display.gpu': true, 'display.board': true } })).toBeNull()
})

it('clears a failed attempt on disconnect, switch-off or restoring the missing supply', () => {
  for (const [first, restoreSupply] of [['power.acIn', 'power.switchOn'], ['power.switchOn', 'power.acIn']]) {
    const failed = run(complete, doAction(first), press)
    expect(failed.flags['power.attempt']).toBe(true)
    for (const action of ['power.acOut', 'power.switchOff', restoreSupply]) {
      expect(run(failed, doAction(action)).flags).toMatchObject({ 'power.attempt': false, 'power.on': false })
    }
  }
})

it('cites this motherboard’s HDMI and DisplayPort outputs for the board connection', () => {
  const refs = c.actions.find(a => a.id === 'display.toBoard')!.sources
  expect(refs.some(ref => ref.note?.includes('HDMI') && ref.note.includes('DisplayPort') &&
    c.sources.find(source => source.id === ref.id)?.url.endsWith('/tuf-gaming-b650-plus-wifi/techspec/'))).toBe(true)
})

it('requires the hand to release every active hold before connecting AC', () => {
  const held = demoState(c, { base: 's.openLever', actions: [doAction('lever.press')] })
  expect(applyAction(c, held, doAction('power.acIn'))).toEqual({ ok: false, state: held, reason: '先松开手上的零件' })
  const powered = run(held, doAction('lever.release.toLocked'), doAction('power.acIn'))
  expect(restore(powered)).toEqual(powered)
})

it('connects the monitor only to an installed card and requires unplugging before lifting it', () => {
  const empty = demoState(c, { base: 's.gpuSeat', actions: [] })
  expect(applyAction(c, empty, doAction('display.toGpu'))).toEqual({ ok: false, state: empty, reason: '本演练先装好显卡，再把显示线接到显卡挡板。' })
  expect(restore({ ...empty, flags: { ...empty.flags, 'display.gpu': true } })).toBeNull()
  const unlocked = run(complete, doAction('display.toGpu'), remove('pcieGpu'), ...loosenPciScrews, doAction('pcieLatch.open'))
  expect(applyAction(c, unlocked, doAction('gpu.lift'))).toEqual({ ok: false, state: unlocked, reason: '先拔下显卡上的显示线' })
  const staged = run(empty, put('gpu', 'mb.pcie16_1'), doAction('display.toGpu'))
  expect(restore(staged)).toEqual(staged)
  expect(canLift(c, staged, 'gpu')).toEqual({ ok: false, reason: '先拔下显卡上的显示线' })
  expect(applyAction(c, staged, remove('gpu'))).toEqual({ ok: false, state: staged, reason: '先拔下显卡上的显示线' })
  for (const action of ['display.off', 'display.toBoard']) {
    expect(run(staged, doAction(action), remove('gpu')).placements.gpu).toBeUndefined()
  }
})

it('requires the board seated for its display cable and requires unplugging before moving it', () => {
  const desk = demoState(c, { base: 's.boardIntoCase', actions: [] })
  expect(applyAction(c, desk, doAction('display.toBoard')).ok).toBe(false)
  expect(restore({ ...desk, flags: { ...desk.flags, 'display.board': true } })).toBeNull()
  const staged = run(desk, put('motherboard', 'case.tray'))
  const pushed = run(staged, doAction('case.board.push'))
  const reason = '先拔下主板上的显示线'
  for (const [build, moves] of [[staged, ['push']], [pushed, ['seat', 'pull']]] as const) {
    expect(applyAction(c, build, doAction('display.toBoard'))).toMatchObject({ ok: false, state: build })
    // Older v4 builds could already have HDMI connected at either intermediate position.
    const old = { ...build, flags: { ...build.flags, 'display.board': true } }
    const restored = restore(old)!
    expect(restored).toEqual(old)
    expect(canLift(c, restored, 'motherboard')).toEqual({ ok: false, reason })
    expect(applyAction(c, restored, put('motherboard', 'desk.board'))).toMatchObject({ ok: false, reason })
    for (const move of moves) {
      expect(applyAction(c, restored, doAction('case.board.' + move))).toMatchObject({ ok: false, reason })
      expect(run(restored, doAction('display.off'), doAction('case.board.' + move))).toEqual(run(build, doAction('case.board.' + move)))
    }
  }
  const seated = run(pushed, doAction('case.board.seat'), doAction('display.toBoard'))
  expect(restore(seated)).toEqual(seated)
  expect(applyAction(c, seated, doAction('case.board.lift'))).toMatchObject({ ok: false, reason })
  const removed = run(seated, doAction('display.off'), doAction('case.board.lift'), doAction('case.board.pull'),
    put('motherboard', 'desk.board'))
  expect(restore(removed)).toEqual(removed)
  expect(removed.flags['display.board']).toBe(false)
})

it('represents the physical cable heads exclusively by do commands', () => {
  for (const [id, slot] of [['acPlug', 'psu.ac'], ['hdmiPlug', 'gpu.hdmi'], ['hdmiPlug', 'mb.hdmi']]) {
    expect(c.parts.find(p => p.id === id)?.tether).toBeDefined()
    expect(c.slots.some(s => s.id === slot)).toBe(true)
    const placement = { slot, rotation: 0 as const }
    expect(applyAction(c, complete, { type: 'place', part: id, ...placement }).ok).toBe(false)
    expect(restore({ ...complete, placements: { ...complete.placements, [id]: placement } })).toBeNull()
  }
})
