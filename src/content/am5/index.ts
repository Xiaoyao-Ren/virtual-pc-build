import type { Content } from '../../engine/types'
import { caseFlagGroups, casePlacements } from './case'
import { sources } from '../sources'
import { actions } from './actions'
import { oneHot, initialFlags, m2Ssd } from './flags'
import { gpuActions, gpuGestures, gpuPlacements, gpuPoses } from './gpu'
import { rearFanActions, rearFanGestures, rearFanPoses } from './fans'
import { frontPanelPoses } from './frontpanel'
import { gestures } from './gestures'
import { holds } from './holds'
import { poses } from './poses'
import { power, powerActions, powerParts, powerSlots, rockerPose } from './power'
import { psuActions, psuGestures, psuPoses } from './psu'
import { mistakes } from './mistakes'
import { parts } from './parts'
import { postDisplay, postRules } from './post'
import { slots } from './slots'
import { steps } from './steps'

export const am5Content: Content = {
  parts: [...parts, ...powerParts], slots: [...slots, ...powerSlots], steps, mistakes, postRules, postDisplay, holds, sources, power,
  actions: [...actions, ...psuActions, ...gpuActions, ...rearFanActions, ...powerActions],
  gestures: [...gestures, ...psuGestures, ...gpuGestures, ...rearFanGestures],
  poses: [...poses, ...psuPoses, ...gpuPoses, ...frontPanelPoses, ...rearFanPoses, rockerPose],
  oneHot: [...oneHot, ...caseFlagGroups.map(group => Object.keys(group))],
  initialFlags: Object.assign(Object.fromEntries(steps.flatMap(step => step.optional ? [[step.optional.flag, false]] : [])), initialFlags, ...caseFlagGroups),
  initialPlacements: { ...casePlacements, ...gpuPlacements, motherboard: { slot: 'desk.board', rotation: 0 } },
  atMostOne: [Object.values(m2Ssd), ['display.gpu', 'display.board']],
}
