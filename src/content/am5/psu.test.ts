import { expect, it } from 'vitest'
import { applyAction, createInitialState } from '../../engine/apply'
import { activeMistakes } from '../../engine/mistakes'
import { targetPoses } from '../../engine/poses'
import { demoState } from '../../engine/presets'
import { deserializeState, serializeState } from '../../engine/serialize'
import type { Action, Rotation } from '../../engine/types'
import { eligibleStages } from '../../interaction/gesture'
import { doAction as act, put, turns } from './cooler'
import { am5Content as c } from './index'

const thumbs = ['psuBracket.thumbT', 'psuBracket.thumbB']
const screws = [1, 2, 3, 4].map(i => 'psuScrew.' + i)
const loosenThumbs = thumbs.flatMap(id => turns(id, 1, 0))
const tightenThumbs = thumbs.flatMap(id => turns(id, 1, 2))
const removeFrame = [...loosenThumbs, act('psu.bracket.pull')]
const parkFrame = put('psuBracket', 'bench.bracketDesk')
const fitFrame = put('psuBracket', 'psu.bracket')
const dropScrews = put('psuScrews', 'psu.screws')
const takeScrews: Action = { type: 'remove', part: 'psuScrews' }
const tighten = screws.flatMap(id => turns(id, 1, 2))
const loosen = screws.flatMap(id => turns(id, 1, 0))
const fitScrews = [...removeFrame, fitFrame, dropScrews]
const ready = [...fitScrews, ...tighten]
const stage = (rotation: Rotation = 0) => put('psu', 'case.psu', rotation)
const staged = [...ready, stage()]
const insert = act('case.psu.push'), withdraw = act('case.psu.pull')
const inserted = [...staged, insert]
const psuDesk = put('psu', 'bench.psuDesk')
const looseThumbHint = '先拧松转接框的两枚手拧螺丝'
const fixFrameHint = '先用四颗螺丝把转接框固定在电源上'
const withdrawHint = '先把电源从机尾抽出来'
const looseScrewsHint = '先把四颗电源螺丝拧下来'

function run(...actions: Action[]) {
  let build = createInitialState(c)
  for (const action of actions) {
    const result = applyAction(c, build, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    build = result.state
  }
  return build
}

it('starts with the PSU on the bench, the bare frame locked and every screw at one turn position', () => {
  const build = run()
  expect(build.placements).toMatchObject({
    psu: { slot: 'bench.psuDesk', rotation: 0 }, psuBracket: { slot: 'case.psuBracket', rotation: 0 },
  })
  expect(build.placements.psuScrews).toBeUndefined()
  expect(c.parts.find(p => p.id === 'psu')).toMatchObject({ name: 'RM850x 电源', anchored: true, rotations: [0, 180],
    grips: ['HANDLE_psu.gripN', 'HANDLE_psu.gripS'] })
  expect(c.parts.find(p => p.id === 'psuBracket')).toMatchObject({ name: '电源转接框', anchored: true })
  expect(c.parts.find(p => p.id === 'psuScrews')).toMatchObject({ name: '电源随附螺丝 ×4（#6-32）', autoAlign: true })
  for (const [flags, initial] of [
    [['case.psu.staged', 'case.psu.inserted'], 0], [['psu.bracket.seated', 'psu.bracket.pulled'], 0],
    ...[...thumbs, ...screws].map(id => [[0, 1, 2].map(k => id + '.turn' + k), thumbs.includes(id) ? 2 : 0] as const),
  ] as const) {
    expect(c.oneHot).toContainEqual(flags)
    expect(flags.filter(flag => build.flags[flag])).toEqual([flags[initial]])
  }
})

it('pulls the bare frame out 10 mm, fits it on the desk PSU and carries the fastened assembly in from the rear', () => {
  const pulled = run(...removeFrame)
  const [seat] = eligibleStages(c, pulled, 'HANDLE_psuBracket.frame')
  expect(seat).toMatchObject({ action: 'psu.bracket.seat', dragOff: true })
  expect(targetPoses(c, pulled)['case:SLOT_case.psuBracket'].pos).toEqual([-.01, 0, 0])
  const waiting = run(...staged)
  expect(waiting.flags['case.psu.staged']).toBe(true)
  expect(targetPoses(c, waiting)['case:PIVOT_case.psuCarrier'].pos).toEqual([-.18, 0, 0])
  const mounted = run(...inserted, ...tightenThumbs)
  expect(mounted.placements).toMatchObject({
    psu: { slot: 'case.psu' }, psuBracket: { slot: 'psu.bracket' }, psuScrews: { slot: 'psu.screws' },
  })
  expect(mounted.flags['case.psu.inserted']).toBe(true)
  expect([...screws, ...thumbs].every(id => mounted.flags[id + '.turn2'])).toBe(true)
  expect(deserializeState(c, serializeState(mounted))).toEqual(mounted)
  expect(run(...inserted, ...tightenThumbs, ...loosenThumbs, withdraw, psuDesk, ...loosen, takeScrews,
    parkFrame, put('psuBracket', 'case.psuBracket'), act('psu.bracket.seat'), ...tightenThumbs)).toEqual(run())
})

it.each<{ name: string; setup: Action[]; attempt: Action; reason: string }>([
  { name: 'occupied bare-frame mount takes priority', setup: [], attempt: stage(), reason: '先取下机尾的转接框' },
  { name: 'one captive screw still engaged', setup: loosenThumbs.slice(0, -1), attempt: act('psu.bracket.pull'), reason: looseThumbHint },
  { name: 'bare frame still seated', setup: loosenThumbs, attempt: fitFrame, reason: '先把转接框向机尾拉出' },
  { name: 'screw set without frame', setup: [], attempt: dropScrews, reason: '先把转接框装到电源上' },
  { name: 'frame on the desk', setup: [...removeFrame, parkFrame], attempt: stage(), reason: fixFrameHint },
  { name: 'frame fitted without screws', setup: [...removeFrame, fitFrame], attempt: stage(), reason: fixFrameHint },
  { name: 'fourth screw one turn short', setup: ready.slice(0, -1), attempt: stage(), reason: fixFrameHint },
  { name: 'frame held by one engaged screw', setup: [...fitScrews, ...turns(screws[3], 1)], attempt: parkFrame, reason: '先取下四颗电源螺丝' },
  { name: 'engaged screw set', setup: [...fitScrews, ...turns(screws[2], 1)], attempt: takeScrews, reason: looseScrewsHint },
  { name: 'inserted PSU still fastened', setup: [...inserted, ...turns(thumbs[1], 1)], attempt: psuDesk, reason: looseThumbHint },
  { name: 'pull with one captive screw engaged', setup: [...inserted, ...turns(thumbs[0], 1)], attempt: withdraw, reason: looseThumbHint },
  { name: 'inserted PSU must be withdrawn', setup: inserted, attempt: psuDesk, reason: withdrawHint },
  { name: 'cannot detach frame in case', setup: inserted, attempt: parkFrame, reason: withdrawHint },
  { name: 'occupied PSU bay excludes bare frame', setup: inserted, attempt: put('psuBracket', 'case.psuBracket'), reason: withdrawHint },
])('blocks $name with the next physical action', ({ setup, attempt, reason }) => {
  const state = run(...setup)
  expect(applyAction(c, state, attempt)).toEqual({ ok: false, state, reason })
})

it('checks the destination interlocks independently of the frame pickup', () => {
  // Isolate the destination checks, which are normally preceded by the source mount's lift checks.
  const state = run(...removeFrame, parkFrame)
  state.placements.psu = { slot: 'case.psu', rotation: 0 }
  expect(applyAction(c, state, put('psuBracket', 'case.psuBracket'))).toEqual({ ok: false, state, reason: withdrawHint })
  expect(applyAction(c, state, fitFrame)).toEqual({ ok: false, state, reason: '本演练在桌面上把转接框贴到电源上。' })
})

it('only turns captive screws on a seated bare frame or a fully inserted assembly', () => {
  for (const setup of [removeFrame, [...removeFrame, parkFrame], [...removeFrame, fitFrame], staged]) {
    const state = run(...setup)
    for (const id of thumbs) {
      expect(applyAction(c, state, act(id + '.to1')).ok).toBe(false)
      expect(eligibleStages(c, state, 'HANDLE_' + id)).toEqual([])
    }
  }
})

it('only lets engaged thumbscrews hold the PSU when the bracket is attached to it', () => {
  const state = run(...inserted, ...tightenThumbs)
  state.placements.psuBracket = { slot: 'bench.bracketDesk', rotation: 0 }
  expect(applyAction(c, state, psuDesk)).toEqual({ ok: false, state, reason: withdrawHint })
  expect(applyAction(c, state, withdraw).ok).toBe(true)
})

it.each([{ phase: 'staged', setup: staged }, { phase: 'inserted', setup: inserted }])(
  'locks all four PSU screw turns while $phase, including a partly loosened screw in an older save', ({ setup }) => {
    const hint = '本演练把电源抽到桌上后再拧电源螺丝。'
    const state = run(...setup)
    for (const id of screws) {
      expect(applyAction(c, state, act(id + '.to1'))).toEqual({ ok: false, state, reason: hint })
      const partial = { ...state, flags: { ...state.flags, [id + '.turn1']: true, [id + '.turn2']: false } }
      for (const level of [0, 2]) {
        expect(applyAction(c, partial, act(id + '.to' + level))).toEqual({ ok: false, state: partial, reason: hint })
      }
      for (const build of [state, partial]) {
        const stages = eligibleStages(c, build, 'HANDLE_' + id)
        expect(stages).toMatchObject([{ wrongHint: hint, certainty: 'hint', live: [] }])
        expect(stages[0].action).toBeUndefined()
      }
    }
  },
)

it('allows loosening and tightening the four screws after taking the PSU back to the desk', () => {
  const state = run(...inserted, withdraw, psuDesk, ...loosen, ...tighten)
  for (const id of screws) {
    const stop = eligibleStages(c, state, 'HANDLE_' + id).find(s => s.turn === 1)
    expect(stop).toMatchObject({ wrongHint: '已固定，停手。', live: [], sources: [{ id: 'fractal.north', note: expect.stringContaining('11') }, { id: 'fractal.northSpec', note: expect.stringContaining('6') }] })
    expect(stop?.action).toBeUndefined()
  }
})

it('keeps the bracket on the PSU until the loose screw set has been removed', () => {
  const build = run(...ready, ...loosen)
  expect(applyAction(c, build, parkFrame)).toEqual({ ok: false, state: build, reason: '先取下四颗电源螺丝' })
  const parked = run(...ready, ...loosen, takeScrews, parkFrame)
  expect(parked.placements.psuBracket.slot).toBe('bench.bracketDesk')
  expect(parked.placements.psuScrews).toBeUndefined()
})

it('allows loose screws left on a bare AC face in an older save to be removed', () => {
  const build = run(...fitScrews)
  build.placements.psuBracket = { slot: 'bench.bracketDesk', rotation: 0 }
  expect(applyAction(c, build, act('psuScrew.1.to1')).ok).toBe(false)
  expect(applyAction(c, build, takeScrews).ok).toBe(true)
})

it('detects fan-up only in the bay and replays the cited demonstration through insertion', () => {
  const rule = c.mistakes.find(m => m.id === 'psu.fanUp')!
  expect(rule).toMatchObject({ certainty: 'confirmed', hint: 'North 底部有滤网进风口。留出进风空间，让电源风扇朝下。' })
  expect(rule.sources.map(s => s.id)).toEqual(expect.arrayContaining(['corsair.orientation', 'fractal.north']))
  expect(activeMistakes(c, run(put('psu', 'bench.psuDesk', 180)))).not.toContain(rule)
  for (const rotation of [0, 180] as const) {
    const waiting = run(...ready, stage(rotation))
    expect(activeMistakes(c, waiting).includes(rule)).toBe(false)
  }
  const demo = demoState(c, rule.demo)
  expect(rule.demo.base).toBe('s.psuInsert')
  expect(activeMistakes(c, demo)).toEqual([rule])
  expect(demo.flags['case.psu.inserted']).toBe(true)
})
