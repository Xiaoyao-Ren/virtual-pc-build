import { applyAction } from './apply'
import { evalCond } from './cond'
import type { BuildState, Content, GestureStage, StepDef } from './types'

export function matchesStepTurn(stage: GestureStage, turn: StepDef['turn']) {
  return !turn || !stage.turn || stage.turn === turn
}

export function isStepDone(step: StepDef, s: BuildState): boolean {
  return evalCond(step.done, s) || isStepSkipped(step, s)
}

export function isStepSkipped(step: StepDef, s: BuildState): boolean {
  return !!step.optional && !!s.flags[step.optional.flag] && evalCond(step.optional.when, s)
}

export function nextStep(c: Content, s: BuildState): StepDef | null {
  const done = new Set(c.steps.filter(step => isStepDone(step, s)).map(step => step.id))
  const remaining = c.steps.filter(step => !done.has(step.id))
  // A refitted panel can already be closed while an older assembly step still needs rework.
  const assembly = remaining.filter(step => !step.firstBoot)
  const unfinished = assembly.length ? assembly : remaining
  const ready = unfinished.filter(step => step.after.every(id => done.has(id)))
  const step = ready.find(step => !step.deferWhen || !evalCond(step.deferWhen, s)) ?? ready[0] ?? unfinished[0] ?? null
  return step && accessibleStep(c, s, step)
}

export function accessibleStep(c: Content, s: BuildState, requested: StepDef): StepDef {
  const step = guidedStep(requested, s)
  const first = step.solution.find(action => action.type !== 'place' ||
    s.placements[action.part]?.slot !== action.slot || s.placements[action.part]?.rotation !== action.rotation)
  if (!first) return step
  let blockers
  if (first.type === 'do') {
    blockers = c.actions.find(def => def.id === first.action)?.blockers
  } else {
    const from = c.slots.find(slot => slot.id === s.placements[first.part]?.slot)
    const to = first.type === 'place' ? c.slots.find(slot => slot.id === first.slot) : undefined
    blockers = [...from?.removeBlockers ?? [], ...to?.blockers ?? []]
  }
  const blocked = blockers?.find(rule => evalCond(rule.when, s)) ??
    (step.access && evalCond(step.access.when, s) && !applyAction(c, s, first).ok ? step.access : undefined)
  const redirect = blocked?.guideSteps?.find(row => evalCond(row.when, s))
  const opening = redirect && c.steps.find(row => row.id === redirect.step)
  return opening ? guidedStep(opening, s) : step
}

type GuidedStep = StepDef & { sourceStep?: StepDef }

export function guidedStep(current: GuidedStep, s: BuildState): GuidedStep {
  // Re-resolve from the source when a held gesture advances the build between renders.
  const step = current.sourceStep ?? current
  const options = step.guidedSolution
  const first = options?.find(row => evalCond(row.when, s))
  if (!options || !first) return step
  const solution = step.orderedGuidance ? [first.action] : options.filter(row => evalCond(row.when, s)).map(row => row.action)
  return { ...step, sourceStep: step, framing: first.framing ?? step.framing, shot: first.shot ?? step.shot,
    body: first.body ?? step.body, turn: first.turn ?? step.turn, solution }
}
