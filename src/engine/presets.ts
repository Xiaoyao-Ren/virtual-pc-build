import { applyAction, createInitialState } from './apply'
import type { Action, BuildState, Content, Demo, StepDef, StepId } from './types'

function replayActions(c: Content, state: BuildState, actions: Action[], context: string): BuildState {
  for (const action of actions) {
    const result = applyAction(c, state, action)
    if (!result.ok) throw new Error(`${context}：${result.reason}`)
    state = result.state
  }
  return state
}

function replaySteps(c: Content, steps: StepDef[]): BuildState {
  let state = createInitialState(c)
  for (const step of steps) state = replayActions(c, state, step.solution, step.id)
  return state
}

export function stateForStep(c: Content, id: StepId): BuildState {
  const index = c.steps.findIndex(step => step.id === id)
  if (index < 0) throw new Error(`未知步骤：${id}`)
  return replaySteps(c, c.steps.slice(0, index))
}

export function completeState(c: Content): BuildState {
  const before = c.steps.findIndex(step => step.id === c.power?.completeBefore)
  return replaySteps(c, before < 0 ? c.steps : c.steps.slice(0, before))
}

export function demoState(c: Content, d: Demo): BuildState {
  let base: BuildState
  if (d.base === 'initial') base = createInitialState(c)
  else if (d.base === 'complete') base = completeState(c)
  else base = stateForStep(c, d.base)
  if (d.legacyFlags) base = { ...base, flags: { ...base.flags, ...d.legacyFlags } }
  return replayActions(c, base, d.actions, `演示 ${d.base}`)
}
