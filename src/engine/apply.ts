import { evalCond, violatedSlotInvariant } from './cond'
import type { Action, ApplyResult, Blocker, BuildState, Content, PartDef, PartId, SlotId } from './types'

export const REASON_OCCUPIED = '这个位置已经有零件了'
export const REASON_WRONG_KIND = '这个零件装不到这里'
export const REASON_WRONG_ROTATION_DEFAULT = '方向不对'
export const REASON_UNKNOWN = '未知操作'
export const REASON_NOT_PLACED = '这个零件还没装上'
export const REASON_ANCHORED = '这个零件只能换位置，不能放回零件区'

export function createInitialState(c: Content): BuildState {
  return { placements: { ...c.initialPlacements }, flags: { ...c.initialFlags } }
}

function blocked(state: BuildState, reason: string = REASON_UNKNOWN): ApplyResult {
  return { ok: false, state, reason }
}

export function connectedTether(c: Content, s: BuildState, host: PartId) {
  return c.parts.find(part => part.tether?.host === host && Object.hasOwn(s.placements, part.id))
}

export function missingTetherHost(c: Content, part: PartDef, placements: Record<PartId, unknown>) {
  const tether = part.tether
  if (!tether || Object.hasOwn(placements, tether.host)) return
  const host = c.parts.find(p => p.id === tether.host)
  if (!host?.fixed) return host?.name ?? tether.host
}

function blocker(rules: Blocker[] | undefined, s: BuildState) {
  return rules?.find(rule => evalCond(rule.when, s))?.reason
}

export function cableHeadAction(c: Content, part: PartId, target: SlotId | null): Extract<Action, { type: 'do' }> | null {
  const action = c.actions.find(({ cableHead }) => cableHead?.part === part && cableHead.target === target)
  return action ? { type: 'do', action: action.id } : null
}

// Omitting the action checks an ordinary assembly interaction before a drag or gesture starts.
export function assemblyLockReason(c: Content, s: BuildState, action?: Action): string | undefined {
  const power = c.power
  if (!power || !evalCond(power.lockout.when, s)) return
  if (action?.type === 'do' && power.allowedActions.includes(action.action)) return
  return power.lockout.reason
}

export function canLift(c: Content, s: BuildState, part: PartId): { ok: true } | { ok: false; reason: string } {
  const locked = assemblyLockReason(c, s)
  if (locked) return { ok: false, reason: locked }
  if (!Object.hasOwn(s.placements, part)) return { ok: false, reason: REASON_NOT_PLACED }
  const slot = c.slots.find(slot => slot.id === s.placements[part].slot)
  if (!slot) return { ok: false, reason: REASON_UNKNOWN }
  const reason = blocker(slot.removeBlockers, s)
  if (reason) return { ok: false, reason }
  const plug = connectedTether(c, s, part)
  if (plug) return { ok: false, reason: (/^\p{ASCII}/u.test(plug.name) ? '先拔下 ' : '先拔下') + plug.name }
  if (slot.removeRequires && !evalCond(slot.removeRequires, s)) {
    return { ok: false, reason: slot.removeBlockedReason ?? REASON_UNKNOWN }
  }
  return { ok: true }
}

function lift(c: Content, s: BuildState, part: PartId): ApplyResult {
  const check = canLift(c, s, part)
  if (!check.ok) return blocked(s, check.reason)
  const slot = c.slots.find(slot => slot.id === s.placements[part].slot)!
  const placements = { ...s.placements }
  delete placements[part]
  const resetFlags = Object.fromEntries((slot.resetOnVacate ?? []).map(flag => [flag, false]))
  const write = slot.setOnVacate
  const changedFlags = write && evalCond(write.when, s) ? write.set : undefined
  return { ok: true, state: { placements, flags: { ...s.flags, ...resetFlags, ...changedFlags } } }
}

export function prePowerStops(c: Content, s: BuildState) {
  return c.postRules.filter(rule => rule.outcome === 'paused' && evalCond(rule.when, s))
}

export function applyAction(c: Content, s: BuildState, a: Action): ApplyResult {
  const locked = assemblyLockReason(c, s, a)
  if (locked) return blocked(s, locked)
  const result = transition(c, s, a)
  if (!result.ok) return result
  // A move temporarily lifts the part. Only its completed placement must satisfy occupancy.
  const slot = violatedSlotInvariant(c, result.state)
  if (slot) return blocked(s, slot.invariantReason ?? '这样会拉扯已插好的线')
  if (s.flags['power.attempt'] && !s.flags['power.on'] && c.power &&
    !(a.type === 'do' && c.power.allowedActions.includes(a.action))) {
    return { ok: true, state: { ...result.state, flags: { ...result.state.flags, 'power.attempt': false } } }
  }
  return result
}

function transition(c: Content, s: BuildState, a: Action): ApplyResult {
  switch (a.type) {
    case 'remove':
      if (c.parts.find(part => part.id === a.part)?.anchored) return blocked(s, REASON_ANCHORED)
      return lift(c, s, a.part)
    case 'do': {
      const action = c.actions.find(action => action.id === a.action)
      if (!action) return blocked(s)
      const reason = blocker(action.blockers, s)
      if (reason) return blocked(s, reason)
      if (action.requires && !evalCond(action.requires, s)) return blocked(s, action.blockedReason)
      const write = action.setWhen?.find(rule => evalCond(rule.when, s))
      const flags = { ...s.flags, ...action.set, ...write?.set }
      if (a.action === 'power.button' && prePowerStops(c, s).length) flags['power.on'] = false
      return { ok: true, state: { ...s, flags } }
    }
    case 'place': {
      let base = s
      if (Object.hasOwn(s.placements, a.part)) {
        const removal = lift(c, s, a.part)
        if (!removal.ok) return removal
        base = removal.state
      }

      const part = c.parts.find(part => part.id === a.part)
      const slot = c.slots.find(slot => slot.id === a.slot)
      if (!part || !slot) return blocked(s)
      const missingHost = missingTetherHost(c, part, base.placements)
      if (missingHost !== undefined) return blocked(s, part.tether?.missingHostReason ?? '先装好' + missingHost)
      if (!part.slotKinds.includes(slot.kind)) return blocked(s, REASON_WRONG_KIND)
      if (slot.acceptsPart && slot.acceptsPart !== part.id) return blocked(s, slot.wrongPartReason ?? REASON_WRONG_KIND)
      const reason = blocker(slot.blockers, base)
      if (reason) return blocked(s, reason)
      if (evalCond({ occupied: slot.id }, base)) return blocked(s, REASON_OCCUPIED)
      if (slot.requires && !evalCond(slot.requires, base)) return blocked(s, slot.blockedReason)
      if ((part.rotations && !part.rotations.includes(a.rotation)) ||
        (slot.validRotation !== undefined && slot.validRotation !== a.rotation)) {
        return blocked(s, slot.rotationReason ?? REASON_WRONG_ROTATION_DEFAULT)
      }

      const placements = { ...base.placements, [a.part]: { slot: a.slot, rotation: a.rotation } }
      return { ok: true, state: { ...base, placements, flags: slot.setOnPlace ? { ...base.flags, ...slot.setOnPlace } : base.flags } }
    }
  }
}
