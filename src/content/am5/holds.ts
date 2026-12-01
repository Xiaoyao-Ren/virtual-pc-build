import type { Cond, HoldDef } from '../../engine/types'
import { isSet, lever, m2Ssd } from './flags'
import { cpuPlaced } from './slots'

export const releaseOnCpu: Cond = { all: [isSet(lever.down), cpuPlaced] }
export const releaseFlat: Cond = { all: [isSet(lever.down), { not: cpuPlaced }] }

export const holds: HoldDef[] = [
  { when: isSet(lever.pressed), releaseAction: 'lever.release.toLocked' },
  { when: releaseOnCpu, releaseAction: 'lever.release.toResting' },
  { when: isSet(m2Ssd.pressed), releaseAction: 'm2.ssd.spring' },
  { when: releaseFlat, releaseAction: 'lever.release.toReleased' },
]
