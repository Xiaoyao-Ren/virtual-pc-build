import { applyAction, assemblyLockReason, canLift } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { guidedStep, matchesStepTurn } from '../engine/guide'
import { handleNode } from '../engine/handles'
import type { Blocker, BuildState, Content, DragRegion, GestureStage, PartDef, PartId, SlotId, StepDef } from '../engine/types'

export interface StepCue {
  role: 'source' | 'target'
  node: { part: PartId; name: string } | { slot: SlotId }
  kind?: 'plug' | 'place' | 'control'
}

export function cueNodeKey(node: StepCue['node']) {
  return 'slot' in node ? node.slot : node.part + ':' + node.name
}

interface StepGuidance {
  cues: StepCue[]
  trayPart?: PartId
  highlight: string[]
  arrows: { stage: GestureStage; region?: DragRegion }[]
}

function sourceCue(part: PartDef): StepCue {
  const name = part.bodyGrip ? 'PART_ROOT' : part.grips?.[0] ?? 'PART_ROOT'
  return { role: 'source', node: { part: part.id, name } }
}

function placementCues(build: BuildState, part: PartDef, slot: SlotId | null, dragging: boolean): StepGuidance {
  const cues: StepCue[] = []
  const highlight: string[] = []
  const inTray = !build.placements[part.id] && !part.tether && !part.fixed && !part.anchored
  if (!inTray && !dragging) {
    cues.push(sourceCue(part))
    highlight.push(...part.grips ?? [])
  }
  if (slot) {
    const plug = part.tether || part.slotKinds.some(kind => ['psuCpuPcie', 'psuMb18', 'psuMb10'].includes(kind))
    cues.push({ role: 'target', node: { slot }, kind: plug ? 'plug' : 'place' })
    highlight.push('SLOT_' + slot)
  }
  return { cues, highlight, arrows: [], trayPart: inTray && !dragging ? part.id : undefined }
}

function unplugGuidance(content: Content, build: BuildState, blockers?: Blocker[], occupiedSlot?: string): StepGuidance | undefined {
  const blocker = blockers?.find(rule => evalCond(rule.when, build))
  if (!blocker || !('placed' in blocker.when)) return
  const { placed } = blocker.when
  if (occupiedSlot && build.placements[placed]?.slot !== occupiedSlot) return
  const plug = content.parts.find(p => p.id === placed)
  if (!plug?.tether || !plug.grips?.length || !canLift(content, build, placed).ok) return
  return unplugArrows(plug, blocker)
}

function unplugArrows(plug: PartDef, blocker: Blocker): StepGuidance {
  // The arrow marks the grip on this plug instance. Unplugging uses ordinary pickup.
  return { cues: [], highlight: [], arrows: (plug.grips ?? []).map(handle => ({
    stage: { id: 'unplug.' + handle, part: plug.id, handle, axis: [0, 1, 0], distance: plug.tether?.unplugArrowDistance ?? .18,
      when: blocker.when, live: [], wrongHint: blocker.reason, sources: blocker.sources, certainty: blocker.certainty },
  })) }
}

function withdrawalArrows(content: Content, build: BuildState, part: PartDef): StepGuidance['arrows'] {
  const stage = content.gestures.find(s => s.part === part.id && s.withdrawal && evalCond(s.when, build))
  if (!stage?.withdrawal) return []
  const [x, y, z] = stage.axis
  const reverse: GestureStage = { ...stage, id: 'withdraw.' + stage.id, action: undefined,
    axis: [-x || 0, -y || 0, -z || 0], live: [], wrongHint: stage.withdrawal.hint }
  return (stage.guideRegions ?? [stage.region]).map(region => ({ stage: reverse, region }))
}

export function stepGuidance(content: Content, build: BuildState, step?: StepDef | null, draggedPart?: PartDef): StepGuidance {
  if (step?.guidedSolution) step = guidedStep(step, build)
  const first = step?.solution[0]
  const empty: StepGuidance = { highlight: [], arrows: [], cues: [] }
  if (first?.type === 'do' && content.power?.allowedActions.includes(first.action)) {
    const control = content.actions.find(action => action.id === first.action)!
    if (!draggedPart || control.cableHead?.part === draggedPart.id) {
      if (applyAction(content, build, first).ok) {
        if (control.cableHead) {
          const { part, target } = control.cableHead
          return placementCues(build, content.parts.find(p => p.id === part)!, target, !!draggedPart)
        }
        const handle = handleNode(control)
        if (handle) return { ...empty, highlight: [handle], cues: [{
          role: 'target', node: { part: control.host, name: handle }, kind: 'control',
        }] }
      }
      if (!draggedPart) return empty
    }
  }
  if (draggedPart && content.actions.some(a => a.cableHead?.part === draggedPart.id)) {
    const highlight = content.actions.flatMap(a => a.cableHead?.part === draggedPart.id && a.cableHead.target &&
      applyAction(content, build, { type: 'do', action: a.id }).ok ? ['SLOT_' + a.cableHead.target] : [])
    return { ...empty, highlight }
  }
  if (assemblyLockReason(content, build)) return empty
  if (draggedPart?.id === 'rearFan' && !(first?.type === 'place' && first.part === draggedPart.id)) {
    const slot = 'case.rearFan'
    const drop = applyAction(content, build, { type: 'place', part: draggedPart.id, slot, rotation: 0 })
    return { ...empty, highlight: drop.ok ? ['SLOT_' + slot] : [] }
  }
  if (step && first?.type === 'remove') {
    const part = content.parts.find(p => p.id === first.part)
    if (!part || !canLift(content, build, part.id).ok) return empty
    const cues = draggedPart ? [] : [sourceCue(part)]
    if (part.tether) {
      const guidance = unplugArrows(part, { when: { placed: part.id }, reason: '握住插头外壳，拔下插头。', sources: step.sources, certainty: step.certainty })
      return { ...guidance, cues }
    }
    return { ...empty, cues, arrows: draggedPart ? [] : withdrawalArrows(content, build, part), highlight: part.grips ?? ['SLOT_' + build.placements[part.id].slot] }
  }
  let placement: StepGuidance | undefined
  const controlCues: StepCue[] = []
  const highlight: string[] = []
  const requested = new Set<string>(step?.rework)
  for (const id of requested) {
    const rework = content.actions.find(action => action.id === id)
    if (!rework || (rework.requires && !evalCond(rework.requires, build))) continue
    const unplug = unplugGuidance(content, build, rework.blockers)
    if (unplug) return unplug
  }
  for (const action of step?.solution ?? []) {
    if (action.type === 'place') {
      if (placement) continue
      const installed = build.placements[action.part]
      if (installed?.slot === action.slot && installed.rotation === action.rotation) continue
      if (evalCond({ occupied: action.slot }, build) && installed?.slot !== action.slot) {
        const slot = content.slots.find(s => s.id === action.slot)
        const unplug = unplugGuidance(content, build, slot?.blockers, action.slot)
        if (unplug) return unplug
        continue
      }
      const part = content.parts.find(p => p.id === action.part)!
      // Identical brackets can already occupy each other's canonical holes.
      const interchangeable = installed && step?.solution.some(other => other.type === 'place' && other.slot === installed.slot)
        ? content.parts.find(p => p.kind === part.kind && p.name === part.name &&
          !step?.solution.some(goal => goal.type === 'place' && goal.slot === build.placements[p.id]?.slot)) : undefined
      const source = interchangeable ?? part
      if (applyAction(content, build, { ...action, part: source.id }).ok) {
        if (draggedPart && draggedPart.id !== source.id) {
          // Identical tray parts can swap canonical holes. Distinct leads need an
          // explicit guide row for this seat even when both physically fit it.
          const listed = step?.solution.some(row => row.type === 'place' && row.part === draggedPart.id &&
            (row.slot === action.slot || draggedPart.name === source.name))
          if (draggedPart.kind !== source.kind || !listed || !applyAction(content, build, { ...action, part: draggedPart.id }).ok) {
            placement = empty
            continue
          }
        }
        placement = placementCues(build, source, action.slot, !!draggedPart)
        if (installed && !draggedPart) placement.arrows = withdrawalArrows(content, build, source)
      } else if (draggedPart?.id === source.id) {
        // A held part still shows the intended seat when the drop will explain a blocker.
        highlight.push('SLOT_' + action.slot)
      }
      continue
    }
    if (action.type !== 'do') continue
    const definition = content.actions.find(def => def.id === action.action)!
    const handle = handleNode(definition)
    if (handle === null) continue
    const isGesture = content.gestures.some(stage => stage.action === action.action)
    if (isGesture) requested.add(action.action)
    else if (applyAction(content, build, action).ok) {
      highlight.push(handle)
      controlCues.push({ role: 'target', node: { part: definition.host, name: handle }, kind: 'control' })
    }
  }
  const guidance = placement ?? empty
  highlight.push(...guidance.highlight)
  if (!requested.size) return { ...guidance, highlight, cues: [...controlCues, ...guidance.cues] }
  const available = content.gestures.filter(stage => stage.action && matchesStepTurn(stage, step?.turn) && evalCond(stage.when, build))
  let stages = available.filter(stage => requested.has(stage.action!))
  if (!stages.length && !highlight.length) {
    // Retry and rework can use a different stage on the same handle and axis.
    const expected = content.gestures.filter(stage => !stage.region && stage.action && requested.has(stage.action))
    stages = available.filter(stage => expected.some(ref => ref.part === stage.part && ref.handle === stage.handle &&
      ref.turn === stage.turn && ref.axis.every((value, i) => value === stage.axis[i])))
  }
  const arrows = stages.flatMap(stage => stage.turn ? [{ stage }] :
    (stage.guideRegions ?? [stage.region]).map(region => ({ stage, region })))
  const tool = !draggedPart && stages.find(stage => stage.tool)?.tool
  return { ...guidance, ...(tool && { trayPart: tool.part }), cues: arrows.length ? guidance.cues.filter(cue => cue.role === 'source') : guidance.cues,
    highlight: arrows.length ? highlight.filter(name => !name.startsWith('SLOT_')) : highlight, arrows: arrows.length ? arrows : guidance.arrows }
}
