import { am5Content } from '../am5'
import { cableHeadAction } from '../../engine/apply'
import { pickHandleAction } from '../../engine/handles'
import type { Action, BuildState, StepDef } from '../../engine/types'
import { stepGuidance } from '../../scene/step-guidance'

export function offeredActions(build: BuildState, step: StepDef): Action[] {
  const { arrows, cues, highlight } = stepGuidance(am5Content, build, step)
  const actions: Action[] = []
  for (const cue of cues) {
    if (cue.role !== 'source' || !('part' in cue.node)) continue
    const unplug = cableHeadAction(am5Content, cue.node.part, null)
    if (unplug && step.solution.some(action => action.type === 'do' && action.action === unplug.action)) actions.push(unplug)
  }
  // A grip highlight identifies a pickup, even when its reverse stroke is also available.
  if (step.solution[0]?.type === 'place' && highlight.includes('SLOT_' + step.solution[0].slot)) actions.push(step.solution[0])
  for (const { stage } of arrows) {
    if (stage.action) actions.push({ type: 'do', action: stage.action })
    else if (stage.id.startsWith('unplug.')) actions.push({ type: 'remove', part: stage.part })
  }
  for (const node of highlight) {
    if (node.startsWith('SLOT_')) {
      for (const part of ['acPlug', 'hdmiPlug']) {
        const command = cableHeadAction(am5Content, part, node.slice('SLOT_'.length))
        if (command) actions.push(command)
      }
    }
    const pickup = step.solution[0]
    if (pickup?.type === 'remove' && (node === 'SLOT_' + build.placements[pickup.part]?.slot ||
      am5Content.parts.find(part => part.id === pickup.part)?.grips?.includes(node))) {
      actions.push(pickup)
    }
    const click = pickHandleAction(am5Content, build, node)
    if (click) actions.push({ type: 'do', action: click })
    actions.push(...step.solution.filter(action => action.type === 'place' && node === 'SLOT_' + action.slot))
  }
  return actions
}
