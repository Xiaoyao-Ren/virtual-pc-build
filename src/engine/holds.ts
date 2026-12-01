import { evalCond } from './cond'
import type { ActionId, BuildState, Content } from './types'

export function releaseActions(c: Content, s: BuildState): ActionId[] {
  return c.holds.filter(hold => evalCond(hold.when, s)).map(hold => hold.releaseAction)
}
