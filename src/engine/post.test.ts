import { expect, it } from 'vitest'
import { mini } from './__fixtures__/mini'
import { applyAction, createInitialState } from './apply'
import { evaluatePost } from './post'
import type { Action } from './types'
import { am5Content } from '../content/am5'
import { completeState, demoState } from './presets'
import { doAction, put, removeCooler } from '../content/am5/cooler'
import { loosenPciScrews } from '../content/am5/gpu'
import { deserializeState, serializeState } from './serialize'

function replay(actions: Action[]) {
  let state = createInitialState(mini)
  for (const action of actions) {
    const result = applyAction(mini, state, action)
    expect(result.ok).toBe(true)
    state = result.state
  }
  return state
}

const installCpu: Action[] = [
  { type: 'do', action: 'mb.socket.open' },
  { type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 },
]
const ramInB2: Action = { type: 'place', part: 'ram1', slot: 'mb.dimm.B2', rotation: 0 }

it('reports the missing CPU first when both CPU and RAM are absent', () => {
  expect(evaluatePost(mini, createInitialState(mini))).toMatchObject({
    outcome: 'no-post', led: 'CPU', fatal: { id: 'noCpu' }, warnings: [],
  })
})

it('reports missing RAM once the CPU is installed', () => {
  expect(evaluatePost(mini, replay(installCpu))).toMatchObject({
    outcome: 'no-post', led: 'DRAM', fatal: { id: 'noRam' },
  })
})

it('reports an unlatched A2 DIMM once both parts are installed', () => {
  const state = replay([...installCpu, { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 }])
  expect(evaluatePost(mini, state)).toMatchObject({
    outcome: 'no-post', led: 'DRAM', fatal: { id: 'ramUnlatched' },
  })
})

it('passes POST with a warning for RAM in B2', () => {
  const result = evaluatePost(mini, replay([...installCpu, ramInB2]))
  expect(result.outcome).toBe('ok')
  expect(result.led).toBeUndefined()
  expect(result.fatal).toBeUndefined()
  expect(result.warnings.map(rule => rule.id)).toEqual(['ramInB2Only'])
})

it('keeps all matching warnings in order even after a fatal rule', () => {
  const warning = mini.postRules.find(rule => rule.id === 'ramInB2Only')!
  const content = { ...mini, postRules: [...mini.postRules, { ...warning, id: 'secondWarning' }] }
  const result = evaluatePost(content, replay([ramInB2]))
  expect(result.fatal?.id).toBe('noCpu')
  expect(result.warnings.map(rule => rule.id)).toEqual(['ramInB2Only', 'secondWarning'])
})

it.each(mini.postRules)('reports POST rule $id when its demo is replayed', rule => {
  expect(rule.demo.base).toBe('initial')
  const result = evaluatePost(mini, replay(rule.demo.actions))
  if (rule.severity === 'fatal') expect(result.fatal).toBe(rule)
  else expect(result.warnings).toContain(rule)
})

it('pauses before power for an extra standoff under a seated board', () => {
  const rule = am5Content.postRules.find(r => r.id === 'post.extraStandoff')
  expect(rule).toMatchObject({ severity: 'fatal', outcome: 'paused', certainty: 'confirmed', demo: { base: 'complete' } })
  const state = demoState(am5Content, rule!.demo)
  expect(state.flags['power.on']).toBe(false)
  const post = evaluatePost(am5Content, state)
  expect(post.fatal).toBe(rule)
  expect(post.led).toBeUndefined()
})

const c = am5Content
const remove = (part: string): Action => ({ type: 'remove', part })
const powerUp = ['power.acIn', 'power.switchOn', 'power.button'].map(doAction)
const atGpu = doAction('display.toGpu')
const atBoard = doAction('display.toBoard')
const liftCard = [remove('pcieGpu'), ...loosenPciScrews, doAction('pcieLatch.open'), doAction('gpu.lift')]

function start(...actions: Action[]) {
  return demoState(c, { base: 's.glassOn', actions: [...actions, atGpu, ...powerUp] })
}

it.each([
  ['post.noAc', 'power', 'no-power', 'confirmed'], ['post.no24', 'power', 'no-power', 'confirmed'],
  ['post.only18', 'power', 'no-power', 'confirmed'], ['post.powerSwitch', 'power', 'no-power', 'confirmed'],
  ['post.noEps', null, 'no-post', 'hint'], ['post.noCooler', null, 'paused', 'confirmed'],
  ['post.noRam', 'DRAM', 'no-post', 'confirmed'], ['post.unseatedRam', 'DRAM', 'no-post', 'hint'],
  ['post.gpuNoPower', null, 'no-display', 'hint'], ['post.gpuUnseated', null, 'no-display', 'hint'],
])('replays %s at its documented stage, with a light only where sourced', (id, stage, outcome, certainty) => {
  const rule = c.postRules.find(r => r.id === id)!
  expect(rule.stage ?? null).toBe(stage)
  expect(rule).toMatchObject({ severity: 'fatal', certainty })
  const state = demoState(c, rule.demo)
  expect(state.flags).toMatchObject({ 'power.on': outcome !== 'paused' && outcome !== 'no-power', 'power.attempt': true })
  const result = evaluatePost(c, state)
  expect(result).toMatchObject({ stage, outcome, screen: 'no-signal', training: false })
  expect(result.fatal).toBe(rule)
  expect(result.led).toBe(({ 'post.noCpu': 'CPU', 'post.noRam': 'DRAM' } as Record<string, string>)[id])
  expect(deserializeState(c, serializeState(state))).toEqual(state)
})

it.each([
  ['gpuLatchOpen', [doAction('pcieLatch.open')], 'hint'],
  ['pledOff', [remove('fpPled')], 'confirmed'],
  ['pledOff', [put('fpPled', 'mb.panel.pled', 180)], 'confirmed'],
  ['frontUsbA', [remove('fpUsb3')], 'confirmed'], ['frontUsbC', [remove('fpUsbc')], 'confirmed'],
  ['frontAudio', [remove('fpHda')], 'confirmed'], ['chaFanEmpty', [remove('frontFanUpperPlug')], 'confirmed'],
  ['chaFanEmpty', [remove('frontFanLowerPlug')], 'confirmed'], ['chaFanEmpty', [remove('rearFanPlug')], 'confirmed'],
] as const)('reports %s as the only warning on an otherwise working build', (name, actions, certainty) => {
  const post = evaluatePost(c, start(...actions))
  expect(post).toMatchObject({ stage: 'bios', outcome: 'ok', screen: 'bios' })
  expect(post.led).toBeUndefined()
  expect(post.warnings.map(rule => [rule.id, rule.certainty])).toEqual([['post.' + name, certainty]])
})

it('prioritizes CPU cooling over DRAM and the board connector over the missing 10-pin branch', () => {
  const loose = start(...removeCooler, doAction('latch.A2.open.eject'))
  expect(evaluatePost(c, loose).fatal?.id).toBe('post.noCooler')
  const rule = c.postRules.find(r => r.id === 'post.only18')!
  const noBoardPlug = demoState(c, { ...rule.demo, actions: [...rule.demo.actions, doAction('power.acOut'),
    ...c.steps.find(s => s.id === 's.casePanelScrews')!.solution, ...c.steps.find(s => s.id === 's.casePanelOff')!.solution,
    remove('atx24Mb'), ...powerUp] })
  expect(evaluatePost(c, noBoardPlug)).toMatchObject({ stage: 'power', fatal: { id: 'post.no24' } })
})

it('distinguishes standby, a failed press, BIOS and changing display ports while running', () => {
  const ready = demoState(c, { base: 'complete', actions: [atGpu, ...powerUp.slice(0, 2)] })
  expect(evaluatePost(c, ready)).toMatchObject({ stage: 'power', screen: 'none', training: false })
  expect(evaluatePost(c, ready).fatal).toBeUndefined()
  const running = applyAction(c, ready, doAction('power.button')).state
  expect(evaluatePost(c, running)).toMatchObject({ outcome: 'ok', stage: 'bios', screen: 'bios', training: false, warnings: [] })
  const onBoard = evaluatePost(c, applyAction(c, running, atBoard).state)
  expect(onBoard).toMatchObject({ outcome: 'ok', stage: 'bios', screen: 'no-signal' })
  expect(onBoard.warnings.map(rule => [rule.id, rule.certainty])).toEqual([['post.displayOnBoard', 'hint']])
  expect(evaluatePost(c, applyAction(c, running, doAction('display.off')).state)).toMatchObject({
    outcome: 'ok', stage: 'bios', screen: 'no-signal', warnings: [],
  })
  const failed = demoState(c, { base: 'complete', actions: [atGpu, doAction('power.button')] })
  expect(evaluatePost(c, failed)).toMatchObject({ outcome: 'no-power', screen: 'no-signal', fatal: { id: 'post.noAc' } })
})

it.each([
  ['unpowered', [remove('pcieGpu')]], ['six pins only', [remove('pcieGpu'), put('pcieGpu', 'gpu.pcie8')]],
  ['unseated', liftCard],
] as const)('never presents BIOS on either port with the card %s', (fault, actions) => {
  const state = start(...actions)
  if (fault === 'six pins only') state.flags['pcie.twoSeated'] = false
  for (const port of [atGpu, atBoard]) {
    const result = evaluatePost(c, applyAction(c, state, port).state)
    expect(result.screen).toBe('no-signal')
    expect(result.warnings.map(rule => rule.id)).not.toContain('post.displayOnBoard')
    expect(result.outcome).toBe('no-display')
  }
})

it('uses the 7700X on the motherboard port when the card is absent', () => {
  const build = demoState(c, { base: 's.glassOn', actions: [...liftCard, remove('gpu'), atBoard, ...powerUp] })
  expect(evaluatePost(c, build)).toMatchObject({ outcome: 'ok', screen: 'bios' })
  expect(evaluatePost({ ...c, bios: { ...c.bios!, integratedGraphics: false } }, build).screen).toBe('no-signal')
  expect(applyAction(c, build, atGpu)).toMatchObject({ ok: false, state: build, reason: '本演练先装好显卡，再把显示线接到显卡挡板。' })
})

it('separates the cooler lead diagnosis from the firmware speed detection error', () => {
  const wrongHeader = put('coolerFanPlug', 'mb.fan.CPU_OPT')
  const unwired = start(wrongHeader)
  const empty = evaluatePost(c, unwired)
  expect(empty.screen).toBe('fan-error')
  expect(empty.warnings.map(rule => rule.id)).toEqual(expect.arrayContaining(['post.cpuFanEmpty']))
  expect(evaluatePost(c, applyAction(c, unwired, atBoard).state).screen).toBe('no-signal')
  expect(evaluatePost(c, applyAction(c, unwired, doAction('display.off')).state).screen).toBe('no-signal')
  for (const lead of ['frontFanLowerPlug', 'rearFanPlug']) {
    const occupied = evaluatePost(c, start(wrongHeader, put(lead, 'mb.fan.CPU_FAN')))
    expect(occupied.screen).toBe('bios')
    expect(occupied.warnings.map(rule => rule.id)).toEqual(['post.coolerFanHeader'])
    expect(occupied.warnings[0].message + occupied.warnings[0].explanation).not.toMatch(/N\/A|无转速反馈|F1/)
  }
})

it('accepts inverted power-switch wiring, reports wrong PLED pins and allows an absent optional rear fan', () => {
  const state = start(put('fpPwr', 'mb.panel.pwr', 180), put('fpPled', 'mb.panel.hdd'))
  expect(evaluatePost(c, state)).toMatchObject({ stage: 'bios', warnings: [{ id: 'post.pledWrongPins' }], screen: 'bios' })
  const withoutRear = demoState(c, { base: 's.rearFan', actions: [atGpu, ...powerUp] })
  expect(evaluatePost(c, withoutRear)).toMatchObject({ stage: 'bios', warnings: [], screen: 'bios' })
  expect(withoutRear.placements.rearFan).toBeUndefined()
})

it('requires genuine presses and exportable end states for every POST demo', () => {
  expect(completeState(c).flags['power.ac']).toBe(false)
  for (const rule of c.postRules) {
    expect(rule.demo.actions.at(-1), rule.id).toEqual(doAction('power.button'))
    const state = demoState(c, rule.demo)
    const post = evaluatePost(c, state)
    expect(state.flags['power.attempt'], rule.id).toBe(true)
    if (rule.severity === 'warning') {
      expect(post.fatal, rule.id).toBeUndefined()
      expect(post.warnings.map(warning => warning.id), rule.id).toContain(rule.id)
    }
    expect(deserializeState(c, serializeState(state)), rule.id).toEqual(state)
  }
  expect(c.postRules.filter(rule => rule.led).map(rule => rule.id)).toEqual(['post.noCpu', 'post.noRam'])
  for (const id of ['post.noRam', 'post.unseatedRam']) expect(c.postRules.find(r => r.id === id)?.demo.base).toBe('complete')
  expect(c.postRules.find(r => r.id === 'post.noAc')?.demo.actions).toEqual([doAction('power.button')])
})

it('keeps table priority when comparing staged and unstaged fatal rules, with no invented power stage', () => {
  const legacy = { ...mini.postRules[0], led: undefined }
  const staged = { ...legacy, id: 'staged', stage: 'CPU' as const }
  for (const postRules of [[legacy, staged], [staged, legacy]]) {
    const result = evaluatePost({ ...mini, postRules }, createInitialState(mini))
    expect(result.fatal).toBe(postRules[0])
    expect(result.stage).toBe(postRules[0] === legacy ? null : 'CPU')
  }
})

it('also leaves an old unstaged no-power rule unspecified after a failed button press', () => {
  const noAc = c.postRules.find(rule => rule.id === 'post.noAc')!
  const content = { ...c, postRules: [{ ...noAc, stage: undefined }] }
  expect(evaluatePost(content, demoState(c, noAc.demo))).toMatchObject({ outcome: 'no-power', stage: null, fatal: { id: noAc.id } })
})

it('keeps an earlier DRAM fault separate from an empty fan header', () => {
  const state = start(remove('coolerFanPlug'), ...['A2', 'B2'].flatMap((slot, i) =>
    [doAction('latch.' + slot + '.open.eject'), remove('ram' + (i + 1))]))
  const post = evaluatePost(c, state)
  expect(post.fatal?.id).toBe('post.noRam')
  expect(post.checks?.map(rule => rule.message)).toContain('CPU_FAN 也没接。')
  expect(post.warnings.some(rule => /F1|N\/A/.test(rule.explanation))).toBe(false)
})

it('prioritizes missing EPS over a CPU diagnosis without claiming a lamp or POST stage', () => {
  const state = start(remove('epsCpu'))
  delete state.placements.cpu
  const post = evaluatePost(c, state)
  expect(post).toMatchObject({ stage: null, fatal: { id: 'post.noEps', certainty: 'hint' } })
  expect(post.led).toBeUndefined()
})

it.each(['coolerFilmOn', 'coolerNoPaste', 'coolerSprings', 'coolerFanAbsent'])(
  'allows the teaching BIOS and gives safe real-hardware advice for %s', id => {
    const rule = c.postRules.find(r => r.id === 'post.' + id)!
    const result = evaluatePost(c, demoState(c, rule.demo))
    expect(result.outcome).toBe('ok')
    expect(result.warnings).toContain(rule)
    expect(rule.explanation).toContain('真机不要这样通电，先关机断电')
  })

it.each([
  ['A1', 'A2', 'sameChannel'], ['B1', 'B2', 'sameChannel'], ['A1', 'B2', 'otherPair'],
  ['A1', null, 'singleDimm'], ['B2', null, 'singleDimm'], ['A2', null, null],
])('identifies the channel arrangement at %s and %s', (a, b, rule) => {
  const state = start()
  state.placements.ram1 = { slot: 'mb.dimm.' + a, rotation: 0 }
  if (b) state.placements.ram2 = { slot: 'mb.dimm.' + b, rotation: 0 }
  else delete state.placements.ram2
  expect(evaluatePost(c, state).warnings.filter(r => /otherPair|sameChannel|singleDimm/.test(r.id)).map(r => r.id))
    .toEqual(rule ? ['post.' + rule] : [])
})

it.each(['pledWrongPins', 'rearFanReversed', 'gpuScrews', 'psuFrame', 'rearFanLoose', 'coolerClips'])(
  'reproduces %s with a repair and without blocking BIOS', id => {
    const rule = c.postRules.find(r => r.id === 'post.' + id)!
    expect(rule).toBeDefined()
    expect(evaluatePost(c, demoState(c, rule.demo))).toMatchObject({ screen: 'bios', warnings: expect.arrayContaining([rule]) })
  })
