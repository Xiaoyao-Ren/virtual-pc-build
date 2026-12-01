import type { ActionDef, BuildState, Cond, Content, PartDef, Placement, PivotPoses, SlotDef, StepDef } from '../../engine/types'
import { rearCableShot } from './shots'
import { boardInCase } from './case-access'
import { holds } from './holds'
import { boardPhase, gpuSlot, isSet } from './flags'

export const acReady: Cond = { all: [isSet('power.ac'), isSet('power.switch')] }
export const boardAtx: Cond = { placed: 'atx24Mb', in: 'mb.atxPwr' }
export const psu18: Cond = { placed: 'atx24Psu', in: 'psu.mb18' }
export const psu10: Cond = { placed: 'atx10', in: 'psu.mb10' }
export const powerSwitch: Cond = { placed: 'fpPwr', in: 'mb.panel.pwr' }
const breaks = [
  { ready: isSet('power.ac'), message: '交流电源线未接。' },
  { ready: isSet('power.switch'), message: '电源翘板在 O。' },
  { ready: boardAtx, message: '主板 24 针未接。' },
  { ready: psu18, message: '电源端 18 针未接。' },
  { ready: psu10, message: '电源端 10 针未接。' },
  { ready: powerSwitch, message: '开机键线未接到 PWR 两针。' },
]
export const bootChain: Cond = { all: breaks.map(row => row.ready) }

export function acPlugAt(build: BuildState): 'outlet' | 'psu.ac' {
  return build.flags['power.ac'] ? 'psu.ac' : 'outlet'
}

export function hdmiPlugAt(build: BuildState): 'monitor' | 'gpu.hdmi' | 'mb.hdmi' {
  if (build.flags['display.gpu']) return 'gpu.hdmi'
  return build.flags['display.board'] ? 'mb.hdmi' : 'monitor'
}

// External plugs have no placement kinds. Only their five cable-head commands can move them.
export function modelPlacement(build: BuildState, part: string): Placement | undefined {
  if (part === 'acPlug') {
    const slot = acPlugAt(build)
    return slot === 'outlet' ? undefined : { slot, rotation: 0 }
  }
  if (part === 'hdmiPlug') {
    const slot = hdmiPlugAt(build)
    return slot === 'monitor' ? undefined : { slot, rotation: 0 }
  }
  return build.placements[part]
}

const always: Cond = { all: [] }
const desk: Cond = { placed: 'psu', in: 'bench.psuDesk' }
const route = (name: string, when: Cond = always) => ({ part: 'bench', node: 'ROUTE_' + name, when })

export const powerParts: PartDef[] = [
  { id: 'outlet', kind: 'outlet', name: '交流插座', model: 'ac_outlet', fixed: true, benchAnchor: 'ANCHOR_outlet', slotKinds: [] },
  { id: 'monitor', kind: 'monitor', name: '显示器', model: 'monitor', fixed: true, benchAnchor: 'ANCHOR_monitor', slotKinds: [] },
  { id: 'acPlug', kind: 'c13', name: '交流电源线', model: 'ac_plug_c13', slotKinds: [], grips: ['HANDLE_plug.body'], autoAlign: true,
    tether: { host: 'outlet', node: 'CABLE_outlet.out', lengthMm: 1800, diameterMm: 8, departureMm: 24,
      route: [route('ac.wall'), route('ac.deskSide', desk), route('ac.deskFace', desk)], routeRest: [.035, 0, .056] } },
  { id: 'hdmiPlug', kind: 'hdmi', name: 'HDMI 线', model: 'hdmi_plug', slotKinds: [], grips: ['HANDLE_plug.body'], autoAlign: true,
    tether: { host: 'monitor', node: 'CABLE_monitor.hdmi', lengthMm: 3000, diameterMm: 6, departureMm: 34,
      route: [route('hdmi.boot'), route('hdmi.deskEdge'), route('hdmi.rear')], routeRest: [.028, 0, .065] } },
]
export const powerSlots: SlotDef[] = [
  { id: 'psu.ac', host: 'psu', kind: 'iecInlet', matingFace: [.014, .025], cableApproach: [0, .055, 0] },
  { id: 'gpu.hdmi', host: 'gpu', kind: 'hdmiOutput', matingFace: [.0135, .0044], cableApproach: [0, .06, 0] },
  { id: 'mb.hdmi', host: 'motherboard', kind: 'hdmiOutput', matingFace: [.0135, .0044], cableApproach: [0, .06, 0] },
]
export const rockerPose: PivotPoses = { part: 'psu', node: 'PIVOT_psu.rocker', rules: [
  { when: isSet('power.switch'), pose: { rot: [{ axis: 'z', deg: -16 }] } }, // Exported O (+8°) to I (−8°).
  { when: always, pose: {} },
] }

const supplyRefs = [{ id: 'corsair.rmx' }, { id: 'corsair.rocker' }, { id: 'fractal.powerSwitch', note: '主板灯不亮一栏，第 2 项检查翘板' }]
const displayRefs = [{ id: 'asus.dualSpec', note: '显卡视频输出接口' }, { id: 'asus.dualIo' }, { id: 'intel.build', note: '步骤 5，箱外测试时连接显示器' }]
const off = { 'power.on': false, 'power.attempt': false }

export const powerActions: ActionDef[] = [
  { id: 'power.acIn', label: '接上电源线', host: 'psu', cableHead: { part: 'acPlug', target: 'psu.ac' },
    set: { 'power.ac': true }, sources: supplyRefs,
    requires: { not: { any: holds.map(hold => hold.when) } }, blockedReason: '先松开手上的零件',
    setWhen: [{ when: { flag: 'power.ac', is: false }, set: { 'power.attempt': false } }] },
  { id: 'power.acOut', label: '拔下电源线', host: 'psu', cableHead: { part: 'acPlug', target: null },
    set: { 'power.ac': false, ...off }, sources: supplyRefs },
  { id: 'power.switchOn', sound: 'rocker', label: '拨到 I', host: 'psu', handle: 'HANDLE_psu.rocker.on',
    set: { 'power.switch': true }, sources: supplyRefs,
    setWhen: [{ when: { flag: 'power.switch', is: false }, set: { 'power.attempt': false } }] },
  { id: 'power.switchOff', sound: 'rocker', label: '拨到 O', host: 'psu', handle: 'HANDLE_psu.rocker.off',
    set: { 'power.switch': false, ...off }, sources: supplyRefs },
  { id: 'power.button', sound: 'button', label: '按开机键', host: 'case', handle: 'HANDLE_case.powerButton',
    set: { 'power.attempt': true }, sources: [{ id: 'asus.panel' }, { id: 'fractal.powerSwitch' }, { id: 'acpi.powerButton' }],
    setWhen: [
      { when: bootChain, set: { 'power.on': true } },
    ] },
  { id: 'display.toGpu', label: 'HDMI 接显卡', host: 'gpu', cableHead: { part: 'hdmiPlug', target: 'gpu.hdmi' },
    set: { 'display.gpu': true, 'display.board': false }, sources: displayRefs,
    requires: { placed: 'gpu', in: gpuSlot }, blockedReason: '本演练先装好显卡，再把显示线接到显卡挡板。' },
  { id: 'display.toBoard', label: 'HDMI 接主板', host: 'motherboard', cableHead: { part: 'hdmiPlug', target: 'mb.hdmi' },
    set: { 'display.gpu': false, 'display.board': true }, sources: [{ id: 'asus.boardSpec', note: '主板后置 HDMI 和 DisplayPort 输出' }],
    requires: { all: [boardInCase, isSet(boardPhase.seated)] }, blockedReason: '本演练只绘制了主板入箱落平后的 HDMI 走线。' },
  { id: 'display.off', label: '拔下 HDMI', host: 'case', cableHead: { part: 'hdmiPlug', target: null },
    set: { 'display.gpu': false, 'display.board': false }, sources: displayRefs },
]

export const firstBootSteps: StepDef[] = [
  { id: 's.hdmi', shot: rearCableShot('hdmiPlug', 'gpu.hdmi', .35, .50), after: ['s.glassOn'], title: '本次用独显首启，把 HDMI 接到显卡挡板', framing: 'power',
    body: '本演练按 3281 固件默认优先独显，固件设置可以改变。把显示器的 HDMI 线接到显卡挡板上的 HDMI 口，核对显示器输入源和主显示设置。',
    solution: [{ type: 'do', action: 'display.toGpu' }], done: isSet('display.gpu'), certainty: 'hint',
    sources: [{ id: 'asus.dualSpec' }, { id: 'asus.bios3281' }, { id: 'asus.biosList' }, { id: 'asus.multiDisplay' }] },
  { id: 's.acIn', shot: rearCableShot('acPlug', 'psu.ac', .42, .65), after: ['s.hdmi'], title: '先确认电源开关在 O，再插上电源线', framing: 'power',
    body: '翘板在 I 时，请先拨回 O，再插牢机尾电源线，随后拨 I。本演练里，电源线的另一端已经接在墙上插座。',
    guidedSolution: [{ when: { all: [isSet('power.switch'), { not: isSet('power.ac') }] },
      action: { type: 'do', action: 'power.switchOff' }, framing: 'powerRear',
      shot: { kind: 'powerRear', anchor: 'psu:HANDLE_psu.rocker.off', offset: [0, 0, 0], lens: { span: .12, polar: Math.PI * .48, azimuth: -Math.PI / 2 } } }],
    solution: [{ type: 'do', action: 'power.acIn' }], done: isSet('power.ac'), certainty: 'confirmed',
    sources: [{ id: 'asus.firstBoot' }, ...supplyRefs] },
  { id: 's.psuOn', after: ['s.acIn'], title: '把电源背面的开关拨到 I', framing: 'powerRear',
    body: '找到电源线接口旁的翘板，按下标有 I 的一端。',
    solution: [{ type: 'do', action: 'power.switchOn' }], done: isSet('power.switch'), certainty: 'confirmed', sources: supplyRefs },
  { id: 's.pressPower', after: ['s.psuOn'], title: '按机箱顶部的开机键', framing: 'powerTop',
    shot: { kind: 'powerTop', anchor: 'case:HANDLE_case.powerButton', offset: [0, 0, .055],
      lens: { span: .150, polar: 1.14, azimuth: Math.PI } },
    body: '按一下机箱顶部的圆形开机键，观察同排 USB-C 外侧的电源指示条和开机自检结果。',
    solution: [{ type: 'do', action: 'power.button' }], done: isSet('power.on'), certainty: 'confirmed',
    sources: [{ id: 'asus.firstBoot' }, { id: 'fractal.north', note: '第 14 页，顶部开机键与电源灯' }, { id: 'fractal.northTop' }] },
]

export const power: NonNullable<Content['power']> = {
  bootChain, breaks, completeBefore: 's.acIn',
  lockout: { when: isSet('power.ac'), reason: '先拔下电源线，再装拆机箱里的零件。',
    certainty: 'confirmed', sources: [{ id: 'asus.precautions', note: '1-1 页' }] },
  allowedActions: powerActions.map(action => action.id),
}
