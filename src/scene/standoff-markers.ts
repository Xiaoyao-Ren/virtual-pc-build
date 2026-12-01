import { atxHoles, centreLocator, locatorAt, extraHolesUnderBoard, looseAt, standoffTight, threaded } from '../content/am5/case'
import { evalCond } from '../engine/cond'
import type { BuildState } from '../engine/types'

export type MarkerState = 'ok' | 'missing' | 'extra' | 'loose' | 'wrong'

export function standoffMarkers(build: BuildState): { hole: string; state: MarkerState }[] {
  const markers: { hole: string; state: MarkerState }[] = []
  for (const hole of [...atxHoles, ...extraHolesUnderBoard]) {
    if (evalCond(looseAt(hole), build)) {
      markers.push({ hole, state: 'loose' })
    } else if (extraHolesUnderBoard.includes(hole)) {
      if (evalCond(standoffTight(hole), build)) markers.push({ hole, state: 'extra' })
    } else {
      if (hole === 'H' ? evalCond(threaded(hole), build) : evalCond(locatorAt(hole), build)) {
        markers.push({ hole, state: 'wrong' })
        continue
      }
      const support = hole === 'H' ? centreLocator : threaded(hole)
      markers.push({ hole, state: evalCond(support, build) ? 'ok' : 'missing' })
    }
  }
  return markers
}
