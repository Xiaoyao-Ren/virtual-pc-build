import { expect, it } from 'vitest'
import { am5Content as c } from './am5'
import { resolveStartState } from '../app/start'
import { readUrlParams } from '../app/url'
import { applyAction, createInitialState } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { releaseActions } from '../engine/holds'
import { activeMistakes } from '../engine/mistakes'
import { targetPoses } from '../engine/poses'
import { bootPost, matchesPostCondition } from './__fixtures__/am5-post'
import { evaluatePost } from '../engine/post'
import { completeState, demoState, stateForStep } from '../engine/presets'
import { deserializeState, serializeState } from '../engine/serialize'
import type { Action, BuildState } from '../engine/types'
import { stepGuidance } from '../scene/step-guidance'

const slot = 'mb.m2_1'
const place = (part: 'm2ssd' | 'm2pad'): Action => ({
  type: 'place', part, slot: part === 'm2ssd' ? slot : slot + '.pad', rotation: 0,
})
const act = (action: string): Action => ({ type: 'do', action })
const moves = (state: BuildState, ...actions: Action[]) => actions.reduce((before, action) => {
  const result = applyAction(c, before, action)
  if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
  return result.state
}, state)
const at = (id: string) => stateForStep(c, 's.m2' + id)
const steps = ['Loosen', 'Heatsink', 'Pad', 'LatchOpen', 'Insert', 'Lock', 'Film', 'Return', 'Tighten']
const ssdFlag = (name: string) => slot + '.ssd.' + name
const enabled = (state: BuildState) => c.gestures.filter(s => evalCond(s.when, state))

it('installs M.2 independently and enters each step from a shareable URL', () => {
  let state = createInitialState(c)
  for (const [i, name] of steps.entries()) {
    const id = 's.m2' + name
    const step = c.steps.find(s => s.id === id)!
    expect(step?.after).toEqual(i ? ['s.m2' + steps[i - 1]] : [])
    const start = resolveStartState(c, readUrlParams('?step=' + id))
    expect(start.notice).toBeUndefined()
    expect(c.steps.slice(0, c.steps.indexOf(step)).every(s => evalCond(s.done, start.state))).toBe(true)
    expect(evalCond(step.done, state)).toBe(false)
    state = moves(state, ...step.solution)
    expect(evalCond(step.done, state)).toBe(true)
  }
  expect(activeMistakes(c, state)).toEqual([])
  expect(c.postRules.filter(r => r.id.startsWith('post.m2') && evalCond(r.when, state))).toEqual([])
  expect(state.placements).toMatchObject({ m2ssd: { slot }, m2pad: { slot: slot + '.pad' } })
})

it.each(['A', 'B'])('screw %s follows adjacent levels in both directions with exact live endpoints', id => {
  let state = createInitialState(c)
  const key = 'motherboard:PIVOT_' + slot + '.screw' + id
  let previous = 3
  for (const k of [2, 1, 0, 1, 2, 3]) {
    const direction = k < previous ? -1 : 1
    const action = 'm2.screw' + id + '.to' + k
    const stage = enabled(state).find(s => s.action === action)!
    expect(stage).toMatchObject({ turn: direction, distance: 1, axis: [0, 1, 0] })
    const step = c.steps.find(s => s.id === (direction === -1 ? 's.m2Loosen' : 's.m2Tighten'))
    const arrows = stepGuidance(c, state, step).arrows.filter(a => a.stage.handle === stage.handle)
    expect(arrows.map(a => a.stage.id)).toEqual([stage.id])
    expect(stage.live[0].from).toEqual(targetPoses(c, state)[key])
    state = moves(state, act(action))
    const pose = targetPoses(c, state)[key]
    expect(pose.rot).toEqual([{ axis: 'y', deg: (3 - k) * 360 }])
    expect(pose.pos![1]).toBeCloseTo((3 - k) * 0.0004, 10)
    expect(stage.live[0].to).toEqual(pose)
    previous = k
  }
})

it('blocks interference, springs back on release and allows removal after unlocking', () => {
  const mouth = moves(at('Insert'), place('m2ssd'))
  const returnHints = (state: BuildState) => enabled(state)
    .filter(s => !s.action && s.handle === 'HANDLE_mb.m2_1.heatsink').map(s => s.wrongHint)
  expect(returnHints(mouth)).toEqual([expect.stringMatching(/槽口.*推到底/)])
  expect(applyAction(c, mouth, act('m2.heatsink.return')).ok).toBe(false)
  const closedAtMouth = moves(mouth, act('m2.latch.close'))
  expect(enabled(closedAtMouth).some(s => s.id === 'm2.ssd.press.blocked')).toBe(false)
  expect(applyAction(c, closedAtMouth, act('m2.ssd.press')).ok).toBe(false)
  const angled = at('Lock')
  const blocked = moves(angled, act('m2.latch.close'))
  expect(enabled(blocked).some(s => !s.action && s.wrongHint.includes('卡扣挡住了固态尾部'))).toBe(true)
  expect(applyAction(c, blocked, act('m2.ssd.press')).ok).toBe(false)
  expect(returnHints(angled)).toEqual([expect.stringContaining('固态还翘着')])
  expect(applyAction(c, angled, act('m2.heatsink.return')).ok).toBe(false)
  const held = moves(angled, act('m2.ssd.press'))
  expect(returnHints(held)).toEqual([expect.stringMatching(/保持.*锁住/)])
  expect(releaseActions(c, held)).toEqual(['m2.ssd.spring'])
  const sprung = moves(held, ...releaseActions(c, held).map(act))
  expect(sprung).toEqual(angled)
  expect(targetPoses(c, sprung)['m2ssd:PIVOT_ssd.tilt'].rot).toEqual([{ axis: 'x', deg: 20 }])
  const locked = moves(held, act('m2.ssd.lock'))
  expect(returnHints(locked)).toEqual([])
  expect(applyAction(c, locked, { type: 'remove', part: 'm2ssd' }).ok).toBe(false)
  const unlocked = moves(locked, act('m2.latch.release'))
  expect(unlocked).toEqual(angled)
  const empty = moves(unlocked, { type: 'remove', part: 'm2ssd' }, { type: 'remove', part: 'm2pad' })
  expect(empty.placements.m2ssd).toBeUndefined()
  expect(empty.flags[ssdFlag('inserted')]).toBe(false)
})

it('reproduces one reminder and six warning-only POST demos, including a complete build without the optional pad', () => {
  const mistakes = c.mistakes.filter(rule => rule.id.startsWith('m2.'))
  const rules = c.postRules.filter(rule => rule.id.startsWith('post.m2'))
  expect(mistakes.map(rule => rule.id).sort()).toEqual(['m2.filmOn'])
  expect(rules.map(rule => rule.id).sort()).toEqual(
    ['post.m2Absent', 'post.m2FilmOn', 'post.m2HeatsinkOff', 'post.m2Mouth', 'post.m2NotLocked', 'post.m2ScrewsLoose'])
  for (const rule of rules) {
    expect(rule).toMatchObject({ certainty: rule.id === 'post.m2Mouth' ? 'confirmed' : 'hint', outcome: 'ok', severity: 'warning' })
    const demo = demoState(c, rule.demo)
    expect(evaluatePost(c, demo)).toMatchObject({ outcome: 'ok', warnings: expect.arrayContaining([rule]) })
    expect(deserializeState(c, serializeState(demo))).toEqual(demo)
  }
  let state = moves(at('Pad'), act('m2.latch.open'))
  for (const name of steps.slice(4)) state = moves(state, ...c.steps.find(s => s.id === 's.m2' + name)!.solution)
  for (const step of c.steps.filter(step => step.id.startsWith('s.cooler'))) state = moves(state, ...step.solution)
  const post = bootPost(state, 's.casePanelScrews')
  expect(post.outcome).toBe('ok')
  expect(post.warnings).toEqual([])
  expect(activeMistakes(c, state).map(m => m.id)).toEqual([])
  expect(completeState(c).placements.m2pad).toBeDefined()
})

it('offers one storage repair for each installation phase', () => {
  const empty = at('Insert')
  const mouth = moves(empty, place('m2ssd'))
  const inserted = moves(mouth, act('m2.ssd.insert'))
  const held = moves(inserted, act('m2.ssd.press'))
  const locked = moves(held, act('m2.ssd.lock'))
  const diagnosis = (state: BuildState) => c.postRules.filter(r => r.id.startsWith('post.m2') && matchesPostCondition(r.id, state)).map(r => r.id)
  expect([empty, mouth, inserted, held, locked].map(diagnosis)).toEqual([['post.m2Absent'], ['post.m2Mouth'], ['post.m2NotLocked'], ['post.m2NotLocked'], ['post.m2HeatsinkOff']])
})

it.each([
  ['post.m2FilmOn', /持续.*温度.*可能.*降速/],
  ['post.m2ScrewsLoose', /可能.*贴合.*散热/],
  ['post.m2HeatsinkOff', /高负载.*温度可能更高/],
] as const)('explains the possible thermal consequence of %s and cites the cooling guide', (id, consequence) => {
  const rule = c.postRules.find(r => r.id === id)!
  expect(rule.explanation).toMatch(consequence)
  expect(rule.sources.map(s => s.id)).toEqual(expect.arrayContaining(['asus.m2', 'kingston.ssdCooling']))
})

it('rejects conflicting SSD phases in a saved link and accepts the unadvanced mouth pose', () => {
  const seated = at('Lock')
  const conflicting = { ...seated, flags: { ...seated.flags, [ssdFlag('latched')]: true } }
  expect(deserializeState(c, serializeState(conflicting))).toBeNull()
  const mouth = moves(at('Insert'), place('m2ssd'))
  expect(deserializeState(c, serializeState(mouth))).toEqual(mouth)
})

it('checks all reachable M.2 states and transitions through depth eight from heatsink removal', () => {
  const manipulation: Action[] = [place('m2ssd'), place('m2pad'), { type: 'remove', part: 'm2ssd' },
    { type: 'remove', part: 'm2pad' }, ...['open', 'close', 'release'].map(s => act('m2.latch.' + s))]
  const actions = [...manipulation.slice(0, 4), ...c.actions.filter(a => a.id.startsWith('m2.')).map(a => act(a.id))]
  const queue = [{ state: at('Pad'), depth: 0 }]
  const visited = new Set([serializeState(queue[0].state)])
  const counts = Array<number>(9).fill(0)
  for (const { state, depth } of queue) {
    counts[depth]++
    const phases = ['inserted', 'pressed', 'latched'].filter(k => state.flags[ssdFlag(k)])
    expect(phases.length).toBeLessThanOrEqual(1)
    const held = phases.includes('pressed')
    expect(releaseActions(c, state).includes('m2.ssd.spring')).toBe(held)
    expect(deserializeState(c, serializeState(state))).toEqual(held ? null : state)
    for (const group of c.oneHot) expect(group.filter(flag => state.flags[flag])).toHaveLength(1)
    if (state.flags[slot + '.heatsink.onBoard']) {
      for (const a of manipulation) expect(applyAction(c, state, a).ok).toBe(false)
    }
    for (const stage of enabled(state).filter(s => s.action?.startsWith('m2.'))) {
      const next = moves(state, act(stage.action!))
      const before = targetPoses(c, state), after = targetPoses(c, next)
      for (const track of stage.live) {
        const key = (track.part ?? stage.part) + ':' + track.node
        expect(track.from, stage.id).toEqual(before[key])
        expect(track.to, stage.id).toEqual(after[key])
      }
    }
    if (depth === 8) continue
    for (const a of actions) {
      const r = applyAction(c, state, a)
      if (!r.ok) continue
      const key = serializeState(r.state)
      if (visited.has(key)) continue
      visited.add(key)
      queue.push({ state: r.state, depth: depth + 1 })
    }
  }
  expect(counts).toEqual([1, 5, 12, 19, 25, 30, 30, 25, 20])
  expect(visited.size).toBe(167)
})
