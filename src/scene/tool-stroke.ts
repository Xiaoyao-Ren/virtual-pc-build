import { Vector3, type Camera, type Object3D } from 'three'
import type { GestureStage } from '../engine/types'
import { stageProgress, type ProjectedAxis, type ScreenVector } from '../interaction/gesture'
import { screenAxis } from './gesture-geometry'

// Pointer travel is amplified on screen to stay legible at bench scale. The
// nozzle itself stays on the short, model-sized diagonal throughout the stroke.
export function createToolStroke() {
  let stroke: { id: string; origin: ScreenVector; axis: ProjectedAxis } | undefined
  const nozzle = new Vector3(), start = new Vector3(), end = new Vector3()
  function sample(stage: GestureStage, surface: Object3D, point: Vector3, pointer: ScreenVector, camera: Camera, canvas: HTMLCanvasElement) {
    const tool = stage.tool!
    start.fromArray(tool.start)
    end.fromArray(tool.end)
    if (stroke?.id !== stage.id) {
      stroke = undefined
      if (surface.worldToLocal(nozzle.copy(point)).distanceTo(start) > 0.017) return { hint: stage.wrongHint }
      const axis = screenAxis(stage, surface, start, camera, canvas)
      if (!axis) return { hint: '转一下视角再拖' }
      stroke = { id: stage.id, origin: pointer, axis }
    }
    const delta: ScreenVector = [pointer[0] - stroke.origin[0], pointer[1] - stroke.origin[1]]
    const { progress, wrongDirection } = stageProgress(stage, delta, stroke.axis)
    if (wrongDirection) { stroke = undefined; return { hint: stage.wrongHint } }
    return { position: surface.localToWorld(nozzle.lerpVectors(start, end, progress)), complete: progress === 1 }
  }
  return { sample, reset() { stroke = undefined } }
}
