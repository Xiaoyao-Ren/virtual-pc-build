import type { GestureStage } from '../engine/types'
import type { ScreenVector } from './gesture'

export const MIN_TURN_RADIUS_PX = 18
export const TURN_GUIDE_RADIUS_PX = 25
const revolution = 2 * Math.PI

export interface TurnTracker {
  turns: number
  last: number | null
}

export function createTurnTracker(): TurnTracker {
  return { turns: 0, last: null }
}

export function trackTurn(t: TurnTracker, center: ScreenVector, pointer: ScreenVector): { tooClose: boolean } {
  const x = pointer[0] - center[0], y = pointer[1] - center[1]
  if (Math.hypot(x, y) < MIN_TURN_RADIUS_PX) {
    t.last = null
    return { tooClose: true }
  }
  const angle = Math.atan2(y, x)
  if (t.last !== null) {
    let delta = angle - t.last
    if (delta <= -Math.PI) delta += revolution
    else if (delta > Math.PI) delta -= revolution
    t.turns += delta / revolution
  }
  t.last = angle
  return { tooClose: false }
}

export function createScrewPull(origin: ScreenVector, guideRadius: number) {
  const minimum = Math.max(120, 2 * guideRadius)
  let last = origin, previous = origin, length = 0, angularTravel = 0
  let eligible = true, pastMinimum = false
  return (point: ScreenVector, deltaTurns: number) => {
    if (!eligible) return false
    angularTravel += Math.abs(deltaTurns)
    const segment = Math.hypot(point[0] - last[0], point[1] - last[1])
    const distance = Math.hypot(point[0] - origin[0], point[1] - origin[1])
    const repeated = point[0] === previous[0] && point[1] === previous[1]
    previous = point
    // Hand tremor between samples must not count against the straightness of the path.
    if (segment >= 8) {
      last = point
      length += segment
      eligible = distance >= .97 * length
    }
    // A straight pull that starts beside the centre sweeps almost a quarter turn.
    if (angularTravel >= 1 / 4) eligible = false
    if (!eligible || repeated) return false
    const confirmed = pastMinimum && distance >= minimum
    pastMinimum = distance >= minimum
    if (confirmed) eligible = false
    return confirmed
  }
}

export function turnProgress(stage: GestureStage, screenTurns: number, facing: 1 | -1) {
  const signed = screenTurns * facing * stage.turn!
  const progress = Math.min(1, Math.max(0, signed / (stage.distance * (stage.resistance ?? 1))))
  return { progress, wrongDirection: signed < -0.1 }
}
