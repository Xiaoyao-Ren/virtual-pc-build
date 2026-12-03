import type { BuildState, Content } from '../engine/types'
import { modelPlacement } from '../engine/poses'
import { modelUrl } from './model-url'
import type { stepGuidance } from './step-guidance'

export function guideModelUrls(content: Content, build: BuildState, guide: ReturnType<typeof stepGuidance>) {
  const parts = new Set<string>()
  const host = (slot?: string) => content.slots.find(s => s.id === slot)?.host
  function add(id?: string) {
    if (!id || parts.has(id)) return
    const part = content.parts.find(p => p.id === id)
    if (!part) return
    parts.add(id)
    const seat = modelPlacement(content, build, id)
    if (seat) add(host(seat.slot))
    if (part.benchAnchor) add('bench')
    add(part.tether?.host)
  }
  add(guide.trayPart)
  for (const { node } of guide.cues) add('part' in node ? node.part : host(node.slot))
  for (const { stage } of guide.arrows) {
    add(stage.part)
    if (stage.tool) { add(stage.tool.part); add(host(stage.tool.surface)) }
  }
  if (!parts.size) add('motherboard')
  return content.parts.filter(part => parts.has(part.id)).map(part => modelUrl(part.model))
}
