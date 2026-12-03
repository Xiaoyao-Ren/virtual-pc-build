import type { Blocker, Cond, PartDef, SlotDef } from '../../engine/types'
import { boardGlassBlock, boardInCase } from './case-access'
import { boardPhase, isSet, psuPhase, twoSeated } from './flags'

export const epsRefs = [
  { id: 'corsair.rmx', note: 'Step 2.3，CPU 的 EPS12V 4+4 针供电线' },
  { id: 'psu.modularPanel', note: '模组面 CPU / PCIe 共用座' },
  { id: 'asus.cpuPower', note: '1-3 页第 5 项：“Ensure to connect the 8-pin power plug, or connect both the 8-pin and 4-pin power plugs.”' },
]
const boardPowerRef = { id: 'asus.atxPwr', note: '1-2 页第 5 项，主板右缘 ATX_PWR' }
export const atxRefs = [
  { id: 'corsair.rmx', note: 'Step 2，连接随附的 ATX 主板电源线' },
  { id: 'psu.modularPanel', note: '模组面正视图左上方的 MOTHERBOARD 区有两个相邻插座，分别为 18 针和 10 针' },
  { id: 'corsair.rmxType4' }, { id: 'corsair.type4Pinout' }, boardPowerRef,
]
const keyingRef = { id: 'corsair.cableTypes', note: 'EPS 和 PCIe 小节，区分 CPU 4+4 与显卡 6+2' }
export const pcieRefs = [
  keyingRef, { id: 'psu.modularPanel', note: '模组面 CPU / PCIe 共用座' }, { id: 'corsair.rmx' },
  { id: 'gpu.spec', note: '本卡需一个 PCIe 8 针' },
  { id: 'asus.gpuInstall', note: 'II，连接辅助供电线' },
  { id: 'gpu.powerPhoto', note: '卡顶供电座与插头扣位' },
]
export const keyingReason = '键位不对：CPU 供电用 EPS 4+4，显卡用 PCIe 6+2'
export const rotationReason = '这是正确的线。让弹扣对准插座凸缘，再核对方孔和削角孔。'
export const splitOrder = '本演练先插 18 针那一头。真机两头先后都行。'
export const sixOnly: Cond = { all: [{ placed: 'pcieGpu' }, { flag: twoSeated, is: false }] }
export const unplugGpuPower: Blocker = {
  when: { placed: 'pcieGpu' }, reason: '先拔下显卡供电线', certainty: 'hint',
  sources: [{ id: 'gpu.powerPhoto', note: '显卡端供电插头的卡扣位置' }, { id: 'gpu.spec' }],
}
export const atxPreconnected: Cond = { all: [{ placed: 'atx24Psu' }, { placed: 'atx10' }] }
export const unplugBoardPower: Blocker = {
  when: { any: [{ placed: 'epsCpu' }, { placed: 'atx24Mb' }] }, reason: '先拔下主板上的电源线',
  certainty: 'hint', sources: [...epsRefs, boardPowerRef],
}

export const psuInserted: Cond = { all: [{ placed: 'psu', in: 'case.psu' }, isSet(psuPhase.inserted)] }
const modularExit = {
  eps: { upright: 2, flipped: 2 }, eps2: { upright: 1, flipped: 2 },
  atx: { upright: 1, flipped: 1 }, pcie: { upright: 1, flipped: 1 }, pcie2: { upright: 2, flipped: 2 },
}

export function psuRoute(lane: keyof typeof modularExit, clips: string[], ...exit: string[]) {
  const anchor = (clip: string) => 'ROUTE_case.psu.' + lane + '.' + clip
  const guide = (node: string, when: Cond) => ({ part: 'case', node, when })
  const orientation = (rotation: 0 | 180): Cond => ({ all: [psuInserted, { placed: 'psu', rotation }] })
  const { upright, flipped } = modularExit[lane]
  return [
    ...clips.slice(0, upright).map(name => guide(anchor(name), orientation(0))),
    ...Array.from({ length: flipped }, (_, i) => guide(anchor('flipped' + (i + 1)), orientation(180))),
    ...[...clips.slice(upright).map(anchor), ...exit].map(node => guide(node, psuInserted)),
  ]
}

const socketsAccessible: Cond = { not: psuInserted }
const withdrawFirst = '本演练把电源抽到仓口或桌上后操作模组端。'
const ready: Cond = { all: [psuInserted, boardInCase, isSet(boardPhase.seated)] }

const psuAccess = { requires: socketsAccessible, blockedReason: withdrawFirst,
  removeRequires: socketsAccessible, removeBlockedReason: withdrawFirst }
const boardAccess = { requires: ready, invariant: ready,
  blockers: [boardGlassBlock], removeBlockers: [boardGlassBlock],
  blockedReason: '本演练在电源入仓、主板落平后连接板端供电。', invariantReason: unplugBoardPower.reason }

export const cableParts: PartDef[] = [
  { id: 'epsPsu', kind: 'epsPsu', name: 'CPU EPS 线（电源端 8 针）', model: 'eps_psu_8pin',
    slotKinds: ['psuCpuPcie'], grips: ['HANDLE_epsPsu.body'], autoAlign: true, rotations: [0] },
  { id: 'epsCpu', kind: 'epsCpu', name: 'EPS 4+4 头', model: 'eps_cpu_4p4',
    slotKinds: ['eps8', 'pcie8'], grips: ['HANDLE_epsCpu.body'], autoAlign: true, rotations: [0],
    tether: { host: 'epsPsu', node: 'CABLE_epsPsu.out', lengthMm: 750, diameterMm: 6,
      terminalMm: 9, departureMm: 11, route: psuRoute('eps', ['relief', 'drop', 'lip', 'pass', 'rear', 'rail', 'top']),
      // Rest just past the lip on the tray surface, between the opening and the PCB's top edge.
      routeRest: [.006, .0118, .020], restOffsets: { outlet: [0, .035, 0] } } },
  { id: 'pciePsu', kind: 'pciePsu', name: 'PCIe 显卡线（电源端 8 针）', model: 'pcie_psu_8pin',
    slotKinds: ['psuCpuPcie'], grips: ['HANDLE_pciePsu.body'], autoAlign: true, rotations: [0] },
  { id: 'pcieGpu', kind: 'pcieGpu', name: '6+2 头', model: 'pcie_gpu_6p2',
    slotKinds: ['pcie8', 'eps8'], grips: ['HANDLE_pcieGpu.body', 'HANDLE_pcieGpu.two'], autoAlign: true, rotations: [0],
    tether: { host: 'pciePsu', unplugArrowDistance: .45, node: 'CABLE_pciePsu.out', lengthMm: 650, diameterMm: 8,
      terminalMm: 9, departureMm: 17, route: psuRoute('pcie', ['relief', 'drop'], 'ROUTE_case.shroudGpu', 'ROUTE_case.nativeGpuExit'),
      // The loose head lies above the lower M.2 cover with its leads facing the opening.
      routeRest: [0, -.0026, .046], restOffsets: { outlet: [0, .055, 0] } } },
  { id: 'atx24Psu', kind: 'atx24Psu', name: '主板 24 针线（电源端 18 针）', model: 'atx24_psu_18',
    slotKinds: ['psuMb18'], grips: ['HANDLE_atx24Psu.body'], autoAlign: true, rotations: [0] },
  { id: 'atx10', kind: 'atx10', name: '10 针头', model: 'atx24_psu_10',
    slotKinds: ['psuMb10'], grips: ['HANDLE_atx10.body'], autoAlign: true, rotations: [0],
    // Estimate: the fitted outlets are ~23 mm apart; allow slack to pick up the adjacent branch.
    tether: { host: 'atx24Psu', missingHostReason: splitOrder, node: 'CABLE_atx24Psu.split', lengthMm: 100, diameterMm: 4, tipBelowOriginMm: 9.14, departureMm: 17,
      restOffsets: { outlet: [-.040, .024, 0] } } },
  { id: 'atx24Mb', kind: 'atx24Mb', name: '24 针头', model: 'atx24_mb',
    slotKinds: ['atx24'], grips: ['HANDLE_atx24Mb.body'], autoAlign: true, rotations: [0],
    tether: { host: 'atx24Psu', node: 'CABLE_atx24Psu.out', lengthMm: 610, diameterMm: 8,
      terminalMm: 18, departureMm: 13, route: psuRoute('atx', ['relief', 'drop', 'lip', 'pass', 'turn', 'rail'], 'ROUTE_case.grommetUpper'),
      // Lay the housing beyond the grommet rim, with its wire entry facing the opening.
      routeRest: [0, .0118, .083], restOffsets: { outlet: [.026, .070, 0] } } },
]

export const modularSockets = [1, 2, 3, 4, 5].map(i => 'psu.cpuPcie' + i)
export const cableSlots: SlotDef[] = [
  ...modularSockets.map(id => ({ id, kind: 'psuCpuPcie', host: 'psu',
    ...psuAccess, sources: [...epsRefs, keyingRef] })),
  { id: 'mb.atx12v1', kind: 'eps8', host: 'motherboard', ...boardAccess,
    marker: { center: [0, .00915, 0], size: [.0178, .010] },
    acceptsPart: 'epsCpu', wrongPartReason: keyingReason, rotationReason, sources: [...epsRefs, keyingRef] },
  { id: 'psu.mb18', kind: 'psuMb18', host: 'psu', ...psuAccess, sources: atxRefs },
  { id: 'psu.mb10', kind: 'psuMb10', host: 'psu', ...psuAccess, sources: atxRefs },
  { id: 'mb.atxPwr', kind: 'atx24', host: 'motherboard', ...boardAccess,
    marker: { center: [0, .00915, 0], size: [.0514, .010] }, sources: atxRefs,
    cableApproach: [0, .017, 0] },
]
