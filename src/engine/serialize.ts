import { missingTetherHost, prePowerStops } from './apply'
import { evalCond, violatedSlotInvariant } from './cond'
import { releaseActions } from './holds'
import type { BuildState, Content, Placement } from './types'

export function serializeState(s: BuildState): string {
  const json = JSON.stringify({ v: 4, placements: s.placements, flags: s.flags })
  const bytes = new TextEncoder().encode(json)
  const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('')
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validPlacement(value: unknown): value is Placement {
  if (!isRecord(value) || typeof value.slot !== 'string') return false
  const r = value.rotation
  return r === 0 || r === 90 || r === 180 || r === 270
}

function validPlacements(value: Record<string, unknown>, c: Content): value is BuildState['placements'] {
  if (c.parts.some(part => part.anchored && !Object.hasOwn(value, part.id))) return false
  const occupied = new Set<string>()
  for (const [id, placement] of Object.entries(value)) {
    if (!validPlacement(placement) || occupied.has(placement.slot)) return false
    const part = c.parts.find(part => part.id === id)
    const slot = c.slots.find(slot => slot.id === placement.slot)
    if (!part || part.fixed || !slot || !part.slotKinds.includes(slot.kind)) return false
    if (slot.acceptsPart && slot.acceptsPart !== id) return false
    if (slot.validRotation !== undefined && slot.validRotation !== placement.rotation) return false
    if (part.rotations && !part.rotations.includes(placement.rotation)) return false
    if (!c.parts.find(p => p.id === slot.host)?.fixed && !Object.hasOwn(value, slot.host)) return false
    if (missingTetherHost(c, part, value) !== undefined) return false
    occupied.add(slot.id)
  }
  return true
}

function validFlags(value: unknown, c: Content): value is BuildState['flags'] {
  return isRecord(value) && Object.entries(value).every(([id, flag]) =>
    Object.hasOwn(c.initialFlags, id) && typeof flag === 'boolean')
}

export function deserializeState(c: Content, str: string): BuildState | null {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(str)) return null
    const binary = atob(str.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    const payload: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!isRecord(payload) || (payload.v !== 1 && payload.v !== 2 && payload.v !== 3 && payload.v !== 4) || !isRecord(payload.placements)) return null
    const placements = { ...payload.placements }
    if (payload.v !== 4) {
      // v1 predates factory-installed parts. From v2 on an absent ordinary part may have been removed.
      for (const part of c.parts) {
        const home = c.initialPlacements?.[part.id]
        if (home && (payload.v === 1 || part.anchored) && !Object.hasOwn(placements, part.id)) placements[part.id] = home
      }
    }
    // The same uniqueness check rejects a restored home that collides with a saved placement.
    if (!validPlacements(placements, c) || !validFlags(payload.flags, c)) return null
    const state = { placements, flags: { ...c.initialFlags, ...payload.flags } }
    if (state.flags['power.on'] && c.power && !evalCond(c.power.bootChain, state)) return null
    // Earlier v4 links could already be running with a missing tower or an extra standoff.
    if (state.flags['power.on'] && prePowerStops(c, state).length) {
      state.flags['power.on'] = false
      state.flags['power.attempt'] = true
    }
    if (violatedSlotInvariant(c, state)) return null
    if (c.oneHot.some(group => group.filter(flag => state.flags[flag]).length !== 1)) return null
    if (c.atMostOne?.some(group => group.filter(flag => state.flags[flag]).length > 1)) return null
    if (releaseActions(c, state).length) return null
    return state
  } catch {
    return null
  }
}
