import { createInitialState } from '../engine/apply'
import { completeState, stateForStep } from '../engine/presets'
import { deserializeState } from '../engine/serialize'
import type { BuildState, Content } from '../engine/types'
import type { readUrlParams } from './url'
import { encodeConfig } from './config-route'
import { defaultSelection } from '../content/catalog'

export function resolveStartState(c: Content, p: ReturnType<typeof readUrlParams>): { state: BuildState; notice?: string; repair?: string } {
  if (p.state !== undefined) {
    const original = !p.config || p.config === encodeConfig(defaultSelection)
    const state = deserializeState(c, p.state, p.config, original)
    if (state) return { state, ...(p.repair && { repair: p.repair }) }
  } else if (p.step !== undefined) {
    try {
      if (p.step === 'complete') return { state: completeState(c) }
      const step = p.step === 's.ramA2' && !c.steps.some(step => step.id === p.step) ? 's.ram' : p.step
      return { state: stateForStep(c, step) }
    } catch {
      // An unknown step or blocked solution makes this link unusable.
    }
  } else {
    return { state: createInitialState(c) }
  }
  return { state: createInitialState(c), notice: '链接里的进度无法识别，已从头开始' }
}
