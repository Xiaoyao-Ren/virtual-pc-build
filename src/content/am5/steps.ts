import { motherboardScrewsShot, psuTransferShot, frameScrewsShot, glassRearShot, glassScrewsShot, m2FlippedShot, m2LatchShot, m2ScrewsShot, boardTransferShot, glassTransferShot } from './shots'
import { guide, supportGuide } from './board-rework'
import { firstBootSteps } from './power'
import { clearCpuFan, fanSteps } from './fans'
import { frontPanelSteps } from './frontpanel'
import { cardSeated, connectGpuPower, gpuSteps } from './gpu'
import { all, alternating, any, barId, barRefs, barSlot, barsOn, barsTight, bothClips, directionRefs, doAction, fanRefs,
  fanSeated, fanSlot, filmRefs, headerRefs, headerSlot, hookRefs, hooksLoose, hooksOff, not, pasteRefs, put, spacersPlaced,
  spacersSlot, towerLiftHint, springRefs, springsAt, technique, towerDesk, towerSeated, towerSlot, turns } from './cooler'
import { boardGlassBlock, boardInCase, boardPhase, boardRefs, locatorRefs, factorySupports, boardScrew, boardScrewsTight, glassOnCase, glassPhase, panelRefs, standoffTool, thumbScrews, thumbsLoose } from './case'
import { bracketScrew, clip, ends, film, hookId, hookScrew, paste, sides, twoSeated } from './flags'
import { bothLoose, bothTight, hasSsd, latched, m2Do, m2Film, m2LatchOpen, m2Manual, m2Ssd, onBoard, onDesk, turnScrews } from './m2'
import { bracketOnPsu, psuFrameFixed, psuLocked, psuOrientationRefs, psuPhase, psuRefs, psuScrewIds, psuScrewRefs,
  psuThumbIds, psuThumbsLoose, psuThumbsTight } from './psu'
import { atxPreconnected, atxRefs, epsRefs, pcieRefs, psuInserted, sixOnly, splitOrder, modularSockets } from './cables'
import type { StepDef } from '../../engine/types'
import { openDimmLatches } from './dimm-interactions'
import { openLeverSequence } from './actions'
import { coverStored, isSet, latchOpen, lever, leverHalfOpen, seatFlag, m2PadSlot, m2Slot, plate, type DimmName } from './flags'
import { cpuPlaced, cpuSlot, dimmSlot, seated } from './slots'

const prepare = '关机，关闭电源并拔下电源线。'
const staticPrecaution = '拿零件前先做好防静电措施，例如佩戴正确接地的防静电腕带。握住零件边缘操作。'
const socketRepairNote = '返修时没有塑料盖，仍按相同方法锁紧。载板倾角与压平过程为动画示意。'
const ramVariant = '内存槽有单端和双端活动卡扣。本板只有靠板顶的一端可拨，另一端是固定导槽。断电拔线后拨开活动卡扣，握住内存两端边缘，沿垂直主板的方向直直取出。'
const ramTechnique = '两手拇指同时均匀下压，活动卡扣自动合上后，立即检查这根内存的两端都已到底、上沿平正。'
const ramInstructions = '打开活动卡扣，握住内存两端边缘，将金手指缺口对准槽内凸起，垂直放入。' + ramTechnique
const ramCheck = '缺口对不上、内存偏斜或阻力异常就停手，复查方向和内存代际。本板用台式 DDR5，DDR4 不能装入。'
const frameRemoved = { placed: 'psuBracket', in: ['bench.bracketDesk', 'psu.bracket'] }
const missingBoardPowerAtPsu = any({ not: { placed: 'epsPsu' } }, { not: atxPreconnected })
const connectedHeads = { atx24Mb: '主板 24 针头', epsCpu: '主板 EPS 供电头', pcieGpu: '显卡 6+2 针头' }
export const withdrawForCable: NonNullable<StepDef['guidedSolution']> = [
  ...Object.entries(connectedHeads).map(([part, name]) => ({
    when: all(psuInserted, { placed: part }), action: { type: 'remove' as const, part },
    body: '先断电拔线。按住弹扣，握壳拔下' + name + '。',
  })),
  ...psuThumbIds.flatMap(id => [2, 1].map(level => ({
    when: all(psuInserted, isSet(id + '.turn' + level)), action: doAction(id + '.to' + (level - 1)), turn: -1 as const, body: '托住电源，逆时针拧松转接框的手拧螺丝。',
  }))),
  { when: psuInserted, action: doAction('case.psu.pull'), body: '托住电源，向机尾抽回仓口，露出模组插座。' },
]

// A seated card with its PSU cable missing needs the same repair whichever part is unplugged or loosened first.
const pcieRepair = all(cardSeated, { not: { placed: 'pciePsu' } })

export function modularGuide(part: string, preferred: string, sockets = modularSockets) {
  return [...withdrawForCable, ...[preferred, ...sockets.filter(id => id !== preferred)].map(slot =>
    guide(all(not(psuInserted), not({ occupied: slot })), put(part, slot), 'case'))]
}

export function moveDimm(from: DimmName, destinations: DimmName[]) {
  const source = dimmSlot(from)
  const lift = isSet(latchOpen(from))
  return destinations.flatMap(to => {
    const destination = dimmSlot(to)
    const available = all({ occupied: source }, not({ occupied: destination }))
    return [
      guide(all(available, not(lift), isSet(seatFlag(from, 'a'))), doAction('latch.' + from + '.open.eject')),
      guide(all(available, not(lift), not(isSet(seatFlag(from, 'a')))), doAction('latch.' + from + '.open')),
      guide(all(available, lift, not(isSet(latchOpen(to)))), doAction('latch.' + to + '.open')),
      ...['ram1', 'ram2'].map(part => ({
        ...guide(all(available, lift, isSet(latchOpen(to)), { placed: part, in: source }), put(part, destination)),
        body: '握住内存两端，垂直主板直直取出。对准 ' + to + ' 槽的缺口，垂直放入。',
      })),
    ]
  })
}

function ramStep(id: string, name: DimmName, part: string, guidance: Pick<StepDef, 'body' | 'variantNote' | 'sources'>): StepDef {
  const slot = dimmSlot(name)
  const bothInUse = all({ placed: 'ram1' }, { placed: 'ram2' })
  const installHere = any({ occupied: slot }, not(bothInUse))
  return {
    id, title: `把内存装到 ${name} 槽`, body: guidance.body, after: [],
    done: { all: [{ occupied: slot }, seated(name)] },
    solution: [
      ...openDimmLatches(name), { type: 'place', part, slot, rotation: 0 },
      { type: 'do', action: `dimm.${name}.press` },
    ],
    guidedSolution: [
      { when: all(not(isSet(latchOpen(name))), installHere), action: doAction('latch.' + name + '.open') },
      ...[part, part === 'ram1' ? 'ram2' : 'ram1'].map(id => ({
        when: all({ not: { occupied: slot } }, { not: { placed: id } }, ...(id === part ? [] : [{ placed: part }])), action: put(id, slot),
      })),
      ...(['A1', 'B1'] as const).flatMap(from => moveDimm(from, [name]).map(row => ({
        ...row, when: all(bothInUse, ...(from === 'B1' ? [not({ occupied: dimmSlot('A1') })] : []), row.when),
      }))),
      { when: installHere, action: doAction('dimm.' + name + '.press') },
    ],
    variantNote: [staticPrecaution, ramCheck, ramVariant, guidance.variantNote].filter(Boolean).join(' '),
    sources: [
      { id: 'asus.ramSlots' }, { id: 'asus.ramSeat' }, { id: 'asus.ramFAQ' },
      { id: 'asus.ledFAQ', note: 'B 节第 1 项，图示完全插入与未到位的区别' },
      { id: 'community.hardwareTea.ram' },
      ...guidance.sources,
    ],
  }
}

const coolerSequence: Omit<StepDef, 'after'>[] = [
  { id: 's.coolerHookScrews', title: '拧松原装挂钩座的四颗螺丝', turn: -1,
    body: '关机断电并拔下电源线，找到 CPU 两侧的黑色塑料挂钩座。用十字螺丝刀逆时针拧松两座的四颗螺丝，银色载板旁的螺钉留在原位。',
    variantNote: staticPrecaution + '本演练每颗转两圈。',
    done: hooksLoose, solution: ends.flatMap(end => sides.flatMap(side => turns(hookScrew(end, side), 1, 0))), sources: [...hookRefs, { id: 'asus.precautions' }] },
  { id: 's.coolerHooks', title: '提起两条塑料挂钩座', body: '抓住黑色塑料座向上提，将两条挂钩座和螺丝收到桌面。背板留在主板背面，不要拆，新的支架螺丝也要拧进这块背板。',
    done: hooksOff, solution: ends.map(end => doAction(hookId(end) + '.lift')), sources: [...hookRefs, ...barRefs] },
  { id: 's.coolerSpacers', title: '对准四个安装孔放红色胶柱', body: '取配件 H，将四个红色胶柱分别放在 CPU 四角的背板安装孔上。装机台里，拖动「红色胶柱 ×4」到任意一个孔，即可让四个一起就位。',
    done: spacersPlaced, solution: [put('coolerSpacers', spacersSlot)], sources: barRefs },
  { id: 's.coolerBrackets', title: '放好内存侧和后置接口侧的支架', body: '两条 D 支架分放 CPU 两侧，长边平行内存槽，中央螺柱朝上、弯耳朝内。将每端最外缘的开口对准红色 H 胶柱和背板孔。',
    variantNote: '这里使用 BA120 SE 的 AM5 扣具。其他散热器的垫柱、支架和摆放方向请按随盒说明书核对。',
    done: barsOn, solution: sides.map(side => put(barId(side), barSlot(side))), sources: [...barRefs, ...directionRefs] },
  { id: 's.coolerBracketScrews', title: '固定两条金属支架', turn: 1,
    body: '把四颗 F 螺丝穿过 D 支架最外缘开口和 H 胶柱，顺时针拧进背板。四处不能自然对齐时先复查孔位和支架朝向，勿用螺丝硬拉。拧到支架固定即可。',
    done: barsTight, solution: sides.flatMap(side => ends.flatMap(end => turns(bracketScrew(side, end), 1, 2))), sources: [...barRefs, technique] },
  { id: 's.coolerPaste', title: '在 CPU 顶盖中心画细 X', certainty: 'hint',
    body: '拿起 TF4 硅脂管，把管口拖到 CPU 顶盖中心附近，按箭头沿一条对角线划过。回到顶盖，再沿另一条对角线画第二笔。中心小 X 是本教程采用的手法。',
    variantNote: '重装时：断电拆扇，交替松开两颗弹簧螺丝。' + towerLiftHint + '用异丙醇和无绒布分别擦净顶盖与底座，待两面干燥再涂新膏。本演练的一次往返手势代表两面均已清洁。',
    rework: ['cooler.paste.wipe'], done: isSet(paste.x), solution: [doAction('cooler.paste.stroke1'), doAction('cooler.paste.x')], sources: [...pasteRefs, ...springRefs, ...fanRefs, technique, { id: 'amd.tim' }] },
  { id: 's.coolerFilm', shot: { kind: 'board', when: { not: towerSeated }, anchor: towerDesk, offset: [0, .075, 0], lens: { span: .185, polar: .24, azimuth: .57 } }, title: '把塔体底座朝上放到桌面，揭膜', body: '从托盘拿出塔体，拖到桌面标记处，让金属底座朝上。按住保护膜翘起的一角，沿底座把整张膜揭净。',
    done: { flag: film, is: false }, solution: [put('cooler', towerDesk), doAction('cooler.film.peel')], sources: filmRefs },
  { id: 's.coolerTower', shot: { kind: 'board', narrow: true, anchor: towerDesk, secondAnchor: towerSlot,
    offset: [0, .06, 0], lens: { span: .225, polar: .25, azimuth: -1.08 } }, title: '将塔体底座落到 CPU 上', body: '让塔顶长方块朝后置 I/O，两枚小方块朝内存，鳍片向后置 I/O 偏移。两颗弹簧螺丝对准支架螺柱，再落下底座。拖动时按 R 可转半圈。',
    done: towerSeated, solution: [put('cooler', towerSlot)], sources: [...springRefs, ...directionRefs] },
  { id: 's.coolerSprings', shot: { kind: 'board', anchor: 'mb.cooler.tower', offset: [-.006, .050325, .0015], lens: { span: .235, polar: .07, azimuth: 0 } }, title: '交替拧紧两侧弹簧螺丝', turn: 1, certainty: 'hint',
    body: '轻压螺丝，让两侧先咬合，再用十字螺丝刀顺时针交替拧紧。教程手法是每边约两圈就换边，让塔体平稳压下。装机台每侧四圈代表整个行程，真机按说明书固定。',
    done: all(towerSeated, springsAt(4)), solution: alternating(true), sources: [...springRefs, technique] },
  { id: 's.coolerFan', title: '将风扇放到塔体内存侧', body: '让敞开的扇叶面朝内存，背面支撑筋朝鳍片。气流应从内存一侧穿过塔体，吹向后置 I/O。按 R 可以将手上的风扇翻面。',
    variantNote: '本演练按折页所示，在内存侧装风扇。', done: fanSeated, solution: [put('coolerFan', fanSlot)],
    sources: [...fanRefs, { id: 'thermalright.tlc12c' }, technique] },
  { id: 's.coolerClips', title: '扣好风扇两侧的钢丝扣', body: '每根 K 钢丝扣的两端挂入风扇同一侧的上下角孔，本演练已预挂。风扇贴好后，将两侧钢扣的中段折弯分别拉进鳍片侧槽。确认两边都已卡牢。',
    done: all(fanSeated, bothClips), solution: sides.map(side => doAction(clip(side) + '.close')), sources: fanRefs },
  { id: 's.coolerPlug', title: '接上 CPU_FAN 四针风扇线', body: '若 CPU_FAN 被机箱扇占用，先将那根线移到空闲 CHA_FAN。认准内存旁的 CPU_FAN 丝印，将主扇插头导槽对准舌片压入。相邻的两座中，CPU_FAN 比 CPU_OPT 更靠主板顶边。',
    deferWhen: boardGlassBlock.when,
    variantNote: '拆风扇时先拔插头，再松开两侧钢扣。本演练按估算的 300 mm 线长限制拖动范围。',
    guidedSolution: clearCpuFan, done: { placed: 'coolerFanPlug', in: headerSlot('CPU_FAN') }, solution: [put('coolerFanPlug', headerSlot('CPU_FAN'))], sources: headerRefs },
]

export const coolerSteps = coolerSequence.map((step, i) => ({
  ...step, after: [i ? coolerSequence[i - 1].id : 's.storeCover'],
}))

const glassParked = { placed: 'glassPanel', in: 'bench.glassDesk' }
const glassRef = [{ id: 'asus.firstBoot' }, ...panelRefs, { id: 'corsair.glass' }]
function glassTurns(tighten: boolean) {
  return thumbScrews.flatMap(id => {
    const start = tighten ? 0 : 2, end = tighten ? 2 : 0
    return [
      { when: isSet(id + '.turn' + start), action: doAction(id + '.to1') },
      { when: { not: isSet(id + '.turn' + end) }, action: doAction(id + '.to' + end) },
    ]
  })
}
const openGlass = [
  { when: isSet(glassPhase.closed), action: doAction('case.glass.slide') },
  { when: { not: isSet(glassPhase.tilted) }, action: doAction('case.glass.tilt') },
  { when: glassOnCase, action: put('glassPanel', 'bench.glassDesk'), shot: { ...glassTransferShot, when: undefined } },
]
const closeGlass = [
  { when: glassParked, action: put('glassPanel', 'case.side') },
  { when: isSet(glassPhase.tilted), action: doAction('case.glass.flatten') },
  { when: { not: isSet(glassPhase.closed) }, action: doAction('case.glass.close') },
  ...glassTurns(true),
]
export const steps: StepDef[] = [
  {
    id: 's.openLever', title: '把压杆从挂钩下拨出并抬起',
    body: prepare + '握住靠内存一侧的压杆末端，向主板轻压并向插槽外侧拨出挂钩。脱钩时一直握住末端，控制弹力，慢慢抬起。',
    variantNote: staticPrecaution,
    done: { any: [isSet(lever.open), cpuPlaced] }, after: [],
    guidedSolution: [
      { when: isSet(lever.pressed), action: doAction('lever.unhook') },
      { when: leverHalfOpen, action: doAction('lever.raise') },
      { when: isSet(lever.down), action: doAction('lever.tuck') },
    ], solution: openLeverSequence,
    sources: [{ id: 'asus.precautions' }, { id: 'asus.am5', note: 'AM5 步骤 1，释放时握住压杆' }, { id: 'asus.cpuOpen', note: '1-10 页，图 1、2A' }, { id: 'community.hardwareTea.cpu' }],
  },
  {
    id: 's.openPlate', title: '勾住下沿，翻开金属载板',
    body: '勾住靠压杆转轴的板边，让塑料保护盖随载板一起翻开，不要先用手抠。插槽针脚已露出，勿触碰。首次装好 CPU 并锁紧压杆时，保护盖会自动顶出。',
    done: { any: [isSet(plate.open), cpuPlaced] }, after: ['s.openLever'],
    solution: [{ type: 'do', action: 'plate.open' }],
    sources: [{ id: 'asus.cpuOpen', note: '1-10 页，图 2B 及页首保护盖示意' }, { id: 'asus.am5' }, { id: 'community.hardwareTea.cpu' }],
  },
  {
    id: 's.placeCpu', title: '对准豁口和三角，垂直放下 CPU',
    body: '检查插座有无歪针或异物，发现异常就停手。握住 CPU 边缘，将三角对三角、两处豁口对准凸起，从正上方轻放。目视确认四角平正，若一角翘起就垂直提起重对，切勿晃动、平推或按压。',
    variantNote: '更换处理器前，核对主板的 CPU 支持列表和最低 BIOS 版本。若安装正确但 CPU 灯持续亮，也要检查兼容性。',
    done: cpuPlaced, after: ['s.openPlate'],
    solution: [{ type: 'place', part: 'cpu', slot: cpuSlot, rotation: 0 }],
    sources: [{ id: 'amd.am5', note: '处理器安装图 3' }, { id: 'asus.precautions' },
      { id: 'asus.cpuLock', note: '1-11 页，图 3' }, { id: 'asus.am5', note: 'AM5 步骤 3' },
      { id: 'asus.ledFAQ', note: 'A 节第 2、3 项' }, { id: 'asus.rogHandling', note: '第 2 部分步骤 3–4，垂直轻放' }, { id: 'asus.minimalBoot', note: '第 2 项，处理器支持列表与 BIOS 版本' },
      { id: 'community.hardwareTea.cpu' }],
  },
  {
    id: 's.closePlate', title: '把载板轻放在 CPU 上',
    body: '确认 CPU 四角平正，轻合金属载板。检查前缘舌片对正压杆转轴的凸轮。',
    variantNote: socketRepairNote,
    done: { all: [cpuPlaced, { any: [isSet(plate.resting), isSet(plate.flat)] }] }, after: ['s.placeCpu'],
    solution: [{ type: 'do', action: 'plate.closeOnCpu' }],
    sources: [{ id: 'asus.cpuLock', note: '1-11 页，图 4A' }, { id: 'amd.am5', note: '处理器安装图 4' },
      { id: 'community.cpuLever', note: '锁紧小节，舌片位置' }, { id: 'community.hardwareTea.cpu' }],
  },
  {
    id: 's.lockLever', title: '按下压杆，把末端勾回挂钩',
    body: '扶稳主板，按下压杆，将末端勾回挂钩再松手。首次锁紧时，保护盖会自动顶出。',
    variantNote: '扣回压杆需要用一点力。如果卡住，先检查 CPU 是否放平、舌片是否对正。' + socketRepairNote,
    done: { all: [cpuPlaced, isSet(lever.locked), isSet(plate.flat)] }, after: ['s.closePlate'],
    solution: [{ type: 'do', action: 'lever.pushDown.flatten' }, { type: 'do', action: 'lever.tuck.popCover' }],
    sources: [{ id: 'asus.cpuLock', note: '1-11 页，图 4B、5' }, { id: 'asus.am5', note: 'AM5 图 4–5' },
      { id: 'community.cpuLever', note: '锁紧小节，压杆阻力' }, { id: 'community.hardwareTea.cpu' }],
  },
  {
    id: 's.storeCover', title: '收好弹出的保护盖',
    body: '拿走弹出的塑料保护盖并妥善保留。以后拆下 CPU 寄修主板时，应装回原盖，保护插槽针脚。真机还要装好 CPU 散热器才能通电。',
    done: isSet(coverStored), after: ['s.lockLever'],
    solution: [{ type: 'do', action: 'mb.socket.storeCover' }],
    sources: [{ id: 'asus.cpuLock', note: '1-11 页，图 5' }, { id: 'asus.am5', note: 'AM5 图 5、问答 3' },
      { id: 'amd.am5', note: '警告第 3 项' }, { id: 'amd.handling' }, { id: 'community.hardwareTea.cpu' }],
  },
  ramStep('s.ram', 'A2', 'ram1', {
    body: prepare + ramInstructions,
    variantNote: '从 CPU 起选第 2 槽 A2。向外依次为 A1、A2、B1、B2。握板边，避开金手指。',
    sources: [{ id: 'asus.precautions' }, { id: 'asus.rogHandling', note: '第 14 部分步骤 2：拿内存边缘，不碰金手指' }],
  }),
  ramStep('s.ramB2', 'B2', 'ram2', {
    body: prepare + ramInstructions,
    variantNote: '两根同款条可互换，双条首选 A2、B2。首次或更换配置后，内存训练可能较久无画面，请先等待。本演练的训练黄灯和时长为示意。',
    sources: [{ id: 'asus.trainingFAQ' }, { id: 'asrock.am5Training' }, { id: 'community.rogTraining' }, { id: 'asus.precautions' }],
  }),
  {
    id: 's.m2Loosen', shot: m2ScrewsShot, title: '拧松 M.2_1 短散热片的两颗螺丝', after: [], turn: -1,
    body: prepare + '找到 CPU 与第一条 PCIe 长槽之间的短散热片，逆时针拧松两端螺丝。真机用十字螺丝刀，两颗防脱螺丝留在片上。',
    variantNote: staticPrecaution,
    done: { any: [bothLoose, onDesk, hasSsd] }, solution: turnScrews(-1),
    sources: [...m2Manual('1-2 页布局图、1-14 页图 1'), { id: 'asus.m2Captive' }, { id: 'asus.precautions' }],
  },
  {
    id: 's.m2Heatsink', shot: m2ScrewsShot, title: '拿下 M.2 散热片', after: ['s.m2Loosen'],
    body: '抓住短散热片向上提，让两端离开螺柱。把散热片翻面放到主板 CPU 供电插座一侧的桌面上，露出底面的导热垫。',
    done: { any: [onDesk, hasSsd] }, solution: [m2Do('m2.heatsink.lift')], sources: m2Manual('1-14 页，图 2'),
  },
  {
    id: 's.m2Pad', optional: { flag: 'skip.m2Pad', when: { not: { placed: 'm2pad' } }, label: '跳过，不加橡胶垫' }, shot: m2ScrewsShot, title: '给单面固态垫上可选橡胶垫', after: ['s.m2Heatsink'],
    body: 'NM790 1 TB 是单面盘，可跳过此步。若加垫，先揭掉小方垫底部的离型纸，再贴到 2242 与 2260 孔之间原有橡胶的正上方。',
    variantNote: '双面盘只用主板原有橡胶。散热片底面的导热垫保护膜在回盖前另行揭除。',
    done: { any: [{ occupied: m2PadSlot }, hasSsd] },
    solution: [{ type: 'place', part: 'm2pad', slot: m2PadSlot, rotation: 0 }],
    sources: [...m2Manual('1-14 页图 3B、1-15 页备注'), { id: 'lexar.nm790', note: '第 2 页，1 TB 单面盘' }],
  },
  {
    id: 's.m2LatchOpen', shot: m2LatchShot, title: '转开 2280 孔位上的 Q-Latch', after: ['s.m2Pad'],
    body: '找到 2280 固定孔上的小手柄，逆时针拨开，让手柄指向远离 M.2 接口的一侧。',
    done: { any: [isSet(m2LatchOpen), latched] }, solution: [m2Do('m2.latch.open')], sources: m2Manual('1-14 页，图 3C'),
  },
  {
    id: 's.m2Insert', shot: m2LatchShot, title: '对准缺口，斜插 M.2 固态', after: ['s.m2LatchOpen'],
    body: '捏住固态边缘，缺口对准插槽里的凸起，斜着插到底。在装机台上先把盘拖到 M.2_1 槽口，盘尾会抬起约 20°。再按住盘身，顺着长轴向接口推到底。',
    variantNote: 'NM790 是 2280、PCIe 4.0 ×4 固态。本板搭配 Ryzen 7000 时，M.2_1 支持 PCIe 5.0 ×4。PCIEX16_2 经 B650 最高工作在 PCIe 4.0 ×4，装入 M.2_3 后停用。',
    done: { any: [isSet(m2Ssd.inserted), isSet(m2Ssd.pressed), latched] },
    solution: [{ type: 'place', part: 'm2ssd', slot: m2Slot, rotation: 0 }, m2Do('m2.ssd.insert')],
    sources: [...m2Manual('1-14 页，图 3D'), { id: 'asus.m2Spec' }, { id: 'lexar.nm790' }, { id: 'community.hardwareTea.m2' }],
  },
  {
    id: 's.m2Lock', shot: m2LatchShot, title: '压平盘尾，顺时针锁住卡扣', after: ['s.m2Insert'],
    body: '一手保持盘尾压平，另一手从元件面看顺时针拨动 Q-Latch。让偏心扣边搭住半圆缺口旁的电路板边缘，再松手。',
    done: latched, solution: [m2Do('m2.ssd.press'), m2Do('m2.ssd.lock')],
    sources: [...m2Manual('1-14 页，图 3E'), { id: 'community.hardwareTea.m2' }],
  },
  {
    id: 's.m2Film', shot: m2FlippedShot, title: '揭掉散热片底面的导热垫保护膜', after: ['s.m2Lock'],
    body: '在主板 CPU 供电插座一侧的桌面上找到翻过来的散热片。捏住导热垫保护膜翘起的一角，沿长边揭下。保留导热垫，固态盘上的型号贴纸也留在原处。',
    variantNote: '如果散热片已经装回主板，先将两端的螺丝完全拧松，提起散热片，翻面后再揭膜。',
    turn: -1, guidedSolution: [
      ...turnScrews(-1).map(action => ({ when: all(onBoard, { not: bothLoose }), action, shot: m2ScrewsShot })),
      { when: all(onBoard, bothLoose), action: m2Do('m2.heatsink.lift'), shot: m2ScrewsShot },
    ],
    done: { flag: m2Film, is: false }, solution: [m2Do('m2.film.peel')],
    sources: [...m2Manual('1-14 页，步骤 1–2；1-15 页，步骤 4'), { id: 'community.hardwareTea.m2' }],
  },
  {
    id: 's.m2Return', shot: m2FlippedShot, title: '对准螺柱，放回散热片', after: ['s.m2Film'],
    body: '抓住散热片边缘，从桌面向主板拖动。让导热垫朝向固态，两端对准原来的螺柱后放下。',
    done: { all: [latched, onBoard] }, solution: [m2Do('m2.heatsink.return')], sources: m2Manual('1-15 页，步骤 5'),
  },
  {
    id: 's.m2Tighten', shot: m2ScrewsShot, title: '拧紧散热片两端的螺丝', after: ['s.m2Return'], turn: 1,
    body: '按住每颗螺丝头顺时针转圈，把散热片两端固定在螺柱上。拆盘时先松开这两颗螺丝，移开散热片，再转开卡扣。等固态尾部弹起，沿盘面向外抽出。',
    done: { all: [latched, onBoard, bothTight] }, solution: turnScrews(1), sources: [...m2Manual('1-14 页，图 1–3E；1-15 页，步骤 6'), { id: 'community.hardwareTea.m2' }],
  },
  ...coolerSteps,
  {
    // After the clips, connect the fan on the desk or open the glass first for an in-case repair.
    id: 's.casePanelScrews', shot: glassScrewsShot, title: '拧松玻璃侧板的两枚手拧螺丝', framing: 'case', turn: -1, after: ['s.coolerClips'],
    body: '断电后，将机箱放稳，玻璃侧板朝上。托住玻璃，用手逆时针拧松机尾的两枚手拧螺丝。它们完全松开后仍留在侧板上。',
    done: any(boardInCase, thumbsLoose), guidedSolution: glassTurns(false), solution: glassTurns(false).map(row => row.action), sources: panelRefs,
  },
  {
    id: 's.casePanelOff', shot: glassRearShot, title: '把玻璃侧板滑出、倾出，平放到桌上', framing: 'case', after: ['s.casePanelScrews'],
    body: '托住侧板上下缘，向机尾滑动，将上沿向外倾。下耳离槽后仍用双手承托，平放到清洁、平稳且铺有软垫的桌面。避免玻璃边角碰到瓷砖或石材。',
    done: any(boardInCase, glassParked), guidedSolution: openGlass,
    solution: openGlass.map(row => row.action), sources: [...panelRefs, { id: 'corsair.glass' }],
  },
  {
    id: 's.psuBracketScrews', shot: frameScrewsShot, title: '拧松电源转接框的两枚手拧螺丝', framing: 'case', turn: -1, after: ['s.casePanelOff'],
    body: '在机尾找到围住电源仓开口的转接框。扶住框，逆时针拧松两侧的手拧螺丝。两枚螺丝松到底后仍留在框上。',
    done: any(psuThumbsLoose, frameRemoved), solution: psuThumbIds.flatMap(id => turns(id, 1, 0)), sources: psuRefs,
  },
  {
    id: 's.psuBracketOff', title: '把转接框向机尾拉出，取下', framing: 'case', after: ['s.psuBracketScrews'],
    body: '抓住转接框的边缘，水平向机尾拉，让框离开仓口。再抓住框，把它放到机尾旁的桌面落点。',
    done: frameRemoved, solution: [doAction('psu.bracket.pull'), put('psuBracket', 'bench.bracketDesk')], sources: psuRefs,
  },
  {
    id: 's.psuBracketOn', shot: { kind: 'case', anchor: 'bench.bracketDesk', secondAnchor: 'psu.bracket', offset: [0, .06, 0], lens: { span: .35, minHorizontalSpan: .60, polar: .012, azimuth: Math.PI / 2 } }, title: '把转接框贴到电源的 AC 面', framing: 'case', after: ['s.psuBracketOff'],
    body: '找到电源带市电插座和开关的一面。拿起桌上的转接框，让手拧螺丝头朝外，四个固定孔对准电源上的螺纹孔，把框贴平。',
    done: bracketOnPsu, solution: [put('psuBracket', 'psu.bracket')], sources: psuRefs,
  },
  {
    id: 's.psuScrews', shot: { kind: 'case', anchor: 'psu.bracket', offset: [0, .03, .0022], lens: { span: .23, polar: 1.30, azimuth: Math.PI / 2 } }, title: '放上并拧紧四颗电源随附螺丝', framing: 'case', turn: 1, after: ['s.psuBracketOn'],
    body: '用电源随附的四颗 #6-32 螺丝穿过框孔，旋入电源交流面。用 PH2 顺时针拧紧，勿用较长的同牙螺丝代替。',
    done: psuFrameFixed, solution: [put('psuScrews', 'psu.screws'), ...psuScrewIds.flatMap(id => turns(id, 1, 2))], sources: psuScrewRefs,
  },
  {
    id: 's.epsPsu', title: '在桌上把 EPS 线插进电源 CPU / PCIe 区', framing: 'case', certainty: 'hint', after: ['s.psuScrews'],
    orderedGuidance: true, deferWhen: psuInserted, rework: ['case.psu.pull'], access: boardGlassBlock,
    body: '拔掉市电，更换电源时先换下旧模组线。用本机随附线，另购线须有厂家对本型号的兼容确认。将 EPS 一体 8 针头压入 CPU / PCIe 空座，遇阻先核对标签与扣位。',
    variantNote: '两半 4 针留给主板。',
    guidedSolution: modularGuide('epsPsu', 'psu.cpuPcie1'),
    done: { placed: 'epsPsu' }, solution: [put('epsPsu', 'psu.cpuPcie1')],
    sources: [...epsRefs, { id: 'corsair.safety', note: '第 8 条，兼容模组线' }, { id: 'corsair.rmxType4' }, { id: 'phanteks.ampgh', note: 'Step 01，Pro Tip 建议在电源入箱前预接所需线材' }, ...psuRefs],
  },
  {
    id: 's.atx24Psu', title: '将 18 针与 10 针分头接到 MOTHERBOARD', framing: 'case',
    certainty: 'hint', after: ['s.epsPsu'], orderedGuidance: true, deferWhen: psuInserted, rework: ['case.psu.pull'], access: boardGlassBlock,
    body: '拔下市电，取同一根原配主板线。将 18 针头对准长座、10 针头对准相邻短座，两头都压到底并确认扣牢。',
    variantNote: splitOrder,
    done: atxPreconnected, solution: [put('atx24Psu', 'psu.mb18'), put('atx10', 'psu.mb10')],
    guidedSolution: [...withdrawForCable, { when: all({ not: psuInserted }, { placed: 'atx24Psu' }, { not: { placed: 'atx10' } }), action: put('atx10', 'psu.mb10'), body: '把同一根线的 10 针头插进旁边空座。对准弹扣，压到底。' }],
    sources: [...atxRefs, { id: 'phanteks.ampgh', note: 'Step 01，电源入箱前预接线材的建议' }, ...psuRefs],
  },
  {
    id: 's.pciePsu', title: '在桌上把 PCIe 显卡线插进电源 CPU / PCIe 区', framing: 'case',
    certainty: 'hint', after: ['s.atx24Psu'], orderedGuidance: true, deferWhen: psuInserted, rework: ['case.psu.pull'], access: boardGlassBlock,
    body: '保持市电线拔下。取这台电源随附的 PCIe 显卡线，将一体 8 针端的夹扣对准 CPU / PCIe 区任一空座的凸缘，握住外壳压到底。6+2 端留给显卡。',
    guidedSolution: modularGuide('pciePsu', 'psu.cpuPcie2'),
    done: { placed: 'pciePsu' }, solution: [put('pciePsu', 'psu.cpuPcie2')],
    sources: [...pcieRefs, { id: 'phanteks.ampgh', note: 'Step 01，桌上预接线材的建议' }, ...psuRefs],
  },
  {
    id: 's.psuInsert', shot: psuTransferShot, title: '风扇朝下，从机尾把电源推进底仓', framing: 'case', after: ['s.psuScrews'],
    body: 'North 底部有滤网，给机箱底部留出进风空间。让电源风扇朝向机箱底板，从滤网吸气。托住电源两侧，模组接口端先进，从机尾水平推入底仓，直到转接框贴合机尾。',
    done: all({ placed: 'psu', in: 'case.psu', rotation: 0 }, isSet(psuPhase.inserted)),
    orderedGuidance: true, guidedSolution: [
      ...withdrawForCable.map(row => ({ ...row, when: all({ placed: 'psu', rotation: 180 }, row.when) })),
      { when: all({ placed: 'psu', in: 'case.psu', rotation: 180 }, not(psuInserted)), action: put('psu', 'case.psu') },
    ],
    solution: [put('psu', 'case.psu'), doAction('case.psu.push')], sources: [...psuRefs, ...psuOrientationRefs],
  },
  {
    id: 's.psuBracketLock', shot: frameScrewsShot, title: '拧紧转接框的两枚手拧螺丝', framing: 'case', turn: 1, after: ['s.psuInsert'],
    // Keep the missing cable in the guide while the rear thumbscrews are loosened.
    deferWhen: any(all(boardScrewsTight, missingBoardPowerAtPsu), pcieRepair),
    body: '确认转接框两边贴平机尾。用手顺时针拧紧框两侧的防脱螺丝，将装好框的电源固定在机箱上。',
    done: psuLocked, solution: psuThumbIds.flatMap(id => turns(id, 1, 2)), sources: psuRefs,
  },
  {
    id: 's.boardIntoCase', shot: boardTransferShot, title: '捏住板边，把主板放到机箱上方', framing: 'case', after: ['s.psuBracketLock'],
    body: '逐孔比对，只在主板安装孔正下方留柱，多出的金属柱可能碰到板背引脚或焊点。先移走多余柱，再托住 PCB 边缘，勿提散热器。将主板移到托盘上方，后置 I/O 朝机尾窗口。',
    variantNote: '如需移柱，用' + standoffTool + '正对柱顶，逆时针松、顺时针紧。',
    done: all(boardInCase, factorySupports), guidedSolution: supportGuide, orderedGuidance: true, solution: [put('motherboard', 'case.tray')], certainty: 'hint', sources: [{ id: 'asus.precautions', note: '1-1 页，握住边缘' }, { id: 'asus.standoffFAQ' }, ...locatorRefs, { id: 'intel.misplacedStandoff' }],
  },
  {
    id: 's.boardSeat', title: '向机尾推，让 I/O 进入窗口，再放平落到螺丝柱上', framing: 'case', after: ['s.boardIntoCase'],
    body: '扶住板边，把本板预装的 I/O 挡板送进机尾窗口。对准中央定位点和其余八个螺丝孔，缓缓放平主板。',
    variantNote: '硬件茶谈合集 27:18 进入装板章节，约 30:50 可看斜放示范。动画倾角为估算。',
    done: all(boardInCase, isSet(boardPhase.seated)), solution: [doAction('case.board.push'), doAction('case.board.seat')],
    certainty: 'hint', sources: [...boardRefs, { id: 'community.hardwareTea.board', note: '合集约 30:50，其他机箱的装板示范' }, { id: 'intel.build', note: '步骤 7，对齐后置 I/O' }, { id: 'asus.mbInstall', note: 'PDF 51，§1.7 起始图' }],
  },
  {
    id: 's.mbScrewsPlace', title: '把八颗主板螺丝放到安装孔上', framing: 'case', after: ['s.boardSeat'],
    body: '取配件盒里的八颗 #6-32 圆头十字螺丝，在中央留位以外的八处先带上牙。本演练可将螺丝组拖到任一带螺纹的安装孔。',
    done: { placed: 'mbScrews', in: 'mb.screws' }, solution: [put('mbScrews', 'mb.screws')],
    sources: [...boardRefs, { id: 'asus.mbInstallSequence' }],
  },
  {
    id: 's.mbScrewsTighten', shot: motherboardScrewsShot, title: '用 PH2 十字螺丝刀逐颗拧紧，对角交替', framing: 'case', turn: 1, after: ['s.mbScrewsPlace'],
    body: '确认八颗螺丝都已对正。用 PH2 十字螺丝刀顺时针拧紧一颗，再换到对角。拧到固定就停，继续用力可能压裂主板 PCB。',
    done: all({ placed: 'mbScrews', in: 'mb.screws' }, boardScrewsTight),
    solution: ['F', 'K', 'M', 'A', 'J', 'G', 'C', 'L'].flatMap(hole => turns(boardScrew(hole), 1, 2)),
    sources: [...boardRefs, { id: 'asus.mbInstallSequence' }, { id: 'asus.mbTighten' }],
  },
  {
    id: 's.epsCpu', title: '把 EPS 4+4 并齐，插进 ATX_12V_1，压到底', framing: 'board', after: ['s.mbScrewsTighten', 's.epsPsu'],
    // The 18-pin head identifies the missing-branch repair even before the rear screws are loosened.
    deferWhen: any(all({ not: atxPreconnected }, any({ placed: 'atx24Psu' }, { not: psuThumbsTight })), pcieRepair),
    body: '认准 CPU / EPS 线头，把两半 4 针并齐。找到默认箱内视角右下角的 ATX_12V_1，让夹扣对准座边凸缘，压到底并确认扣住。完整接上这 8 针即可，旁边的 ATX_12V_2 四针座可选。',
    variantNote: '建议从下仓经电源罩开口走到托盘背面，再从板顶靠机尾的开口穿回主板一侧。',
    done: { placed: 'epsCpu', in: 'mb.atx12v1' }, solution: [put('epsCpu', 'mb.atx12v1')],
    sources: [...epsRefs, { id: 'fractal.north', note: '第 13 页托盘开口。本演练的路线与折弯点为估算' }],
  },
  {
    id: 's.atx24Mb', title: '把 24 针头插进 ATX_PWR，压到底', framing: 'board', after: ['s.epsCpu', 's.atx24Psu'],
    deferWhen: pcieRepair,
    body: '从默认画面左侧的走线孔旁拿起 24 针头。对准 ATX_PWR 的两排孔位，让夹扣对准靠 PCB 边缘的凸缘，沿插座轴线压到底，确认扣住。',
    variantNote: '建议让主线从下仓穿过电源罩开口，沿托盘背面绕到靠近 ATX_PWR 的上护孔，再穿回主板一侧。',
    done: { placed: 'atx24Mb', in: 'mb.atxPwr' }, solution: [put('atx24Mb', 'mb.atxPwr')],
    sources: [...atxRefs, { id: 'fractal.north', note: '第 13 页托盘护孔。本演练的路线与折弯点为估算' }],
  },
  ...gpuSteps,
  {
    id: 's.pcieGpu', title: '对齐 6+2 两个半壳，插满显卡顶边 8 针座', framing: 'board', after: ['s.gpuScrews', 's.pciePsu'],
    deferWhen: missingBoardPowerAtPsu,
    body: '从电源罩靠近显卡的走线口拿起 PCIe 6+2 头。把 2 针半壳贴紧 6 针壳、端面并齐，让弹扣朝显卡风扇侧，对准卡顶 8 针座，一起压入并确认扣合。',
    variantNote: '若只插入了六针，先断电拔线。按扣握壳拔出整头，两半并齐后整头插回。',
    done: all({ placed: 'pcieGpu' }, isSet(twoSeated)), solution: connectGpuPower,
    guidedSolution: [{ when: sixOnly, action: { type: 'remove', part: 'pcieGpu' } }],
    sources: pcieRefs,
  },
  ...frontPanelSteps,
  ...fanSteps,
  { id: 's.glassOn', shot: glassTransferShot, firstBoot: true, title: '装回玻璃侧板，拧紧两枚手拧螺丝', after: ['s.rearFanPlug'], framing: 'case', turn: 1,
    body: '双手托住玻璃，让侧板下沿的凸耳对准机箱下缘的槽，再合上侧板。向机头推到位，用手顺时针拧到固定即可。',
    variantNote: '接好并检查箱内线束后，可先试机再装侧板，也可先装侧板，再从机外接显示线和市电开机。',
    done: all(boardInCase, glassOnCase, isSet(glassPhase.closed), ...thumbScrews.map(id => isSet(id + '.turn2'))),
    guidedSolution: closeGlass, solution: closeGlass.map(row => row.action), certainty: 'confirmed', sources: glassRef },
  ...firstBootSteps.map(step => ({ ...step, firstBoot: true as const })),
]
