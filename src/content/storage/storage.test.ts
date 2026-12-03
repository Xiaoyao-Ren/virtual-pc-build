import { expect, it } from 'vitest'
import { evalCond } from '../../engine/cond'
import { applyAction } from '../../engine/apply'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { evaluatePost } from '../../engine/post'
import { deserializeState, serializeState } from '../../engine/serialize'
import { currentGuideStep } from '../../app/store'
import { buildContent } from '../builds'
import { type BuildSelection } from '../catalog'
import { validateContent } from '../validate'
import type { BuildState, Content } from '../../engine/types'

const base = { platform: 'am5', gpu: 'pulse9060xt', psu: 'rm850x' } as const
const selections: BuildSelection[] = [
  { ...base, storage: 'evo870' },
  { ...base, storage: 'lm048' },
  { ...base, storage: 'nm790-dm008' },
]

function action(c: Content, s: BuildState, id: string) {
  const r = applyAction(c, s, { type: 'do', action: id })
  if (!r.ok) throw new Error(id + ' ' + r.reason)
  return r.state
}

it.each(selections)(
  'detects only installed and connected storage and restores the complete $storage machine',
  (selection) => {
    const c = buildContent(selection)
    expect(validateContent(c)).toEqual([])
    expect(c.steps.some((s) => s.id === 's.m2Insert')).toBe(selection.storage!.startsWith('nm790-'))
    const ready = completeState(c),
      key = 'storage-test-' + selection.storage
    expect(deserializeState(c, serializeState(ready, key), key)).toEqual(ready)
    const start = stateForStep(c, 's.pressPower'),
      on = action(c, start, 'power.button')
    expect(evaluatePost(c, on)).toMatchObject({ screen: 'bios', outcome: 'ok' })
    expect(c.bios!.storage.every((s) => evalCond(s.detected, on))).toBe(true)
    for (const r of c.postRules.filter((r) =>
      ['post.sataData', 'post.sataBoard', 'post.sataPower', 'post.sataModular', 'post.sataAbsent'].includes(r.id),
    )) {
      const missing = demoState(c, r.demo)
      expect(evaluatePost(c, missing).warnings.map((issue) => issue.id)).toContain(r.id)
      expect(c.bios!.storage.map((d) => evalCond(d.detected, missing))).toEqual(
        selection.storage!.startsWith('nm790-') ? [true, false] : [false],
      )
      expect(deserializeState(c, serializeState(missing, key), key)).toEqual(missing)
      let state = action(c, action(c, missing, 'power.switchOff'), 'power.acOut')
      for (let i = 0; i < 30 && evalCond(r.when, state); i++) {
        const fix = currentGuideStep({ content: c, build: state, repairRule: r, guideOn: true })
        const pending = fix?.solution.find((a) =>
          a.type === 'do'
            ? applyAction(c, state, a).ok
            : a.type === 'remove'
              ? !!state.placements[a.part]
              : state.placements[a.part]?.slot !== a.slot,
        )
        expect(pending, r.id + ' / ' + fix?.id).toBeDefined()
        const moved = applyAction(c, state, pending!)
        if (!moved.ok) throw Error(r.id + ' / ' + fix?.id + ': ' + moved.reason)
        state = moved.state
      }
      expect(evalCond(r.when, state)).toBe(false)
    }
  },
)

it('keeps a partially populated tray accessible after restoring an upright machine and swapping identical grommets', () => {
  const c = buildContent({ ...base, storage: 'dm008' })
  let state = stateForStep(c, 's.sataPads0')
  const placed = applyAction(c, state, { type: 'place', part: 'sataPad4', slot: 'carrier.pad1', rotation: 0 })
  if (!placed.ok) throw Error(placed.reason)
  state = placed.state
  expect(deserializeState(c, serializeState(state, 'tray'), 'tray')).toEqual(state)
  for (let i = 0; i < 3; i++) {
    const step = currentGuideStep({ content: c, build: state, guideOn: true, repairRule: null })
    const action = step?.solution[0]
    expect(action?.type).toBe('place')
    const placed = applyAction(c, state, action!)
    if (!placed.ok) throw Error(placed.reason)
    state = placed.state
  }
  expect(currentGuideStep({ content: c, build: state, guideOn: true, repairRule: null })?.id).toBe('s.sataDisk')
  expect(applyAction(c, state, { type: 'do', action: 'storage.lower' }).ok).toBe(false)
})

it('disconnects the seated SATA board end before lifting the motherboard in the extra-standoff repair', () => {
  const c = buildContent({ ...base, storage: 'nm790-evo870' })
  const rule = c.postRules.find((r) => r.id === 'post.extraStandoff')!
  const broken = demoState(c, rule.demo)
  expect(evalCond(rule.when, broken)).toBe(true)
  let state = action(c, action(c, broken, 'power.switchOff'), 'power.acOut')
  let unplugged = false
  for (let tick = 0; tick < 130 && evalCond(rule.rework!.while, state); tick++) {
    const step = currentGuideStep({ content: c, build: state, guideOn: true, repairRule: rule })
    const pending = step?.solution.find((a) =>
      a.type === 'do'
        ? applyAction(c, state, a).ok
        : a.type === 'remove'
          ? !!state.placements[a.part]
          : state.placements[a.part]?.slot !== a.slot,
    )
    expect(pending).toBeDefined()
    const transition = applyAction(c, state, pending!)
    if (!transition.ok) throw Error(step?.id + ': ' + transition.reason)
    unplugged ||= pending?.type === 'remove' && pending.part === 'sataBoard'
    if (pending?.type === 'do' && pending.action === 'case.board.lift') expect(unplugged).toBe(true)
    state = transition.state
  }
  expect(unplugged).toBe(true)
  expect(evalCond(rule.when, state)).toBe(false)
})
