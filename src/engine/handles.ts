import { evalCond } from './cond'
import type { ActionDef, ActionId, BuildState, Content } from './types'

export function handleNode(a: ActionDef): string | null {
  if (a.cableHead) return null
  return a.handle ?? `HANDLE_${a.id}`
}

export function inactiveHandleReason(content: Content, node: string) {
  return content.actions.find(action => handleNode(action) === node)?.blockedReason ?? ''
}

export function pickHandleAction(c: Content, s: BuildState, node: string): ActionId | null {
  const matching = c.actions.filter(action => handleNode(action) === node)
  const enabled = matching.find(action => !action.requires || evalCond(action.requires, s))
  return (enabled ?? matching[0])?.id ?? null
}
