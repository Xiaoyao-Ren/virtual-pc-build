import { expect, it } from 'vitest'
import { resolveStartState } from '../app/start'
import { readUrlParams } from '../app/url'
import { applyAction } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { activeMistakes } from '../engine/mistakes'
import { targetPoses } from '../engine/poses'
import { bootPost, matchesPostCondition } from './__fixtures__/am5-post'
import { evaluatePost } from '../engine/post'
import { completeState, demoState, stateForStep } from '../engine/presets'
import { deserializeState, serializeState } from '../engine/serialize'
import type { Action, BuildState, Rotation } from '../engine/types'
import { trackPose } from '../interaction/pose-math'
import { stepGuidance } from '../scene/step-guidance'
import { am5Content as c } from './am5'

const names = ['HookScrews', 'Hooks', 'Spacers', 'Brackets', 'BracketScrews', 'Paste', 'Film', 'Tower', 'Springs', 'Fan', 'Clips', 'Plug']
const step = (name: string) => c.steps.find(s => s.id === 's.cooler' + name)!
const at = (name: string) => stateForStep(c, 's.cooler' + name)
const act = (action: string): Action => ({ type: 'do', action })
const doTurns = (id: string, ...levels: number[]) => levels.map(level => act(id + '.to' + level))
const remove = (part: string): Action => ({ type: 'remove', part })
const place = (part: string, slot: string, rotation: Rotation = 0): Action => ({ type: 'place', part, slot, rotation })
const tower = 'mb.cooler.tower', desk = tower + 'Desk', fan = 'cooler.fan'
const onTower = (rotation: Rotation = 0) => place('coolerFan', fan, rotation)
const header = (id: string) => place('coolerFanPlug', 'mb.fan.' + id)
const headers = ['CPU_FAN', 'CPU_OPT', 'AIO_PUMP']
const flags = (s: BuildState) => activeMistakes(c, s).map(m => m.id)
function replay(s: BuildState, ...actions: Action[]) {
  for (const a of actions) {
    const result = applyAction(c, s, a)
    if (!result.ok) throw new Error(JSON.stringify(a) + ' ' + result.reason)
    s = result.state
  }
  return s
}
function checkBlocked(s: BuildState, a: Action, reason: string) {
  expect(applyAction(c, s, a)).toMatchObject({ ok: false, reason: expect.stringContaining(reason), state: s })
}

it('installs the cooler from a locked CPU and supports every guide link', () => {
  let state = stateForStep(c, 's.ram') // Only the CPU and socket cover are finished.
  for (const [i, name] of names.entries()) {
    const current = step(name)
    expect(current?.after).toEqual([i ? step(names[i - 1]).id : 's.storeCover'])
    const link = resolveStartState(c, readUrlParams('?step=' + current.id))
    expect(link.notice).toBeUndefined()
    expect(c.steps.slice(0, c.steps.indexOf(current)).every(s => evalCond(s.done, link.state))).toBe(true)
    expect(evalCond(current.done, state)).toBe(false)
    state = replay(state, ...current.solution)
    expect(evalCond(current.done, state)).toBe(true)
  }
  expect(flags(state)).toEqual([])
  expect(c.postRules.filter(r => r.id.startsWith('post.cooler') && evalCond(r.when, state))).toEqual([])
  const post = bootPost(completeState(c))
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('allows reseating over used paste and restores fresh paste after wiping and redrawing', () => {
  const lifted = replay(at('Springs'), place('cooler', desk))
  const layers = (s: BuildState) => ['stroke1', 'stroke2', 'used'].map(p => targetPoses(c, s)['cpu:PIVOT_cpu.paste.' + p].visible)
  expect(layers(lifted)).toEqual([false, false, true])
  const old = replay(lifted, place('cooler', tower))
  expect(flags(old)).toContain('cooler.oldPaste')
  expect(layers(old)).toEqual([false, false, false])
  const clean = replay(old, place('cooler', desk), act('cooler.paste.wipe'))
  expect(clean.flags['mb.cpu.paste.none']).toBe(true)
  const fresh = replay(clean, ...step('Paste').solution)
  expect(layers(fresh)).toEqual([true, true, false])
  const restored = replay(fresh, place('cooler', tower))
  expect(flags(restored)).not.toContain('cooler.oldPaste')
  expect(layers(restored)).toEqual([false, false, false])
})

it('uses world airflow for both tower and fan orientations', () => {
  for (const t of [0, 180] as const) for (const f of [0, 180] as const) {
    const state = replay(at('Tower'), place('cooler', tower, t), onTower(f))
    expect(flags(state).includes('cooler.fanReversed')).toBe(t !== f)
    expect(flags(state).includes('cooler.towerReversed')).toBe(t === 180)
  }
  for (const r of [90, 270] as const) {
    expect(applyAction(c, at('Tower'), place('cooler', tower, r)).ok).toBe(false)
    expect(applyAction(c, at('Fan'), onTower(r)).ok).toBe(false)
  }
})

it('requires fan removal for both turn directions on the local E spring at every tower and fan orientation', () => {
  for (const t of [0, 180] as const) for (const f of [0, 180] as const) {
    const bare = replay(at('Tower'), place('cooler', tower, t), act('cooler.springE.to1'))
    const covered = replay(bare, onTower(f))
    for (const k of [0, 2]) {
      checkBlocked(covered, act('cooler.springE.to' + k), '先拆下风扇')
      expect(applyAction(c, replay(covered, remove('coolerFan')), act('cooler.springE.to' + k)).ok).toBe(true)
    }
    const stages = c.gestures.filter(g => g.handle === 'HANDLE_cooler.springE' && evalCond(g.when, covered))
    expect(stages).toHaveLength(1)
    expect(stages[0].action).toBeUndefined()
    expect(stages[0]).toMatchObject({ wrongHint: '先拆下风扇。', sources: [{ id: 'thermalright.ba120se' }], live: [] })
    replay(covered, act('cooler.springW.to1'), act('cooler.springW.to0'))
  }
})

it('preserves socket interlocks and earlier CPU POST demo results', () => {
  const state = completeState(c)
  for (const op of c.actions.filter(a => a.id.startsWith('lever.') || a.id.startsWith('plate.'))) {
    checkBlocked(state, act(op.id), '先拆下散热器')
  }
  checkBlocked(state, remove('cpu'), '先拆下散热器')
  for (const id of ['post.noCpu', 'post.cpuNotLocked', 'post.noRam', 'post.noCooler']) {
    const rule = c.postRules.find(r => r.id === id)!
    const post = evaluatePost(c, demoState(c, rule.demo))
    expect([post.fatal, ...post.checks ?? []]).toContain(rule)
  }
})

it('replays every cooler mistake and POST rule from serializable demo data', () => {
  const mistakes = c.mistakes.filter(r => r.id.startsWith('cooler.'))
  expect(mistakes.map(r => r.id).sort()).toEqual(['fanHeader', 'fanReversed', 'filmOn', 'noPaste', 'oldPaste', 'oneClip', 'thinPaste', 'towerReversed', 'uneven'].map(k => 'cooler.' + k))
  for (const rule of [...mistakes, ...c.postRules.filter(r => /post\.(noCooler|cooler)/.test(r.id))]) {
    const state = demoState(c, rule.demo)
    expect(evalCond(rule.when, state), rule.id).toBe(true)
    expect(deserializeState(c, serializeState(state))).toEqual(state)
    expect(rule.sources.length).toBeGreaterThan(0)
  }
})

it('exhausts all spring, fan, clip and plug transitions through depth eight', () => {
  const actions = [...c.actions.filter(a => /^cooler\.(spring|fan\.clip)/.test(a.id)).map(a => act(a.id)),
    onTower(), onTower(180), remove('coolerFan'), ...headers.map(header), remove('coolerFanPlug')]
  const queue = [{ state: at('Springs'), depth: 0 }]
  const key = (s: BuildState) => JSON.stringify([s.placements.coolerFan, s.placements.coolerFanPlug, Object.keys(s.flags).filter(k => k.startsWith('cooler.') && s.flags[k])])
  const visited = new Set([key(queue[0].state)])
  const counts = Array<number>(9).fill(0)
  let transitions = 0
  for (const { state, depth } of queue) {
    counts[depth]++
    for (const group of c.oneHot) expect(group.filter(f => state.flags[f])).toHaveLength(1)
    const level = (side: string) => [0, 1, 2, 3, 4].find(k => state.flags['cooler.spring' + side + '.turn' + k])!
    const diff = level('W') - level('E')
    const poses = targetPoses(c, state)
    const deg = poses['cooler:PIVOT_cooler.tilt'].rot![0]
    expect(deg.axis).toBe('z')
    expect(deg.deg).toBeCloseTo(diff * Math.atan(0.7 / 76) * 180 / Math.PI, 8)
    expect(flags(state).includes('cooler.uneven')).toBe(Math.abs(diff) > 2)
    if (state.placements.coolerFanPlug) checkBlocked(state, remove('coolerFan'), '先拔下风扇线')
    if (state.placements.coolerFan) {
      const why = state.placements.coolerFanPlug ? '先拔下风扇线' : '先拆下风扇'
      checkBlocked(state, remove('cooler'), why)
      checkBlocked(state, place('cooler', desk), why)
    } else if (level('E') || level('W')) checkBlocked(state, remove('cooler'), '弹簧螺丝')
    for (const stage of c.gestures.filter(g => g.action?.startsWith('cooler.spring') && evalCond(g.when, state))) {
      const next = targetPoses(c, replay(state, act(stage.action!)))
      expect(stage.live.map(t => t.node)).toEqual(['PIVOT_' + stage.action!.split('.to')[0], 'PIVOT_cooler.tilt'])
      for (const track of stage.live) {
        expect(track.from).toEqual(poses['cooler:' + track.node])
        expect(track.to).toEqual(next['cooler:' + track.node])
      }
    }
    if (depth === 8) continue
    for (const a of actions) {
      const result = applyAction(c, state, a)
      if (!result.ok) continue
      transitions++
      const id = key(result.state)
      if (!visited.has(id)) { visited.add(id); queue.push({ state: result.state, depth: depth + 1 }) }
    }
  }
  expect(counts).toEqual([1, 4, 17, 44, 77, 108, 135, 142, 121])
  expect(visited.size).toBe(649)
  expect(transitions).toBe(3946)
})

it('returns both brackets, all four spacers and both original hooks after undoing their fasteners', () => {
  let state = stateForStep(c, 's.glassOn')
  for (const side of ['E', 'W']) {
    checkBlocked(state, remove('coolerBracket' + side), '先拆下散热器')
  }
  state = replay(state, remove('coolerFanPlug'))
  checkBlocked(state, remove('coolerFan'), '钢丝扣')
  state = replay(state, act('cooler.fan.clipE.open'))
  checkBlocked(state, remove('coolerFan'), '钢丝扣')
  state = replay(state, act('cooler.fan.clipW.open'), remove('coolerFan'))
  for (const side of ['E', 'W']) state = replay(state, ...doTurns('cooler.spring' + side, 3, 2, 1, 0))
  state = replay(state, place('cooler', desk))
  checkBlocked(state, act('cooler.springE.to1'), '把塔体放在 CPU 上')
  checkBlocked(state, remove('coolerSpacers'), '支架')
  for (const side of ['E', 'W']) {
    checkBlocked(state, remove('coolerBracket' + side), '拧松')
    for (const end of ['N', 'S']) state = replay(state, ...doTurns('cooler.bracket' + side + '.screw' + end, 1, 0))
    state = replay(state, remove('coolerBracket' + side))
  }
  state = replay(state, remove('coolerSpacers'))
  for (const end of ['N', 'S']) {
    const hook = 'mb.cooler.hook' + end
    state = replay(state, act(hook + '.return'))
    for (const side of ['E', 'W']) state = replay(state, ...doTurns(hook + '.screw' + side, 1, 2))
    checkBlocked(state, act(hook + '.lift'), '螺丝')
  }
  for (const group of c.oneHot) expect(group.filter(k => state.flags[k])).toHaveLength(1)
  expect(deserializeState(c, serializeState(state))).toEqual(state)
  state = replay(state, ...['HookScrews', 'Hooks', 'Spacers', 'Brackets', 'BracketScrews'].flatMap(n => step(n).solution),
    act('cooler.paste.wipe'), ...['Paste', 'Tower', 'Springs', 'Fan', 'Clips', 'Plug'].flatMap(n => step(n).solution))
  expect(state).toEqual(stateForStep(c, 's.glassOn'))
})

it('rejects blocked mount actions atomically and allows direct installation with the liner still attached', () => {
  const bare = at('HookScrews')
  checkBlocked(bare, place('coolerSpacers', 'mb.cooler.spacers'), '挂钩座')
  checkBlocked(bare, place('coolerBracketE', 'mb.cooler.bracketE'), '胶柱')
  checkBlocked(at('Spacers'), place('cooler', tower), '支架')
  checkBlocked(at('Brackets'), place('coolerBracketW', 'mb.cooler.bracketE', 180), '弯耳')
  checkBlocked(at('Brackets'), place('coolerBracketW', 'mb.cooler.bracketW', 180), '弯耳')
  let covered = stateForStep(c, 's.storeCover')
  covered = replay(covered, ...['HookScrews', 'Hooks', 'Spacers', 'Brackets', 'BracketScrews'].flatMap(n => step(n).solution))
  checkBlocked(covered, place('cooler', tower), '保护盖')
  expect(applyAction(c, covered, act('cooler.paste.stroke1')).ok).toBe(false)
  const barsLoose = at('BracketScrews')
  checkBlocked(barsLoose, place('cooler', tower), '螺丝')
  const unlocked = replay(at('Paste'), act('lever.press'))
  checkBlocked(unlocked, place('cooler', tower), '先装好 CPU 并扣紧压杆')
  const filmOn = replay(at('Film'), place('cooler', tower))
  expect(flags(filmOn)).toContain('cooler.filmOn')
  expect(applyAction(c, filmOn, act('cooler.film.peel')).ok).toBe(false)
  checkBlocked(filmOn, place('cooler', tower, 90), '对准')
  const moved = replay(filmOn, place('cooler', desk), act('cooler.film.peel'))
  expect(moved.flags['cooler.film.on']).toBe(false)
  expect(moved.flags['mb.cpu.paste.used']).toBe(true)
  expect(applyAction(c, moved, onTower()).ok).toBe(false)
  for (const id of headers) {
    const plugged = replay(at('Plug'), header(id))
    expect(matchesPostCondition('post.cpuFanEmpty', plugged)).toBe(id !== 'CPU_FAN')
    expect(matchesPostCondition('post.cpuFanEmpty', replay(plugged, remove('coolerFanPlug')))).toBe(true)
  }
})

it('opens an older CPU/RAM/M.2 link with the original hooks installed and the cooler in its tray', () => {
  const state = at('HookScrews')
  const older = { ...state, flags: Object.fromEntries(Object.entries(state.flags)
    .filter(([key]) => !/^(mb\.cooler\.|cooler\.|mb\.cpu\.paste\.)/.test(key))) }
  expect(deserializeState(c, serializeState(older))).toEqual(state)
})

it.each([false, true])('lifting the tower preserves the amount actually applied (first stroke drawn: %s)', drawn => {
  let state = at('Paste')
  if (drawn) state = replay(state, act('cooler.paste.stroke1'))
  state = replay(state, place('cooler', desk), act('cooler.film.peel'), place('cooler', tower), place('cooler', desk))
  expect(state.flags['mb.cpu.paste.none']).toBe(!drawn)
  expect(targetPoses(c, state)['cpu:PIVOT_cpu.paste.used'].visible).toBe(drawn)
  const reseated = replay(state, place('cooler', tower))
  expect(flags(reseated).includes('cooler.oldPaste')).toBe(drawn)
  expect(flags(reseated).includes('cooler.noPaste')).toBe(!drawn)
  expect(matchesPostCondition('post.coolerOldPaste', reseated)).toBe(drawn)
})

it('keeps bracket screws and guidance at their physical holes with either D bracket in either slot', () => {
  const bars = c.parts.filter(part => part.kind === 'coolerBracket')
  expect(bars.map(part => part.name)).toEqual(['金属支架 D', '金属支架 D'])
  let state = replay(at('Brackets'), place('coolerBracketW', 'mb.cooler.bracketE'))
  expect(stepGuidance(c, state, step('Brackets')).highlight).toEqual(['SLOT_mb.cooler.bracketW'])
  state = replay(state, place('coolerBracketE', 'mb.cooler.bracketW'))
  expect(evalCond(step('Brackets').done, state)).toBe(true)
  expect(deserializeState(c, serializeState(state))).toEqual(state)
  const screws = step('BracketScrews')
  for (const side of ['E', 'W']) for (const end of ['N', 'S']) {
    const part = side === 'E' ? 'coolerBracketW' : 'coolerBracketE'
    const other = side === 'E' ? 'coolerBracketE' : 'coolerBracketW'
    const local = side === 'E' ? end : end === 'N' ? 'S' : 'N'
    const node = 'PIVOT_bracket.screw' + local
    for (const level of [1, 2]) {
      const action = 'cooler.bracket' + side + '.screw' + end + '.to' + level
      const arrows = stepGuidance(c, state, screws).arrows.filter(a => a.stage.action === action)
      expect(arrows).toHaveLength(1)
      const stage = arrows[0].stage
      expect(stage).toMatchObject({ part, handle: 'HANDLE_bracket.screw' + local, live: [{ node }] })
      const before = targetPoses(c, state)
      expect(stage.live[0].from).toEqual(before[part + ':' + node])
      state = replay(state, act(action))
      const after = targetPoses(c, state)
      const group = 'cooler.bracket' + side + '.screw' + end
      expect([0, 1, 2].map(k => state.flags[group + '.turn' + k])).toEqual([0, 1, 2].map(k => k === level))
      expect(after[part + ':' + node]).toEqual(stage.live[0].to)
      expect(after[other + ':' + node]).toEqual(before[other + ':' + node])
      checkBlocked(state, remove(part), '拧松')
    }
  }
  expect(evalCond(screws.done, state)).toBe(true)
  state = replay(state, ...names.slice(5).flatMap(n => step(n).solution))
  const post = bootPost(state, 's.casePanelScrews')
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
})

it('moves visible used paste during the wipe and hides it once the return stroke finishes', () => {
  const state = replay(at('Springs'), place('cooler', desk))
  const wipe = c.gestures.find(g => g.action === 'cooler.paste.wipe')!
  const [track] = wipe.live
  expect(track?.node).toBe('PIVOT_cpu.paste.used')
  const key = 'cpu:' + track.node
  expect(track.from).toEqual(targetPoses(c, state)[key])
  expect(trackPose(track, .5)).toMatchObject({ visible: true, pos: [expect.any(Number), 0, 0] })
  expect(trackPose(track, .5).pos![0]).toBeGreaterThan(0)
  expect(track.to.visible).toBe(false)
  expect(targetPoses(c, replay(state, act(wipe.action!)))[key].visible).toBe(false)
})

it('describes incomplete contact for an evenly tightened but still loose tower', () => {
  const state = replay(at('Springs'), ...['E', 'W'].flatMap(side => doTurns('cooler.spring' + side, 1, 2)))
  expect(flags(state)).not.toContain('cooler.uneven')
  expect(matchesPostCondition('post.coolerSprings', state)).toBe(true)
  expect(c.postRules.find(w => w.id === 'post.coolerSprings')?.explanation).toMatch(/未压到底.*贴合可能不足/)
})

it('opens the compilation on the same timeline as the cooler technique notes', () => {
  const ref = step('BracketScrews').sources.find(s => s.id === 'community.hardwareTea.cooler')!
  const source = c.sources.find(s => s.id === ref.id)!
  const url = new URL(source.url)
  expect(url.pathname).toBe('/video/BV1BG4y137mG/')
  const [, minutes, seconds] = ref.note!.match(/合集 (\d+):(\d+)/)!
  expect(Number(url.searchParams.get('t'))).toBe(Number(minutes) * 60 + Number(seconds))
})

it('parks the inverted tower when released on clear desk space', () => {
  expect(c.slots.find(s => s.id === 'mb.cooler.towerDesk')?.dropZone).toBe('desk')
})
