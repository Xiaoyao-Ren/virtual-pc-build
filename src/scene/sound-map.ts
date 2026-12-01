import { evalCond } from '../engine/cond'
import type { Action, BuildState, Content, SoundId } from '../engine/types'

export function soundForAction(content: Content, before: BuildState, action: Action): SoundId | null {
  if (action.type === 'do') {
    const def = content.actions.find(def => def.id === action.action)
    if (!def) return null
    if (def.sound) return def.sound
    if (def.cableHead) return def.cableHead.target === null ? 'unplug' : 'plug'
    // A latch jammed against a raised DIMM slides without the seated latch's click.
    const stages = content.gestures.filter(stage => stage.action === def.id)
    const stage = stages.find(stage => evalCond(stage.when, before)) ?? stages[0]
    return stage?.sound ?? 'slide'
  }
  const part = content.parts.find(part => part.id === action.part)
  if (!part) return null
  if (action.type === 'remove') return part.tether ? 'unplug' : 'place'
  const slot = content.slots.find(slot => slot.id === action.slot)
  if (!slot) return null
  if (part.tether) return 'plug'
  return slot.host === 'bench' ? 'thud' : 'place'
}
