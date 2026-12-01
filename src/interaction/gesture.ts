import { evalCond } from '../engine/cond'
import type { BuildState, Content, DragRegion, GestureStage, PartId } from '../engine/types'

export type ScreenVector = [number, number]
export interface ProjectedAxis {
  dir: ScreenVector
  lengthPx: number
}

export const MIN_AXIS_PX = 24

// Pass 1 for screen coordinates that are already in CSS pixels.
export function projectAxis(axis: ScreenVector, unitPx: number,
  out: ProjectedAxis = { dir: [0, 0], lengthPx: 0 }): ProjectedAxis | null {
  const x = axis[0], y = axis[1]
  const length = Math.hypot(x, y)
  const lengthPx = length * unitPx
  if (lengthPx < MIN_AXIS_PX) return null
  out.dir[0] = x / length
  out.dir[1] = y / length
  out.lengthPx = lengthPx
  return out
}

export function stageProgress(stage: GestureStage, [x, y]: ScreenVector, projected: ProjectedAxis) {
  const [dx, dy] = projected.dir
  const along = x * dx + y * dy
  const across = Math.abs(x * dy - y * dx)
  if (Math.hypot(x, y) > 8 && across > along) return { progress: 0, wrongDirection: true }

  const distance = projected.lengthPx * (stage.resistance ?? 1)
  return { progress: Math.min(1, Math.max(0, along / distance)), wrongDirection: false }
}

export function eligibleStages(c: Content, s: BuildState, handle: string, region?: DragRegion, part?: PartId): GestureStage[] {
  return c.gestures.filter(stage =>
    stage.handle === handle && (part === undefined || stage.part === part) &&
    (stage.region === undefined || stage.region === region) && evalCond(stage.when, s)
  )
}

export function pickStage(c: Content, s: BuildState, handle: string, region?: DragRegion, part?: PartId): GestureStage | null {
  return eligibleStages(c, s, handle, region, part)[0] ?? null
}
