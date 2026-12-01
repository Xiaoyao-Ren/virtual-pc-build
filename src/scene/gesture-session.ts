import type { GestureStage, Transform } from '../engine/types'
import { stageProgress, type ProjectedAxis, type ScreenVector } from '../interaction/gesture'

export function createSession(stage: GestureStage, projected: ProjectedAxis) {
  let committed = false
  let turnaround: ScreenVector | undefined
  return {
    update(dragPx: ScreenVector) {
      if (committed) return { progress: 1, wrongDirection: false, committed }
      const result = turnaround
        ? stageProgress(stage, [turnaround[0] - dragPx[0], turnaround[1] - dragPx[1]], projected)
        : stageProgress(stage, dragPx, projected)
      if (stage.roundTrip) {
        if (turnaround) result.progress = 0.5 + 0.5 * result.progress
        else {
          if (result.progress === 1) turnaround = [...dragPx]
          result.progress *= 0.5
        }
      }
      committed = !!stage.action && result.progress === 1
      return { ...result, committed }
    },
    release: () => committed ? 'commit' as const : 'revert' as const,
  }
}

export interface Candidate {
  stage: GestureStage
  projected: ProjectedAxis
}

export function chooseCandidate(candidates: Candidate[], [x, y]: ScreenVector) {
  if (Math.hypot(x, y) <= 8) return
  let best: Candidate | undefined
  let highest = -Infinity
  for (const candidate of candidates) {
    const [dx, dy] = candidate.projected.dir
    const alignment = x * dx + y * dy
    if (alignment > highest) {
      best = candidate
      highest = alignment
    }
  }
  return best
}

export function startTracks(stage: GestureStage, poses: Record<string, Transform>) {
  return stage.live.map(track => {
    const key = (track.part ?? stage.part) + ':' + track.node
    return { ...track, key, from: poses[key] }
  })
}
