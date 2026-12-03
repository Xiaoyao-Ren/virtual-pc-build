import type { Content, SourceDef, SourceRef } from '../engine/types'

// A component swap can change citations on nested blockers, BIOS details and
// repair actions as well as on steps. Drop notes about the previous manual's pages.
export function withSourceMap(content: Content, moved: Record<string, string>, additions: SourceDef[]): Content {
  function replaceReferences(entries: SourceRef[]) {
    if (!entries.some((ref) => moved[ref.id])) return entries
    const result = entries.map((ref) => (moved[ref.id] ? { id: moved[ref.id] } : ref))
    return result.filter((ref, index) => result.findIndex((other) => other.id === ref.id) === index)
  }

  function visit(value: unknown): unknown {
    if (!value || typeof value !== 'object') return value
    if (Array.isArray(value)) {
      const next = value.map(visit)
      return next.some((item, i) => item !== value[i]) ? next : value
    }
    let copy: Record<string, unknown> | undefined
    for (const [field, previous] of Object.entries(value)) {
      const citations = Array.isArray(previous) && ['sources', 'training', 'firmware'].includes(field)
      const next = citations ? replaceReferences(previous) : visit(previous)
      if (next === previous) continue
      copy ??= { ...value }
      copy[field] = next
    }
    return copy ?? value
  }

  const { sources, ...installation } = content
  return {
    ...(visit(installation) as typeof installation),
    sources: [...sources.filter((source) => !moved[source.id]), ...additions],
  }
}
