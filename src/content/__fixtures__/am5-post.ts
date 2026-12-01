import { applyAction } from '../../engine/apply'
import { evalCond } from '../../engine/cond'
import { evaluatePost } from '../../engine/post'
import type { BuildState } from '../../engine/types'
import { am5Content as c } from '../am5'
import { doAction } from '../am5/cooler'

// Assembly tests can check the rule while the build is still on the workbench.
export function matchesPostCondition(id: string, state: BuildState) {
  const rule = c.postRules.find(rule => rule.id === id)
  if (!rule) throw new Error('未知 POST 规则：' + id)
  return evalCond(rule.when, state)
}

// Exercise the actual power button on a build, finishing unrelated steps if needed.
export function bootPost(state: BuildState, finishFrom?: string) {
  const start = finishFrom ? c.steps.findIndex(step => step.id === finishFrom) : c.steps.length
  if (start < 0) throw new Error('未知步骤：' + finishFrom)
  const actions = c.steps.slice(start, c.steps.findIndex(step => step.id === 's.acIn')).flatMap(step => step.solution)
  actions.push(...['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction))
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(JSON.stringify(action) + ' ' + result.reason)
    state = result.state
  }
  return evaluatePost(c, state)
}
