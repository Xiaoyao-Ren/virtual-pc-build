import type { Content } from '../../engine/types'
import { caseFlagGroups, casePlacements } from './case'
import { normalPostSources, sources, trainingSources } from '../sources'
import { actions } from './actions'
import { dimmNames, dimmSlot, oneHot, initialFlags, m2Ssd } from './flags'
import { gpuActions, gpuGestures, gpuPlacements, gpuPoses } from './gpu'
import { boardHeaders, rearFanActions, rearFanGestures, rearFanPoses } from './fans'
import { frontPanelPoses } from './frontpanel'
import { gestures } from './gestures'
import { holds } from './holds'
import { poses } from './poses'
import { power, powerActions, powerParts, powerSlots, rockerPose } from './power'
import { psuActions, psuGestures, psuPoses } from './psu'
import { mistakes } from './mistakes'
import { parts } from './parts'
import { casePowerLight, fanPowerPaths, postDisplay, postRules } from './post'
import { seated, slots } from './slots'
import { hasSsd, mouth } from './m2'
import { steps } from './steps'

export const am5Content: Content = {
  parts: [...parts, ...powerParts], slots: [...slots, ...powerSlots], steps, mistakes, postRules, postDisplay, holds, sources, power,
  bios: {
    board: 'TUF GAMING B650-PLUS WIFI', cpu: 'AMD Ryzen 7 7700X', integratedGraphics: true,
    memory: { moduleGB: 16, speedMTs: 4800, slots: dimmNames.map(label => ({
      label, detected: { all: [{ occupied: dimmSlot(label) }, seated(label)] },
    })) },
    storage: [{ label: 'M.2_1', model: 'Lexar NM790 1 TB', detected: { all: [hasSsd, { not: mouth }] } }],
    fanHeaders: boardHeaders.map(slot => ({ label: slot.slice('mb.fan.'.length), slot })),
    sources: { training: trainingSources, firmware: normalPostSources },
  },
  postEffects: { fans: fanPowerPaths, casePowerLight },
  actions: [...actions, ...psuActions, ...gpuActions, ...rearFanActions, ...powerActions],
  gestures: [...gestures, ...psuGestures, ...gpuGestures, ...rearFanGestures],
  poses: [...poses, ...psuPoses, ...gpuPoses, ...frontPanelPoses, ...rearFanPoses, rockerPose],
  oneHot: [...oneHot, ...caseFlagGroups.map(group => Object.keys(group))],
  initialFlags: Object.assign(Object.fromEntries(steps.flatMap(step => step.optional ? [[step.optional.flag, false]] : [])), initialFlags, ...caseFlagGroups),
  initialPlacements: { ...casePlacements, ...gpuPlacements, motherboard: { slot: 'desk.board', rotation: 0 } },
  atMostOne: [Object.values(m2Ssd), ['display.gpu', 'display.board']],
}
