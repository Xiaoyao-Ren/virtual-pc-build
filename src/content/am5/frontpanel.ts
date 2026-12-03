import type { Action, Blocker, Cond, MistakeDef, PartDef, PivotPoses, Rotation, SlotDef, SourceRef, StepDef, Vec3 } from '../../engine/types'
import { boardGlassBlock, boardInCase } from './case-access'
import { boardPhase, isSet } from './flags'

const always: Cond = { all: [] }
const north = { id: 'fractal.north', note: '第 14 页顶部 I/O 五根接线，第 15 页安装显卡' }
const panel = { id: 'asus.panel', note: '1-6 页第 16 项，PANEL 的元件面针位图' }
const polarity = { id: 'antec.panelPolarity', note: '第 17 页 §3.3，开关无极性，LED 有极性' }
const switchRefs = [north, panel, polarity, { id: 'fractal.powerSwitch', note: '主板灯亮一栏，第 2 项' }]
const ledRefs = [north, panel, polarity]
const usb3Refs = [north, { id: 'asus.frontUsb', note: '1-4 页第 9 项，U32G1_89' }, { id: 'intel.frontUsb3' }]
const usbcRefs = [north, { id: 'asus.frontUsb', note: '1-4 页第 8 项，U32_C10' }, { id: 'usbif.keyA' }]
const audioRefs = [north, { id: 'asus.panel', note: '1-6 页第 15 项，AAFP 的第 8 位缺针' }]

type CaseTether = NonNullable<PartDef['tether']>
function caseLead(outlet: string, routeRest: Vec3, diameterMm: number, panelApproach?: Vec3): CaseTether {
  // 850 mm is the teaching-model estimate documented in docs/content/reference-products.md.
  const tags = outlet.startsWith('usb') ? ['relief', 'clip', 'bend', 'inlet', 'exit']
    : ['relief', 'clip', 'inlet', 'exit', 'elbow', 'edge']
  const route: NonNullable<CaseTether['route']> = tags.map(tag => ({
    part: 'case', node: 'ROUTE_case.fp.' + outlet + '.' + tag, when: always,
  }))
  if (outlet === 'hda') route.push({ part: 'case', node: 'ROUTE_case.fp.hda.audio', when: { placed: 'fpHda' } })
  const approaches = panelApproach && Object.fromEntries(['pwr', 'pled', 'hdd', 'reset']
    .map(pair => ['mb.panel.' + pair, panelApproach]))
  // The switch can also be tried on the adjacent LED pins during fault diagnosis.
  if (approaches && outlet === 'pwr') approaches['mb.panel.pled'] = [.012, .040, .010]
  return { host: 'case', node: 'CABLE_case.fp.' + outlet, lengthMm: 850, diameterMm, routeRest, approaches, route }
}

export const frontPanelParts: PartDef[] = [
  { id: 'fpPwr', kind: 'fpPwr', name: '开机键线', model: 'fp_2pin', slotKinds: ['panel2'],
    grips: ['HANDLE_fp2pin.body'], rotations: [0, 180], tether: caseLead('pwr', [-.007, -.0052, .021], 2.2, [.005, .024, .004]) },
  { id: 'fpPled', kind: 'fpPled', name: '电源灯线', model: 'fp_2pin', slotKinds: ['panel2'],
    grips: ['HANDLE_fp2pin.body'], rotations: [0, 180], tether: caseLead('pled', [-.014, -.0052, .021], 2.2, [0, .020, -.007]) },
  { id: 'fpUsb3', kind: 'fpUsb3', name: 'USB 3.0 线', model: 'fp_usb3', slotKinds: ['usb3'],
    grips: ['HANDLE_fpUsb3.body'], autoAlign: true, rotations: [0], tether: caseLead('usb3', [.071, .013, .038], 5.8) },
  { id: 'fpUsbc', kind: 'fpUsbc', name: 'USB-C 线', model: 'fp_usbc', slotKinds: ['usbc'],
    grips: ['HANDLE_fpUsbc.body'], autoAlign: true, rotations: [0], tether: caseLead('usbc', [.023, .012, .041], 4.5) },
  { id: 'fpHda', kind: 'fpHda', name: 'HD Audio 线', model: 'fp_hda', slotKinds: ['hda'],
    grips: ['HANDLE_fpHda.body'], autoAlign: true, rotations: [0], tether: caseLead('hda', [-.063, -.0039, .021], 3.6) },
]

// The two housings share a GLB. Its default silk is POWER SW.
export const frontPanelPoses: PivotPoses[] = ['Pwr', 'Pled'].map(legend => ({
  part: 'fpPled', node: 'PIVOT_fp2pin.legend' + legend, rules: [{ when: always, pose: { visible: legend === 'Pled' } }],
}))

export const unplugFrontPanel: Blocker = {
  when: { any: frontPanelParts.map(part => ({ placed: part.id })) },
  reason: '先拔下前面板线', certainty: 'hint', sources: [north],
}
export const frontPanelReady: Cond = { all: [boardInCase, isSet(boardPhase.seated)] }
const access = { host: 'motherboard', requires: frontPanelReady, invariant: frontPanelReady, blockedReason: '本演练只绘制了主板入箱落平后的前面板走线。',
  invariantReason: unplugFrontPanel.reason, blockers: [boardGlassBlock], removeBlockers: [boardGlassBlock] }
const usbApproach: Vec3 = [0, .025, 0]
export const frontPanelSlots: SlotDef[] = [
  ...['pwr', 'pled', 'reset', 'hdd'].map((pair): SlotDef => ({
    ...access, id: 'mb.panel.' + pair, kind: 'panel2', cableApproach: [0, .025, 0],
    marker: { center: [0, 0, 0], size: [.0049, .0024] }, sources: [panel],
  })),
  { ...access, id: 'mb.usb3', kind: 'usb3', marker: { center: [0, .00505, 0], size: [.02265, .007] },
    cableApproach: usbApproach, sources: usb3Refs },
  { ...access, id: 'mb.usbc', kind: 'usbc', marker: { center: [0, .00665, 0], size: [.0131, .00555] },
    cableApproach: [0, .053, 0], sources: usbcRefs },
  { ...access, id: 'mb.aafp', kind: 'hda', marker: { center: [0, 0, 0], size: [.0127, .00508] },
    cableApproach: [0, .025, 0], sources: audioRefs },
]

function connect(part: string, slot: string, rotation: Rotation = 0): Action {
  return { type: 'place', part, slot, rotation }
}

function step(part: string, slot: string, title: string, body: string, sources: SourceRef[], rotation?: Rotation): StepDef {
  return { id: 's.' + part, title, body, variantNote: '这根线也可以在装卡前接。', certainty: 'hint', after: ['s.pcieGpu'],
    framing: 'board', done: { placed: part, in: slot, rotation }, solution: [connect(part, slot)],
    guidedSolution: rotation === undefined ? undefined : [{
      when: { all: [{ placed: part, in: slot }, { not: { placed: part, in: slot, rotation } }] },
      action: { type: 'remove', part },
    }], sources }
}

export const frontPanelSteps = [
  step('fpPwr', 'mb.panel.pwr', '把开机键线接到 PANEL 的 6、8 针',
    '从电源罩开口旁拿起 POWER SW。在主板 PANEL 上找到第 6 针 PWRBTN# 和第 8 针 GND，对准两针插入。开关线两个方向都能用。', switchRefs),
  step('fpPled', 'mb.panel.pled', '把电源灯线按正负接到 PANEL 的 2、4 针',
    '拿起电源灯线，将标有 + 的一端对准特写画面下排的 2 号 PLED+，另一端对准 4 号 PLED−。拖动时按 R 可将插头掉头。这台 North 机箱的线接好后，板上的 RESET 和 HDD_LED 针位留空。', ledRefs, 0),
  step('fpUsb3', 'mb.usb3', '把前置 USB 3.0 线接到 U32G1_89',
    '从靠近 U32G1_89 的走线孔旁拿起宽的 19 针头。封孔对缺针、凸键对护框开槽，两处都对上再垂直压入。对不齐就停手，重新定向。', usb3Refs),
  step('fpUsbc', 'mb.usbc', '把前置 USB-C 线接到 U32_C10',
    '认准 U32_C10 丝印，将机内 Key-A 插头的单倒角对准插座倒角，垂直插入。对不齐就停手，勿照外部 USB-C 的用法翻面硬插。', usbcRefs),
  step('fpHda', 'mb.aafp', '把 HD Audio 线接到 AAFP',
    '从电源罩开口旁拿起 HD Audio 线，把封孔对准 AAFP 缺少的第 8 针。握住外壳垂直压入，接通机箱耳机和麦克风。', audioRefs),
]

export const wrongPair = (part: string, slot: string): Cond => ({ all: [{ placed: part }, { not: { placed: part, in: slot } }] })
export const frontPanelMistakes: MistakeDef[] = [
  { id: 'fp.pwrWrongPins', when: wrongPair('fpPwr', 'mb.panel.pwr'), certainty: 'confirmed', sources: switchRefs,
    hint: '开机键要插在 PANEL 的 6、8 针（PWRBTN# 和 GND）上，不然按机箱开机键没有反应。',
    demo: { base: 's.fpPwr', actions: [connect('fpPwr', 'mb.panel.reset')] } },
  { id: 'fp.pledReversed', when: { placed: 'fpPled', in: 'mb.panel.pled', rotation: 180 }, certainty: 'confirmed', sources: ledRefs,
    hint: '电源灯分正负，接反时该亮不亮。把插头掉个头。', demo: { base: 's.fpPled', actions: [connect('fpPled', 'mb.panel.pled', 180)] } },
  { id: 'fp.pledWrongPins', when: wrongPair('fpPled', 'mb.panel.pled'), certainty: 'hint', sources: ledRefs,
    hint: 'PLED 接在了其他针位。接到 HDD_LED 时，灯可能随存储活动变化。断电后按 2 正、4 负接回。', demo: { base: 's.fpPled', actions: [connect('fpPled', 'mb.panel.hdd')] } },
]
