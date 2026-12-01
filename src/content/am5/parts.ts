import { fanParts } from './fans'
import { frontPanelParts } from './frontpanel'
import { gpuParts } from './gpu'
import { cableParts } from './cables'
import { psuParts } from './psu'
import { caseParts, boardGrips, caseModel } from './case'
import { coolerParts } from './cooler'
import { m2Parts } from './m2'
import type { PartDef } from '../../engine/types'

export const parts: PartDef[] = [
  { id: 'motherboard', bodyGrip: true, gripPoints: {
    'HANDLE_mb.m2_1.heatsink': [.034, .0018, .00025],
    'HANDLE_mb.cooler.hookN': [0, .004675, .00055], 'HANDLE_mb.cooler.hookS': [0, .004675, -.00055],
  }, kind: 'motherboard', name: 'AM5 主板', model: 'motherboard_am5_atx', slotKinds: ['motherboard'], anchored: true,
    grips: boardGrips, carryHeight: caseModel.rimHeight + 0.025, home: 'desk.board', rotations: [0] },
  { id: 'bench', kind: 'bench', name: '工作台', model: 'bench', slotKinds: [], fixed: true },
  { id: 'cpu', kind: 'cpu', name: 'AM5 处理器', model: 'cpu_am5', slotKinds: ['cpu'] },
  { id: 'ram1', kind: 'dimm', name: 'DDR5 内存条 1', model: 'dimm_ddr5', slotKinds: ['dimm'] },
  { id: 'ram2', kind: 'dimm', name: 'DDR5 内存条 2', model: 'dimm_ddr5', slotKinds: ['dimm'] },
  ...m2Parts,
  ...coolerParts,
  ...caseParts,
  ...psuParts,
  ...cableParts,
  ...gpuParts,
  ...frontPanelParts,
  ...fanParts,
]

export const dimmParts = parts.filter(part => part.kind === 'dimm')
