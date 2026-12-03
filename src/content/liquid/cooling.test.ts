import { expect, it } from 'vitest'
import { am5Content } from '../am5'
import { withIntelPlatform } from '../intel/platform'
import { validateContent } from '../validate'
import { applyAction } from '../../engine/apply'
import { put } from '../am5/cooler'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { evalCond } from '../../engine/cond'
import { withCooling } from './cooling'

for (const platform of ['am5', 'z790'] as const) {
  for (const chassis of ['north', 'northxl'] as const) {
    for (const cooler of ['ba120', 'nautilus240', 'nautilus360'] as const) {
      if (chassis === 'north' && cooler === 'nautilus360') continue
      it([platform, chassis, cooler].join(' / ') + ' validates every operation and reproduces its fault presets', () => {
        const content = withCooling(platform === 'am5' ? am5Content : withIntelPlatform(am5Content), platform, chassis, cooler)
        expect(validateContent(content)).toEqual([])
        const built = completeState(content)
        expect(built.placements.cooler.slot).toBe('mb.cooler.tower')
        for (const r of [...content.postRules, ...content.mistakes]) {
          expect(evalCond(r.when, demoState(content, r.demo)), r.id).toBe(true)
        }
      })
    }
  }
}

for (const platform of ['am5', 'z790'] as const) {
  it(platform + ' refuses a 1.2 A triple RS120 daisy chain in either wiring order', () => {
    const content = withCooling(platform === 'am5' ? am5Content : withIntelPlatform(am5Content), platform, 'northxl', 'nautilus360')
    const empty = stateForStep(content, 's.aioFanLeads')
    const firstLink = put('aioFan2Plug', 'rs120.chain')
    const secondLink = put('aioFan3Plug', 'rs120.chain2')
    const independent = put('aioFan3Plug', 'mb.fan.CHA_FAN1')
    for (const [first, second] of [
      [firstLink, secondLink],
      [secondLink, firstLink],
    ]) {
      const linked = applyAction(content, empty, first)
      expect(linked.ok).toBe(true)
      const attempt = applyAction(content, linked.state, second)
      expect(attempt).toMatchObject({ ok: false, reason: expect.stringMatching(/1\.2 A.*1 A.*CHA_FAN1/), state: linked.state })
      const fixed = applyAction(content, linked.state, independent)
      expect(fixed.ok).toBe(true)
      const pair = first === firstLink ? fixed : applyAction(content, fixed.state, firstLink)
      const live = applyAction(content, pair.state, put('aioFan1Plug', 'mb.fan.CPU_OPT'))
      expect(live.ok).toBe(true)
      expect(evalCond(content.steps.find((s) => s.id === 's.aioFanLeads')!.done, live.state)).toBe(true)
    }
  })
}
