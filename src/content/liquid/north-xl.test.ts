import { describe, expect, it } from 'vitest'
import { am5Content } from '../am5'
import { withIntelPlatform } from '../intel/platform'
import { withNorthXLLiquid } from './north-xl'
import { validateContent } from '../validate'
import { applyAction } from '../../engine/apply'
import { completeState, demoState, stateForStep } from '../../engine/presets'
import { evalCond } from '../../engine/cond'
import { evaluatePost } from '../../engine/post'
import { doAction, put } from '../am5/cooler'

const content = withNorthXLLiquid(withIntelPlatform(am5Content))

describe('North XL 与顶置 NAUTILUS 360 RS', () => {
  it('可完整装机，所有引导手势有对应动作', () => {
    expect(validateContent(content)).toEqual([])
    expect(completeState(content).placements.cooler.slot).toBe('mb.cooler.tower')
    expect(content.sources.some((ref) => ref.id === 'fractal.north')).toBe(false)
    const panel = content.steps.find((step) => step.id === 's.fpPwr')!
    expect(panel.sources?.map((ref) => ref.id)).toContain('fractal.northXL')
  })
  it('预装三前扇，转速来自 FAN1；三把排扇只能接成 2+1', () => {
    const state = stateForStep(content, 's.aioFanLeads')
    expect(state.placements.frontFanUpperPlug.slot).toBe('case.frontFan.chain')
    expect(applyAction(content, state, put('aioFan3Plug', 'rs120.chain')).ok).toBe(false)
    const built = completeState(content)
    expect(built.placements.aioFan2Plug.slot).toBe('rs120.chain')
    expect(built.placements.aioFan1Plug.slot).toBe('mb.fan.CPU_OPT')
    expect(built.placements.aioFan3Plug.slot).toBe('mb.fan.CHA_FAN1')
    expect(built.placements.rearFanPlug.slot).toBe('mb.fan.CHA_FAN3')
  })
  it('旧散热动作退出，顶盖盖上时不能拧冷排短螺丝', () => {
    const built = completeState(content)
    expect(content.steps.some((s) => s.id.startsWith('s.cooler'))).toBe(false)
    expect(applyAction(content, built, doAction('rad.short1.to0')).ok).toBe(false)
  })
  it('平台切换后，旧故障演示仍能触发其独立条件', () => {
    for (const rule of [...content.mistakes, ...content.postRules]) {
      expect(evalCond(rule.when, demoState(content, rule.demo)), rule.id).toBe(true)
    }
  })
  it('每个水冷故障可实际制造，断电保护由其状态触发', () => {
    for (const rule of content.postRules.filter((r) => r.id.startsWith('post.aio'))) {
      const state = demoState(content, rule.demo)
      expect(evalCond(rule.when, state), rule.id).toBe(true)
      expect(evaluatePost(content, state).fatal?.id).toBe(rule.id)
    }
  })
})
