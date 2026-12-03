import { Vector3, type Camera, type Object3D } from 'three'
import { evalCond } from '../engine/cond'
import { handleNode } from '../engine/handles'
import type { Action, BuildState, Content, StepDef } from '../engine/types'
import { gripPoint, screenAxis, turnCenter, turnFacing, turnPivot } from '../scene/gesture-geometry'
import { modelBounds, projectScreen, type DropModel } from '../scene/snap'

// Measurements for an operator-specified action. This has no dependency on step guidance.
export function measureManualAction(action: Action, turn: StepDef['turn'], content: Content, build: BuildState,
  models: Map<string, DropModel>, sockets: Map<string, Object3D>, camera: Camera, canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect()
  const project = (world: Vector3) => projectScreen(world, camera, rect)
  function nodeOf(part: string, name: string) {
    const model = models.get(part)
    if (name === 'PART_ROOT') return model?.root
    if (model) for (const object of model.objects) if (object.userData.name === name) return object
  }
  function grip(part: string, name: string) {
    const node = nodeOf(part, name)
    if (!node) return []
    return [{ part, handle: name, xy: project(node.localToWorld(modelBounds(node).center.clone())) }]
  }
  const def = action.type === 'do' ? content.actions.find(def => def.id === action.action) : undefined
  if (action.type !== 'do' || def?.cableHead) {
    const id = action.type === 'do' ? def!.cableHead!.part : action.part
    const slotId = action.type === 'do' ? def!.cableHead!.target : action.type === 'place' ? action.slot : null
    const part = content.parts.find(part => part.id === id)!
    const slot = content.slots.find(slot => slot.id === slotId)
    const seat = slot && sockets.get(slot.id)
    const target = seat && project(seat.localToWorld(new Vector3(...slot?.marker?.center ?? [0, 0, 0])))
    return { kind: 'place', part: id, slot: slotId, desk: slot?.dropZone === 'desk',
      target, grips: (part.grips ?? ['PART_ROOT']).flatMap(name => grip(id, name)) }
  }
  const stages = content.gestures.filter(row => row.action === action.action && evalCond(row.when, build) && (!turn || !row.turn || turn === row.turn))
  if (!stages.length) {
    const handle = def && handleNode(def)
    return { kind: 'click', grips: def && handle ? grip(def.host, handle) : [] }
  }
  const grips = stages.flatMap(stage => {
    const handle = nodeOf(stage.part, stage.handle)
    if (!handle) return []
    const part = content.parts.find(part => part.id === stage.part)!
    const local = gripPoint(handle, stage.region, part.gripPoints?.[stage.handle])
    const axis = screenAxis(stage, handle, local, camera, canvas)
    const pivot = turnPivot(handle)
    return [{ part: stage.part, handle: stage.handle, xy: stage.turn ? turnCenter(pivot, camera, canvas) : project(handle.localToWorld(local.clone())),
      dir: axis?.dir, revolutions: stage.turn && stage.distance * (stage.resistance ?? 1),
      clockwise: stage.turn && stage.turn * turnFacing(stage, handle, pivot, camera), roundTrip: stage.roundTrip }]
  })
  return { kind: stages[0].turn ? 'turn' : 'stroke', grips }
}
