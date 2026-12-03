import type { BuildState, Cond, Content, FlagId, PartId, SlotDef, SlotId } from './types'

export function acceptsPart(slot: SlotDef, part: PartId): boolean {
  const allowed = slot.acceptsPart
  return !allowed || (Array.isArray(allowed) ? allowed.includes(part) : allowed === part)
}

export function evalCond(c: Cond, s: BuildState): boolean {
  if ('placed' in c) {
    if (!Object.hasOwn(s.placements, c.placed)) return false
    if (c.rotation !== undefined && s.placements[c.placed].rotation !== c.rotation) return false
    if (c.in === undefined) return true
    const { slot } = s.placements[c.placed]
    return Array.isArray(c.in) ? c.in.includes(slot) : c.in === slot
  }
  if ('occupied' in c) {
    return Object.values(s.placements).some(placement => placement.slot === c.occupied)
  }
  if ('flag' in c) {
    const value = Object.hasOwn(s.flags, c.flag) && s.flags[c.flag]
    return value === c.is
  }
  if ('not' in c) return !evalCond(c.not, s)
  if ('all' in c) return c.all.every(child => evalCond(child, s))
  return c.any.some(child => evalCond(child, s))
}

export function violatedSlotInvariant(c: Content, state: BuildState) {
  return c.slots.find(slot => slot.invariant &&
    (slot.invariantWhen === 'always' || evalCond({ occupied: slot.id }, state)) && !evalCond(slot.invariant, state))
}

export function condRefs(c: Cond): { parts: PartId[]; slots: SlotId[]; flags: FlagId[] } {
  const parts = new Set<PartId>()
  const slots = new Set<SlotId>()
  const flags = new Set<FlagId>()

  function visit(node: Cond): void {
    if ('placed' in node) {
      parts.add(node.placed)
      if (Array.isArray(node.in)) node.in.forEach(slot => slots.add(slot))
      else if (node.in !== undefined) slots.add(node.in)
    } else if ('occupied' in node) {
      slots.add(node.occupied)
    } else if ('flag' in node) {
      flags.add(node.flag)
    } else if ('not' in node) {
      visit(node.not)
    } else {
      const children = 'all' in node ? node.all : node.any
      children.forEach(visit)
    }
  }

  visit(c)
  return { parts: [...parts], slots: [...slots], flags: [...flags] }
}
