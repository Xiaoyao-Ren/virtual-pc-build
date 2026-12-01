import { nextStep } from './guide'
import { evalCond } from './cond'
import type { BuildState, Content, MistakeDef } from './types'

export function activeMistakes(c: Content, s: BuildState): MistakeDef[] {
  return c.mistakes.filter(({ when, deferDuring }) => evalCond(when, s) &&
    !(deferDuring && evalCond(deferDuring.when, s) && nextStep(c, s)?.id === deferDuring.step))
}
