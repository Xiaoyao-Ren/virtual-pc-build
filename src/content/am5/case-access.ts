import type { Blocker, Cond } from '../../engine/types'

export const captiveRef = { id: 'fractal.northSpec', note: '规格书第 6 页，侧板和电源框的防脱手拧螺丝' }
export const panelRefs = [{ id: 'fractal.north', note: '第 11 页，玻璃侧板 ①–③' }, captiveRef]
export const glassOnCase: Cond = { placed: 'glassPanel', in: 'case.side' }
export const boardInCase: Cond = { placed: 'motherboard', in: 'case.tray' }
export const thumbScrews = ['glass.screwT', 'glass.screwB']
export const thumbsLoose: Cond = { all: thumbScrews.map(id => ({ flag: id + '.turn0', is: true })) }
const glassRemovalSteps = [
  { when: { all: [glassOnCase, { not: thumbsLoose }] }, step: 's.casePanelScrews' },
  { when: glassOnCase, step: 's.casePanelOff' },
]
export const glassBlock: Blocker = { when: glassOnCase, guideSteps: glassRemovalSteps, reason: '先拆下玻璃侧板', sources: panelRefs }
export const boardGlassBlock: Blocker = { ...glassBlock, when: { all: [boardInCase, glassOnCase] } }
// Board repairs on the workbench do not need access to the case.
export const openCaseForRepair = glassRemovalSteps.map(({ when, step }) => ({ when: { all: [boardInCase, when] }, step }))
