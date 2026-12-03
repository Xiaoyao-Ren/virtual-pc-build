import { inCaseAzimuth, inCasePolar, pciHeadsShot } from './shots'
import type { ActionDef, Blocker, Cond, Content, GestureStage, PartDef, PivotPoses, Placement, SlotDef, StepDef, Transform } from '../../engine/types'
import { boardGlassBlock, boardInCase, boardRefs, caseModel, caseStroke, glassBlock, removeGpu } from './case'
import { all, any, doAction, isTurn, not, put, turns } from './cooler'
import { boardPhase, gpuSeated, gpuSlot, isSet, pcieLatch, pciRows, pciScrew, selectPosition, twoSeated } from './flags'
import { keyingReason, rotationReason, pcieRefs, psuInserted, sixOnly, unplugGpuPower } from './cables'
import { screwTurns } from './screws'

const gpuRefs = [{ id: 'asus.gpuInstall', note: 'I.1–3 机械安装、II 辅助供电、Q1 拆卸、Q6 挡板对位' }]
const coverRefs = [{ id: 'fractal.north', note: '第 15 页，挡片定位与原螺丝固定方法' }, ...gpuRefs, { id: 'gpu.spec' }, { id: 'gpu.ioPhoto' }]
const cover = (row: number) => 'pciCover' + row
const coverSlot = (row: number) => 'case.pci' + row
const deskSlot = (row: number) => 'bench.pciCoverDesk' + row
const gpuGrips = ['HANDLE_gpu.gripN', 'HANDLE_gpu.gripS']
const inSlot: Cond = { placed: 'gpu', in: gpuSlot }
export const cardSeated = all(inSlot, isSet(gpuSeated))

export function gpuFanPaths(powered: Cond, count: number) {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => ['gpu:PIVOT_gpu.fan' + (i + 1) + '.rotor', powered]))
}
const gpuPowerReady = all(psuInserted, cardSeated)
const staged = all(inSlot, not(isSet(gpuSeated)))
const loose = all(...pciRows.map(row => isTurn(pciScrew(row), 0)))
const coversInCase = any(...pciRows.map(row => ({ occupied: coverSlot(row) })))
export const coversHeld: Blocker = { when: all(boardInCase, coversInCase), reason: '先拆下对应的两片 PCI 挡片', sources: coverRefs }
export const screwsHeld: Blocker = { when: not(loose), reason: '先拧下显卡挡板的两颗螺丝', sources: coverRefs }
const displayConnected: Blocker = { when: isSet('display.gpu'), reason: '先拔下显卡上的显示线', sources: gpuRefs }
const latchHeld: Blocker = { when: isSet(pcieLatch.closed), reason: '先按下槽尾卡扣', sources: gpuRefs }
const openBeforePress: Blocker = { ...latchHeld, reason: '先打开槽尾卡扣', certainty: 'hint' }

export const gpuParts: PartDef[] = [
  { id: 'gpu', bodyGrip: true, kind: 'gpu', name: 'DUAL RTX 5060 Ti 显卡', model: 'gpu_dual5060ti',
    slotKinds: ['pcieX16'], grips: gpuGrips, rotations: [0], carryHeight: caseModel.rimHeight + .025 },
  ...pciRows.map((row): PartDef => ({ id: cover(row), bodyGrip: true, kind: 'pciCover', name: 'PCI 挡片', model: 'pci_cover',
    anchored: true, grips: ['HANDLE_pciCover.body'], slotKinds: ['pciCover'], rotations: [0],
    carryHeight: caseModel.rimHeight + .065 })), // Clear the lower half of the upright 120 mm cover.
]
export const gpuPlacements: Record<string, Placement> = Object.fromEntries(pciRows.map(row =>
  [cover(row), { slot: coverSlot(row), rotation: 0 }]))

export const gpuSlots: SlotDef[] = [
  { id: gpuSlot, dropZone: { parts: ['motherboard', 'case'] }, host: 'motherboard', kind: 'pcieX16',
    marker: { center: [0, 0, 0], size: [.09, .0086] }, blockers: [
    coversHeld,
    { when: not(all(boardInCase, isSet(boardPhase.seated))), reason: '本演练在主板入箱落平后装显卡。', certainty: 'hint', sources: boardRefs },
    boardGlassBlock,
  ], removeBlockers: [displayConnected, unplugGpuPower, glassBlock, screwsHeld, { ...latchHeld, when: all(cardSeated, latchHeld.when) }],
    removeRequires: not(isSet(gpuSeated)), removeBlockedReason: '先把显卡垂直提离插槽',
    invariantWhen: 'always', invariant: any(inSlot, all(not(isSet(gpuSeated)), not(displayConnected.when))), invariantReason: '先把显卡放入 PCIEX16_1',
    resetOnVacate: [gpuSeated], sources: gpuRefs },
  { id: 'gpu.pcie8', host: 'gpu', kind: 'pcie8', marker: { center: [0, .00895, 0], size: [.018, .0096] }, acceptsPart: 'pcieGpu', wrongPartReason: keyingReason, rotationReason, setOnPlace: { [twoSeated]: true },
    blockers: [boardGlassBlock], removeBlockers: [boardGlassBlock],
    requires: gpuPowerReady, blockedReason: '本演练在电源入仓、显卡落座后连接显卡供电。',
    // An empty socket must also clear the half-shell state in a saved link.
    invariantWhen: 'always', invariant: any(all({ placed: 'pcieGpu' }, gpuPowerReady),
      all(not({ placed: 'pcieGpu' }), not(isSet(twoSeated)))),
    invariantReason: unplugGpuPower.reason, resetOnVacate: [twoSeated], cableApproach: [0, .030, .035], sources: pcieRefs },
  ...pciRows.flatMap((row): SlotDef[] => [
    { id: coverSlot(row), dropZone: { parts: ['case'] }, kind: 'pciCover', host: 'case', blockers: [removeGpu, glassBlock], removeBlockers: [glassBlock],
      removeRequires: isTurn(pciScrew(row), 0), removeBlockedReason: '先拧下这片挡片的螺丝', sources: coverRefs },
    { id: deskSlot(row), dropZone: 'desk', kind: 'pciCover', host: 'bench' },
  ]),
]

const seatNode = 'PIVOT_gpu.seat', latchNode = 'PIVOT_mb.pcieLatch'
const raised: Transform = { pos: [0, .010, 0] }, down: Transform = { pos: [0, 0, 0] }
const open: Transform = { rot: [{ axis: 'z', deg: -19 }] }, closed: Transform = { rot: [{ axis: 'z', deg: 0 }] }
const twoNode = 'PIVOT_pcieGpu.two'
const twoRaised: Transform = { pos: [0, .010, 0] } // PIVOT_pcieGpu.two.raisedMm
export const gpuPoses: PivotPoses[] = [
  { part: 'pcieGpu', node: twoNode, rules: [{ when: sixOnly, pose: twoRaised }, { when: all(), pose: down }] },
  { part: 'gpu', node: seatNode, rules: [{ when: cardSeated, pose: down }, { when: all(), pose: raised }] },
  { part: 'motherboard', node: latchNode, rules: [{ when: isSet(pcieLatch.closed), pose: closed }, { when: all(), pose: open }] },
]
export const gpuActions: ActionDef[] = [
  { id: 'pcieLatch.open', sound: 'click', host: 'motherboard', handle: 'HANDLE_mb.pcieLatch', label: '按下槽尾卡扣',
    blockers: [boardGlassBlock], requires: isSet(pcieLatch.closed), blockedReason: '槽尾卡扣已经打开',
    set: selectPosition(pcieLatch, 'open'), sources: gpuRefs },
  { id: 'pcieLatch.close', sound: 'click', host: 'motherboard', handle: 'HANDLE_mb.pcieLatch', label: '合上槽尾卡扣',
    blockers: [boardGlassBlock], requires: all(isSet(pcieLatch.open), not(inSlot)), blockedReason: '显卡插到底时卡扣会自动扣上',
    set: selectPosition(pcieLatch, 'closed'), sources: gpuRefs },
]
export const gpuGestures: GestureStage[] = []

// The model travels 10 mm. The longer pointer strokes keep each grip usable in the near-overhead board view.
const strokes: { stage: Omit<GestureStage, 'handle'>; set: ActionDef['set']; blockers: Blocker[] }[] = [
  { stage: { id: 'gpu.push', sound: 'snap', part: 'gpu', when: staged, axis: [0, -1, 0], distance: .45, dragOff: true,
      wrongHint: '托住显卡，垂直推到底', live: [{ node: seatNode, from: raised, to: down },
        { part: 'motherboard', node: latchNode, from: open, to: closed, range: [.65, 1] }] },
    set: { [gpuSeated]: true, ...selectPosition(pcieLatch, 'closed') }, blockers: [glassBlock, openBeforePress] },
  { stage: { id: 'gpu.reseat', sound: 'snap', part: 'gpu', when: all(cardSeated, isSet(pcieLatch.open)),
      axis: [0, -1, 0], distance: .45, wrongHint: '托住卡身，检查两端平齐，再垂直压到底。',
      live: [{ part: 'motherboard', node: latchNode, from: open, to: closed, range: [.65, 1] }] },
    set: selectPosition(pcieLatch, 'closed'), blockers: [boardGlassBlock] },
  { stage: { id: 'gpu.lift', part: 'gpu', when: cardSeated, axis: [0, 1, 0], distance: .30,
      wrongHint: '托住显卡，垂直向上提起', live: [{ node: seatNode, from: down, to: raised }] },
    set: { [gpuSeated]: false }, blockers: [displayConnected, unplugGpuPower, glassBlock, screwsHeld, latchHeld] },
]
for (const { stage, set, blockers } of strokes) {
  gpuGestures.push(...caseStroke(gpuActions, { ...stage, label: stage.wrongHint, sources: gpuRefs },
    gpuGrips, set, blockers, { blockedHints: true }))
}

for (const row of pciRows) {
  const id = pciScrew(row)
  const screw = screwTurns({ id, piece: id, part: 'case', ...caseModel.pciScrew,
    mounted: any({ occupied: coverSlot(row) }, cardSeated), blockers: [glassBlock], label: '用 PH2 转动 PCI 挡板螺丝',
    reason: '先放回这片 PCI 挡片，或把显卡垂直推到底', sources: coverRefs })
  gpuActions.push(...screw.actions)
  gpuGestures.push(...screw.strokes.map(({ stage }) => ({ ...stage, turnRadiusPx: 50 })))
  gpuPoses.push({ part: 'case', node: screw.node, rules: [
    { when: isSet(screw.flags[0]), pose: screw.pose(0) }, { when: isSet(screw.flags[1]), pose: screw.pose(1) },
    { when: all(), pose: screw.pose(2) },
  ] })
}

export const loosenPciScrews = pciRows.flatMap(row => turns(pciScrew(row), 1, 0))
export const tightenPciScrews = pciRows.flatMap(row => turns(pciScrew(row), 1, 2))
export const seatGpu = [put('gpu', gpuSlot), doAction('gpu.push')]
export const connectGpuPower = [put('pcieGpu', 'gpu.pcie8')]

export function coverScrewInstructions(coolerSlots: number) {
  return `本卡挡板占两个槽口，散热器厚 ${coolerSlots} 槽。比对 PCIEX16_1 对应的挡片，确认相邻区域、线束和电源罩留有空间。用 PH2 拧下对应两片挡片的螺丝，留好备用。`
}

export const gpuSteps: StepDef[] = [
  { id: 's.pciScrews', shot: pciHeadsShot, title: '拧下 PCIEX16_1 对应的两片挡片螺丝', framing: 'case', after: ['s.atx24Mb'], turn: -1,
    body: coverScrewInstructions(2.5),
    certainty: 'hint', variantNote: '本机演练对应从机顶数第 2、3 片。螺纹按 #6-32 估算，两圈为演示行程。完全拧下时，动画把螺丝抬高停在原孔上方，方便稍后装回。',
    done: all(...pciRows.map(row => any(isTurn(pciScrew(row), 0), not({ occupied: coverSlot(row) })))),
    solution: loosenPciScrews, sources: coverRefs },
  { id: 's.pciCovers', title: '抽出两片挡片，放到桌上', framing: 'case', after: ['s.pciScrews'],
    body: '沿挡片长度方向提起挡片，使下舌脱出机尾定位缝。逐片拖到桌面的两个落点。',
    certainty: 'hint', done: all(...pciRows.map(row => ({ occupied: deskSlot(row) }))),
    solution: pciRows.map(row => put(cover(row), deskSlot(row))), sources: coverRefs },
  { id: 's.gpuSeat', shot: { kind: 'board', anchor: 'mb.pcie16_1', offset: [.04975, .00805, -.03], lens: { span: .32, polar: inCasePolar, azimuth: inCaseAzimuth } }, title: '打开槽尾卡扣，把显卡对准插槽垂直推到底', framing: 'board', after: ['s.pciCovers'],
    body: '打开 PCIEX16_1 槽尾卡扣，让金手指缺口对准隔键，挡板下舌进入机尾与主板之间的缝。若折耳翘起、挡板顶住 PCB 或两端对不齐，先提起重对。托稳卡身，垂直均匀压到底，确认槽尾自动扣上。',
    variantNote: '误开卡扣后，断电拔线。托住卡身，检查两端，再垂直压到底，确认卡扣自动扣上。',
    done: all(cardSeated, isSet(pcieLatch.closed)), solution: seatGpu,
    guidedSolution: [{ when: all(cardSeated, isSet(pcieLatch.open)), action: doAction('gpu.reseat') },
      { when: all(not(cardSeated), isSet(pcieLatch.closed)), action: doAction('pcieLatch.open') }],
    sources: [...gpuRefs, { id: 'gpu.spec', note: '本卡的外形尺寸与散热器厚度' }] },
  { id: 's.gpuScrews', shot: pciHeadsShot, title: '用原来的两颗螺丝锁住显卡挡板', framing: 'case', after: ['s.gpuSeat'], turn: 1,
    body: '托住显卡，让挡板的两个折耳贴合机尾螺丝孔。用原来的两颗螺丝分别穿过折耳，顺时针拧紧。',
    variantNote: '拆卡前关机，电源拨 O，拔下市电和卡上的显示线。按下卡顶供电插头弹扣，握壳拔出。托住卡身，卸下两个固定螺丝，压开槽尾卡扣，垂直主板提起显卡。',
    done: all(cardSeated, ...pciRows.map(row => isTurn(pciScrew(row), 2))),
    solution: tightenPciScrews, sources: coverRefs },
]

// withIntelPlatform has already cloned the assembly and replaced the physical release button.
export function z790GpuInstructions(c: Content): Content {
  const slotName = '顶部加固长槽 PCIEX16(G5)'
  const release = '先断电，拔下显卡线缆，卸下机尾挡板螺丝。托住卡身，按 Q-Release 释放槽尾卡扣，再垂直取卡。'
  const slot = c.slots.find(s => s.id === gpuSlot)!
  slot.invariantReason = '先把显卡放入' + slotName
  for (const blocker of [...slot.removeBlockers!, ...c.actions.filter(a => ['gpu.lift', 'gpu.push'].includes(a.id)).flatMap(a => a.blockers!)]) {
    if ([latchHeld.reason, openBeforePress.reason].includes(blocker.reason)) {
      blocker.reason = blocker.reason === latchHeld.reason ? release : '先按 Q-Release 打开槽尾卡扣。'
      blocker.sources = [{ id: 'z790.qrelease' }]
    }
  }
  for (const stage of c.gestures.filter(g => g.id.startsWith('gpu.') && !g.action)) {
    if (stage.wrongHint === latchHeld.reason || stage.wrongHint === openBeforePress.reason) {
      stage.wrongHint = stage.wrongHint === latchHeld.reason ? release : '先按 Q-Release 打开槽尾卡扣。'
      stage.sources = [{ id: 'z790.qrelease' }]
    }
  }
  const covers = c.steps.find(s => s.id === 's.pciScrews')!
  covers.title = covers.title.replace('PCIEX16_1', slotName)
  covers.body = covers.body.replace('PCIEX16_1', slotName)
  covers.sources = [...covers.sources, { id: 'z790.board' }]
  for (const id of ['s.gpuSeat', 's.gpuScrews']) {
    const step = c.steps.find(s => s.id === id)!
    step.variantNote = release
    if (id === 's.gpuSeat') step.title = '按下 Q-Release，把显卡装入' + slotName
    else step.sources = [...step.sources, { id: 'z790.qrelease' }]
  }
  return c
}
