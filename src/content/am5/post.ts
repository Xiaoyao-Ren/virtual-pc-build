import { clearTray, guide, loosen, remove, takeOut } from './board-rework'
import { emptyTrayShot } from './shots'
import { frontPanelParts, frontPanelSteps, wrongPair } from './frontpanel'
import { all, any, bothClips, coolerManual, doAction, fanRefs, fanReversed, fanSeated, headerRefs, headerSlot, isTurn, not, put, removeCooler, springRefs,
  springsAt, technique, towerDesk, towerLiftHint, towerReversed, towerSeated, turns } from './cooler'
import { atxHoles, boardInCase, boardScrew, extraHolesUnderBoard, screwHoles } from './case'
import { cardSeated, connectGpuPower, gpuFanPaths, loosenPciScrews, seatGpu, tightenPciScrews } from './gpu'
import { openCaseForRepair } from './case-access'
import { psuThumbsTight } from './psu'
import { moveDimm, steps, withdrawForCable } from './steps'
import { bothLoose, bothTight, emptySlot, hasSsd, latched, m2LatchOpen, m2Do, m2Manual, mouth, onBoard, onDesk } from './m2'
import type { Action, Cond, Demo, PostRuleDef, SourceRef } from '../../engine/types'
import { openLeverSequence } from './actions'
import { boardPhase, clip, dimmNames, gpuSeated, gpuSlot, isSet, latchOpen, lever, pcieLatch, pciRows, pciScrew, plate, psuThumbIds, sides, spring, twoSeated, type DimmName } from './flags'
import { dimmSlot, seated } from './slots'
import { boardOverExtraPost, coolerMistakes, coveredFilm, coveredFilmDemo, cpuNotLocked, extraStandoffDemo,
  otherPairDemo, outsideRecommendedPair, sameChannel, crossChannelPair, singleOutsideA2, sameChannelText, otherPairText, singleDimmText, sameChannelDemo, singleDimmDemo } from './mistakes'
import { openDimmLatches } from './dimm-interactions'
import { acReady, boardAtx, powerSwitch, psu10, psu18 } from './power'
import { atxPreconnected, psuInserted } from './cables'
import { boardHeaders, caseFanRepairs, caseFanUnpowered, lowerConnected, rearAirflowRefs, rearFixed, rearMounted, rearMountRefs, rearPowered, upperPowered } from './fans'

// These conditions describe the fan supply paths. PostEffects gates rotation on the POST outcome.
const fullGpuPower = all({ placed: 'pciePsu' }, { placed: 'pcieGpu', in: 'gpu.pcie8' }, isSet(twoSeated))
const gpuReady = all(cardSeated, fullGpuPower)
export const fanPowerPaths = {
  ...gpuFanPaths(gpuReady, 2),
  'PIVOT_fan.rotor': all(bothClips, { placed: 'coolerFanPlug', in: boardHeaders }),
  'PIVOT_case.frontFanLower.rotor': lowerConnected,
  'PIVOT_case.frontFanUpper.rotor': upperPowered,
  'PIVOT_rearFan.rotor': all(rearPowered, rearFixed),
} satisfies Record<string, Cond>

export const casePowerLight = all(isSet('power.on'), { placed: 'fpPled', in: 'mb.panel.pled', rotation: 0 })

const cpuFanEmpty = not({ occupied: headerSlot('CPU_FAN') })
export const postDisplay = {
  connected: any(isSet('display.gpu'), isSet('display.board')),
  signal: all(isSet('display.gpu'), gpuReady),
  integratedSignal: all(isSet('display.board'), not({ placed: 'gpu' })),
  fanError: cpuFanEmpty,
  noSignalHint: { when: all(isSet('display.board'), { placed: 'gpu' }, not(gpuReady)), message: '独显未就绪。本次主板 HDMI 无信号。取决于固件探测，可能有画面。',
    sources: [{ id: 'asus.bios3281' }, { id: 'asus.biosList' }, { id: 'amd.7700x' }, { id: 'asus.multiDisplay' }] },
}

const boot = ['power.acIn', 'power.switchOn', 'power.button'].map(doAction)

function boardRepair(step: string) {
  return [...openCaseForRepair, { when: all(), step }]
}
const psuMountSteps = ['s.psuBracketScrews', 's.psuBracketOff', 's.psuBracketOn', 's.psuScrews', 's.psuInsert', 's.psuBracketLock']
const fitPsu = steps.filter(step => psuMountSteps.includes(step.id)).map(step => ({ when: not(step.done), step: step.id }))
function powerCableRepair(connected: Cond, psuStep: string, deviceStep: string) {
  return [
    { when: not(connected), step: psuStep },
    ...fitPsu, { when: not(boardInCase), step: 's.boardIntoCase' },
    { when: not(isSet(boardPhase.seated)), step: 's.boardSeat' },
    ...boardRepair(deviceStep),
  ]
}
const stripFan = [
  takeOut('coolerFanPlug'),
  ...sides.flatMap(side => [true, false].map(flipped => guide(
    all(fanSeated, isSet(clip(side)), flipped ? fanReversed : not(fanReversed)),
    doAction(clip(side) + (flipped ? '.open.reversed' : '.open'))))),
  takeOut('coolerFan'),
]
const stripCooler = [...stripFan, ...loosen(sides.map(spring), 4, towerSeated, 'board'),
  guide(towerSeated, put('cooler', towerDesk))]
const only18 = all(psu18, not(psu10))
const extraSlots = extraHolesUnderBoard.map(h => 'case.hole.' + h)
const standoffRepair = {
  body: '拔掉板端电源线和显卡供电，将显示线切到「未接」。拆下显卡，拔掉机箱风扇线和前面板线，拧松并取下主板螺丝。托住板边把主板移到桌面，对照板孔，拧下并收起多余的螺丝柱，再装回主板。',
  while: any(...extraSlots.map(occupied => ({ occupied }))),
  actions: [
    ...clearTray,
    ...[...loosen(extraSlots, 3, not(boardInCase), 'case'),
      ...[...atxHoles, 'spare'].map(h => guide({ placed: 'standoff.' + h, in: extraSlots }, remove('standoff.' + h), 'case'))]
      .map(row => ({ ...row, shot: emptyTrayShot })),
  ],
}

// Step presets stop before their named step. Resume after the deliberate mistake,
// completing the unrelated work with the same actions as the assembly guide.
function bootDemo(demo: Demo, resumeAt?: string, output = 'display.toGpu'): Demo {
  const actions = [...demo.actions]
  if (resumeAt) {
    const index = steps.findIndex(step => step.id === resumeAt)
    if (index < 0) throw new Error('未知演示续装步骤：' + resumeAt)
    actions.push(...steps.slice(index, steps.findIndex(step => step.id === 's.acIn')).flatMap(step => step.solution))
  }
  return { base: demo.base, actions: [...actions, doAction(output), ...boot] }
}

function fromComplete(...actions: Action[]): Demo {
  return bootDemo({ base: 'complete', actions: [
    ...steps.find(s => s.id === 's.casePanelScrews')!.solution,
    ...steps.find(s => s.id === 's.casePanelOff')!.solution, doAction('display.off'),
    ...actions, ...steps.find(s => s.id === 's.glassOn')!.solution,
  ] })
}

function coolerWarning(key: keyof typeof coolerMistakes, message: string, explanation: string,
  options: { demo?: Demo; sources?: SourceRef[]; rework?: PostRuleDef['rework'] } = {}): PostRuleDef {
  const { when, demo, sources } = coolerMistakes[key]
  const rework = options.rework ?? { while: when, actions: stripCooler,
    body: '拔下风扇线，松开两侧钢丝扣，取下风扇。交替拧松两侧弹簧螺丝。' + towerLiftHint + '将底座朝上放到桌面。检查底膜，清洁两面并重涂硅脂后装回。' }
  return { id: 'post.cooler' + key[0].toUpperCase() + key.slice(1), repairStep: openCaseForRepair, rework, when, severity: 'warning', outcome: 'ok',
    certainty: 'hint', message, explanation, demo: options.demo ?? bootDemo(demo, 's.coolerSprings'),
    sources: [...sources, ...(options.sources ?? [])] }
}

const unengagedSprings = all(towerSeated, springsAt(0))
const looseSprings = all(towerSeated, not(springsAt(4)))
const springRepair = [...openCaseForRepair, { when: any(not(fanSeated), isTurn(spring('E'), 4)), step: 's.coolerSprings' }]
const springRework = { while: looseSprings, actions: stripFan, body: '拔下风扇线，松开钢丝扣，取下风扇。交替拧紧两端弹簧螺丝。' }
const coolerWarnings: PostRuleDef[] = [
  coolerWarning('filmOn', '散热器底座上还有保护膜。', '保护膜可能妨碍传热。真机不要这样通电，先关机断电。拆下塔体揭膜，清洁两面，重涂硅脂后装回。',
    { sources: [{ id: 'amd.cpuTemperature' }] }),
  coolerWarning('noPaste', 'CPU 和散热器之间缺少硅脂。', '缺少硅脂可能影响传热。真机不要这样通电，先关机断电。拆下塔体，清洁两面，涂好硅脂后装回。',
    { sources: [{ id: 'amd.cpuTemperature' }] }),
  coolerWarning('thinPaste', '硅脂只涂了一笔。', '如果压开后仍有区域未覆盖，传热可能变差。检查两面，清洁后重涂。'),
  coolerWarning('oldPaste', '重装时沿用了压开过的硅脂。', 'AMD 要求清除两面的旧膏再重新涂抹。断电后用异丙醇和无绒布清洁顶盖和底座，待两面干燥再涂。本演练的一次往返代表两面均已清洁。'),
  coolerWarning('towerReversed', '塔体与说明书的安装方向相反。', '偏移让位方向不对，高马甲内存可能装不下。断电后对照塔顶标志和利民安装示意检查朝向。', {
    sources: [{ id: 'amd.paste', note: '拆卸段，解除黏连（AM4 示例）' }],
    rework: { body: '拔下风扇线，向外松开两侧钢丝扣并取下风扇。交替拧松两侧弹簧螺丝。' + towerLiftHint + '将塔体移到桌面。清洁并重涂硅脂，按塔顶标志调整朝向后装回。',
      while: towerReversed, actions: stripCooler },
  }),
  coolerWarning('fanReversed', '气流从塔体吹向内存一侧。', '反向气流可能影响机箱前进后出的风道。断电后调整风扇和塔体方向，使气流由内存侧穿过鳍片吹向后置接口。', {
    rework: { body: '拔下风扇线，松开两侧钢丝扣，取下风扇。若塔体也装反，先重新定向安装塔体。让风扇敞开面朝内存、支撑筋朝鳍片，扣好再接线。',
      while: any(coolerMistakes.fanReversed.when, towerReversed), actions: stripCooler },
    demo: bootDemo({ base: 's.coolerFan', actions: [...coolerMistakes.fanReversed.demo.actions,
      ...sides.map(side => doAction(clip(side) + '.close.reversed'))] }, 's.coolerPlug'),
  }),
  { id: 'post.coolerSprings', repairStep: springRepair, rework: springRework,
    when: all(looseSprings, not(unengagedSprings)), severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '散热器没压紧。', explanation: '弹簧螺丝未压到底时，底座贴合可能不足。真机不要这样通电，先关机断电。交替拧紧两端的弹簧螺丝。',
    demo: bootDemo(coolerMistakes.uneven.demo, 's.coolerFan'),
    sources: [...coolerManual('AMD 下中图两端弹簧压紧件，下右图风扇与钢丝扣'), technique] },
  { id: 'post.coolerFanAbsent', repairStep: boardRepair('s.coolerFan'), when: all(towerSeated, not(fanSeated)), severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '塔体上还没有风扇。', explanation: '真机不要这样通电，先关机断电。固定风扇，让气流穿过鳍片，再接上四针风扇线。', demo: bootDemo({ base: 's.coolerFan', actions: [] }, 's.casePanelScrews'), sources: fanRefs },
  { id: 'post.coolerClips', inspectBeforeBoot: true, repairStep: boardRepair('s.coolerClips'), when: all(fanSeated, not(bothClips)), severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '风扇的钢丝扣还没有全部扣好。', explanation: '关机断电后，把两侧钢丝扣卡进塔侧凹槽。把线移出叶轮范围，固定好再通电。', demo: bootDemo(coolerMistakes.oneClip.demo, 's.coolerPlug'), sources: fanRefs },
  { id: 'post.coolerFanHeader', repairStep: boardRepair('s.coolerPlug'), when: all(fanSeated, not(cpuFanEmpty), not({ placed: 'coolerFanPlug', in: headerSlot('CPU_FAN') })), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: '散热器主风扇线没有接到 CPU_FAN。',
    explanation: '先断电。把占用 CPU_FAN 的机箱扇线移到空闲的 CHA_FAN，再把散热器主风扇线接回 CPU_FAN，然后进 BIOS 核对该接口的转速。接在其他供电口的风扇仍可能转动。',
    demo: fromComplete(put('coolerFanPlug', headerSlot('CPU_OPT')), put('frontFanLowerPlug', headerSlot('CPU_FAN'))),
    sources: headerRefs },
  { id: 'post.cpuFanEmpty', alsoCheck: true, repairStep: [...openCaseForRepair,
    { when: not(fanSeated), step: 's.coolerFan' }, { when: all(), step: 's.coolerPlug' }], when: all(towerSeated, cpuFanEmpty), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: 'CPU_FAN 也没接。',
    explanation: '关机断电后，将散热器主风扇接到 CPU_FAN。',
    demo: fromComplete(remove('coolerFanPlug')),
    sources: [{ id: 'asus.bios3281' }, { id: 'asus.biosList' }, { id: 'asus.fanError' }, { id: 'asus.fanMonitor' }, { id: 'asus.waitF1' }, { id: 'asus.fanLimit' }] },
]

function unseatedDimm(name: DimmName) {
  return all({ occupied: dimmSlot(name) }, not(seated(name)))
}

const uncoverM2 = [
  { when: all(onBoard, not(bothLoose)), step: 's.m2Loosen' },
  { when: onBoard, step: 's.m2Heatsink' },
]

export const postRules: PostRuleDef[] = [
  { id: 'post.noAc', when: not(acReady), stage: 'power', severity: 'fatal', outcome: 'no-power', certainty: 'confirmed',
    rework: { while: not(acReady), body: '先确认翘板在 O，再插牢机尾电源线。拨到 I 后按开机键。',
      actions: [guide(all(not(isSet('power.ac')), isSet('power.switch')), doAction('power.switchOff'), 'powerRear'),
        guide(not(isSet('power.ac')), doAction('power.acIn'), 'powerRear'),
        guide(not(isSet('power.switch')), doAction('power.switchOn'), 'powerRear')] },
    message: '检查机尾电源线和翘板位置。',
    explanation: '检查电源线的墙端和机尾插座，把翘板拨到 I 后再按开机键。',
    sources: [{ id: 'corsair.rmx', note: '步骤 2.5' }, { id: 'fractal.powerSwitch', note: '主板灯不亮一栏，第 2 项' }],
    demo: { base: 'complete', actions: [doAction('power.button')] } },
  { id: 'post.no24', repairStep: powerCableRepair(atxPreconnected, 's.atx24Psu', 's.atx24Mb'), when: not(boardAtx), stage: 'power', severity: 'fatal', outcome: 'no-power', certainty: 'confirmed',
    message: '主板 ATX_PWR 的 24 针整头未接。',
    explanation: '主板缺少主线送来的待机供电和开机控制通路。断电后把 24 针头插紧到板边的 ATX_PWR。',
    sources: [{ id: 'intel.atxMain' }, { id: 'intel.psOn' }, { id: 'corsair.noPower' }], demo: fromComplete(remove('atx24Mb')) },
  { id: 'post.only18', repairStep: [...openCaseForRepair, { when: not(psuInserted), step: 's.atx24Psu' }],
    rework: { while: only18, body: '断电拔线。按扣握壳，拔下高亮的已接线头。托住电源，松框抽回仓口，补接 10 针。锁框后接回刚才拔下的线。',
      actions: withdrawForCable },
    when: only18, stage: 'power', severity: 'fatal', outcome: 'no-power', certainty: 'confirmed',
    message: '电源端只插了 18 针，24 针主线的按钮启动链路不完整。',
    explanation: '缺少的 10 针分头承载 +5VSB 待机电源和 PG（Power Good）。反过来，只有 10 针会缺 PS_ON# 信号。断电后补齐同一根线的两个分头。',
    sources: [{ id: 'corsair.rmxType4' }, { id: 'corsair.type4Pinout' }, { id: 'intel.psOn' }],
    demo: bootDemo({ base: 's.atx24Psu', actions: [put('atx24Psu', 'psu.mb18')] }, 's.pciePsu') },
  { id: 'post.powerSwitch', repairStep: 's.fpPwr', when: not(powerSwitch), stage: 'power', severity: 'fatal', outcome: 'no-power', certainty: 'confirmed',
    message: '开机键线没有接在 PANEL 的 PWR 两针上。',
    explanation: '断电后把 Power SW 放回 PANEL 第 6、8 针 PWRBTN# 和 GND。开关线两个方向都可以。',
    sources: [{ id: 'asus.panel' }, { id: 'fractal.powerSwitch', note: '主板灯亮一栏，第 2 项' }, { id: 'corsair.noPower' }],
    demo: fromComplete(put('fpPwr', 'mb.panel.reset')) },
  { id: 'post.noEps', repairStep: powerCableRepair({ placed: 'epsPsu' }, 's.epsPsu', 's.epsCpu'), when: not({ placed: 'epsCpu', in: 'mb.atx12v1' }), alsoCheck: true, severity: 'fatal', outcome: 'no-post', certainty: 'hint',
    message: '先检查 ATX_12V_1 的完整 8 针。',
    explanation: '供电要求已确认。本板必须接主 8 针，旁边的 4 针可选。关机断电后接好 4+4 针。真机能否启动、灯和风扇的表现待核实。',
    sources: [{ id: 'asus.cpuPowerCN' }, { id: 'asus.cpuPower' }], demo: fromComplete(remove('epsCpu')) },
  {
    id: 'post.noCpu', alsoCheck: true, repairStep: [...openCaseForRepair,
      { when: not(isSet(lever.open)), step: 's.openLever' }, { when: not(isSet(plate.open)), step: 's.openPlate' }, { when: all(), step: 's.placeCpu' }], stage: 'CPU', when: { not: { placed: 'cpu' } }, severity: 'fatal', outcome: 'no-post', led: 'CPU',
    message: 'CPU 插座里没有处理器。',
    explanation: '断电后先看扣具，仍锁着就释放压杆、翻开载板，已打开则直接对位。豁口对凸起，三角对三角，垂直放平 CPU 再锁紧。固定好散热器再通电。',
    certainty: 'confirmed', demo: fromComplete(...removeCooler, ...openLeverSequence, doAction('plate.open'), remove('cpu')),
    sources: [{ id: 'asus.qled' }, { id: 'asus.ledFAQ', note: 'A 节' }, { id: 'asus.am5' }],
  },
  {
    id: 'post.cpuNotLocked', alsoCheck: true, repairStep: [...openCaseForRepair,
      { when: isSet(plate.open), step: 's.closePlate' }, { when: all(), step: 's.lockLever' },
    ], stage: 'CPU', when: cpuNotLocked, severity: 'fatal', outcome: 'no-post',
    message: 'CPU 扣具还没有锁紧。',
    explanation: '先断电，检查 CPU 是否对齐并平稳落座，再合上载板。舌片对正后按下压杆，勾回挂钩。卡住就停手复查对位。',
    certainty: 'hint', demo: fromComplete(...removeCooler, doAction('lever.press'), doAction('lever.unhook')),
    sources: [{ id: 'asus.cpuLock', note: '图 4–5' }, { id: 'asus.am5', note: 'AM5 安装图 3–5' }],
  },
  {
    id: 'post.noRam', repairStep: boardRepair('s.ram'), stage: 'DRAM', when: { not: { any: [{ placed: 'ram1' }, { placed: 'ram2' }] } },
    severity: 'fatal', outcome: 'no-post', led: 'DRAM', message: '没有安装内存，自检无法完成。',
    explanation: 'DRAM 是内存指示灯。先断电。装一根时用 A2，装两根时用 A2 和 B2。卡扣锁住后再看固定端，确认每根内存的两端都插到底。',
    certainty: 'confirmed', demo: fromComplete(...openDimmLatches('A2', 'open.eject'), remove('ram1'),
      ...openDimmLatches('B2', 'open.eject'), remove('ram2')),
    sources: [{ id: 'asus.qled' }, { id: 'asus.ledFAQ', note: 'B 节' }, { id: 'asus.ramSlots' }, { id: 'asus.ramSeat' }],
  },
  {
    id: 'post.unseatedRam', repairStep: [...openCaseForRepair,
      { when: unseatedDimm('A2'), step: 's.ram' }, { when: unseatedDimm('B2'), step: 's.ramB2' },
    ], rework: { while: any(...dimmNames.map(unseatedDimm)), body: '找到尚未到位的内存。打开活动卡扣，均匀按实两端。',
      actions: dimmNames.flatMap(name => [
        guide(all(unseatedDimm(name), not(isSet(latchOpen(name)))), doAction('latch.' + name + '.open')),
        guide(unseatedDimm(name), doAction('dimm.' + name + '.press')),
      ]) }, stage: 'DRAM', when: { any: dimmNames.map(unseatedDimm) }, severity: 'fatal', outcome: 'no-post',
    message: '有内存还没按到底，这次模拟自检停在内存检查。',
    explanation: '真机有时仍能开机，但可能只认到一根，显示的内存容量也会变少。能开机时，可进 BIOS 的 EZ Mode，在 DRAM Status 核对各槽。少认或不能开机时，先断电，再打开卡扣，重新对齐并按实两端；检查卡扣和固定端是否都到位。',
    certainty: 'hint', demo: fromComplete(...openDimmLatches('A2', 'open.eject')),
    sources: [
      { id: 'asus.ramSeat' }, { id: 'asus.ramFAQ', note: '问答 1：在 DRAM Status 核对各槽，未识别时重插' },
      { id: 'asus.ledFAQ', note: 'B 节第 1 项建议先确认内存已完全插入' },
    ],
  },
  {
    id: 'post.noCooler', repairStep: [...openCaseForRepair,
      ...steps.filter(step => step.id.startsWith('s.cooler') || ['s.openLever', 's.openPlate', 's.placeCpu', 's.closePlate', 's.lockLever', 's.storeCover'].includes(step.id))
        .map(step => ({ when: not(step.done), step: step.id }))],
    when: not(towerSeated), severity: 'fatal', outcome: 'paused', certainty: 'confirmed',
    message: 'CPU 上没有安装散热器塔体。',
    explanation: '缺少散热器时通电可能使处理器过热损坏。拔下电源线，装好并固定散热器，接好风扇再试。',
    demo: fromComplete(...removeCooler), sources: [{ id: 'amd.am5', note: '第 1 页警告 3' }, ...springRefs],
  },
  { id: 'post.springsUnengaged', repairStep: springRepair, rework: springRework, when: unengagedSprings,
    severity: 'fatal', outcome: 'paused', certainty: 'confirmed', message: '塔体的两颗弹簧螺丝都没有咬合。',
    explanation: '拔下电源线，让两端螺丝咬合，交替拧紧。固定好散热器再通电。',
    sources: [...springRefs, { id: 'amd.am5', note: '第 1 页警告 3' }],
    demo: bootDemo({ base: 's.coolerSprings', actions: [] }, 's.coolerFan') },
  { id: 'post.gpuNoPower', repairStep: powerCableRepair({ placed: 'pciePsu' }, 's.pciePsu', 's.pcieGpu'), when: all(cardSeated, not(fullGpuPower)), severity: 'fatal', outcome: 'no-display', certainty: 'hint',
    message: '显卡顶边的 8 针供电没有接满。接独显 HDMI 时，本次无信号。',
    explanation: '断电拔线。若只插入六针，按扣握壳拔出整头。两半并齐后整头插回，确认扣合。',
    sources: [{ id: 'gpu.spec' }, { id: 'asus.gpuInstall', note: 'II，接好辅助供电' }, { id: 'gpu.powerPhoto' }, { id: 'asus.gpuNoDisplay' }],
    demo: fromComplete(remove('pcieGpu')) },
  { id: 'post.gpuUnseated', repairStep: 's.gpuSeat', when: all({ placed: 'gpu', in: gpuSlot }, not(isSet(gpuSeated))), severity: 'fatal', outcome: 'no-display', certainty: 'hint',
    message: '显卡金手指没有完全入槽。接独显 HDMI 时，本次无信号。',
    explanation: '断电后垂直重插显卡，确认两端平齐、槽尾卡扣扣合，再接好供电。',
    sources: [{ id: 'asus.gpuInstall' }, { id: 'asus.gpuNoDisplay' }, { id: 'asus.ledFAQ', note: 'C 项' }],
    demo: fromComplete(remove('pcieGpu'), ...loosenPciScrews, doAction('pcieLatch.open'), doAction('gpu.lift')) },
  { id: 'post.gpuLatchOpen', repairStep: 's.gpuSeat', when: all(cardSeated, isSet(pcieLatch.open)), severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '显卡已经就位，槽尾卡扣仍然开着。',
    explanation: '断电拔线。托住卡身，检查两端平齐，再垂直压到底。确认槽尾卡扣自动扣上。',
    sources: [{ id: 'asus.gpuInstall', note: '安装步骤 I.2' }], demo: fromComplete(doAction('pcieLatch.open')) },
  { id: 'post.pledOff', repairStep: 's.fpPled', when: any(not({ placed: 'fpPled' }), { placed: 'fpPled', in: 'mb.panel.pled', rotation: 180 }),
    severity: 'warning', outcome: 'ok', certainty: 'confirmed', message: '电源灯线未接或正负接反，机箱电源灯不亮。',
    explanation: 'Power SW 与 PLED 分别接线。断电后把 PLED 的正极对准 2 号针、负极对准 4 号针。',
    sources: [{ id: 'asus.panel' }, { id: 'fractal.north', note: '第 14 页' }, { id: 'antec.panelPolarity' }],
    demo: fromComplete(put('fpPled', 'mb.panel.pled', 180)) },
  { id: 'post.pledWrongPins', repairStep: 's.fpPled', when: wrongPair('fpPled', 'mb.panel.pled'),
    severity: 'warning', outcome: 'ok', certainty: 'hint', message: 'PLED 接在了其他针位。本演练不模拟此时的电源灯。',
    explanation: '接到 HDD_LED 时，灯可能随存储活动变化。断电后按 2 正、4 负接回。不要短接其他针脚。',
    sources: [{ id: 'asus.panel' }, { id: 'antec.panelPolarity' }], demo: fromComplete(put('fpPled', 'mb.panel.hdd')) },
  { id: 'post.gpuScrews', inspectBeforeBoot: true, repairStep: boardRepair('s.gpuScrews'), when: all(cardSeated, not(all(...pciRows.map(row => isTurn(pciScrew(row), 2))))),
    severity: 'warning', outcome: 'ok', certainty: 'confirmed', message: '显卡已落座，挡板螺丝还没拧紧。',
    explanation: '关机断电后托住显卡，拧紧两颗挡板螺丝再搬动机箱。', sources: [{ id: 'asus.gpuInstall' }, { id: 'fractal.north', note: '第 15 页' }],
    demo: fromComplete(doAction(pciScrew(pciRows[0]) + '.to1')) },
  { id: 'post.psuFrame', inspectBeforeBoot: true, repairStep: boardRepair('s.psuBracketLock'), when: all(psuInserted, not(psuThumbsTight)),
    severity: 'warning', outcome: 'ok', certainty: 'confirmed', message: '电源已入仓，转接框还没锁紧。',
    explanation: '关机断电后托住电源，拧紧两枚手拧螺丝再搬动机箱。', sources: [{ id: 'fractal.north', note: '第 11 页' }],
    demo: fromComplete(doAction(psuThumbIds[0] + '.to1')) },
  { id: 'post.rearFanLoose', inspectBeforeBoot: true, repairStep: boardRepair('s.rearFanScrews'), when: all(rearMounted, not(rearFixed)),
    severity: 'warning', outcome: 'ok', certainty: 'confirmed', message: '后扇已贴在格栅上，四角还没有固定好。',
    explanation: '关机断电后扶住后扇，拧好四角螺丝，把线移出叶轮范围再通电。', sources: rearMountRefs,
    demo: bootDemo({ base: 's.rearFanScrews', actions: [] }, 's.rearFanPlug') },
  { id: 'post.rearFanReversed', repairStep: [...openCaseForRepair,
      { when: all(not({ placed: 'rearFanPlug' }), { placed: 'rearFanScrews' }), step: 's.rearFan' }],
    when: all(isSet('power.on'), rearPowered, { placed: 'rearFan', rotation: 180 }), severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '这把后扇正向箱内送风。', explanation: '关机断电后翻转后扇，让电机支撑筋朝机尾，固定后再接线。',
    rework: { while: { placed: 'rearFan', rotation: 180 }, body: '拔下后扇引线，取下四颗螺丝和风扇。翻转后重新固定、接线。', actions: [takeOut('rearFanPlug'), guide(rearMounted, remove('rearFan'), 'case')] },
    sources: rearAirflowRefs, demo: bootDemo({ base: 's.rearFan', actions: [put('rearFan', 'case.rearFan', 180)] }, 's.rearFanScrews') },
  { id: 'post.chaFanEmpty', repairStep: caseFanRepairs, when: caseFanUnpowered, severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: '有机箱风扇没有供电。',
    details: [{ when: not(upperPowered), message: '上前扇没有供电。' }, { when: not(lowerConnected), message: '下前扇没有供电。' },
      { when: all(rearMounted, not(rearPowered)), message: '后扇没有供电。' }],
    explanation: '分开上板时检查各自的插头。串接时检查串接座和供电端。若已安装后扇，也要检查它的引线。串接共用一个测速接口，请分别目视两把前扇。',
    sources: [{ id: 'fractal.north', note: '第 19 页' }, { id: 'asus.fanMonitor' }, { id: 'asus.chaFanLimit' }, { id: 'asus.minimalBoot' }],
    demo: fromComplete(remove('frontFanUpperPlug')) },
  { id: 'post.frontUsbA', repairStep: 's.fpUsb3', when: not({ placed: 'fpUsb3', in: 'mb.usb3' }), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: '前置 19 针线未接，机箱顶部两个 USB-A 口不可用。',
    explanation: '可用主板后置 USB 口连接键盘。断电后把前置 19 针线接回 U32G1_89。',
    sources: [{ id: 'fractal.north', note: '第 14 页' }, { id: 'asus.frontUsb' }, { id: 'asus.boardSpec' }], demo: fromComplete(remove('fpUsb3')) },
  { id: 'post.frontUsbC', repairStep: 's.fpUsbc', when: not({ placed: 'fpUsbc', in: 'mb.usbc' }), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: '前置 USB-C 线未接，机箱顶部 USB-C 口不可用。',
    explanation: '断电后把前置 USB-C 线接回 U32_C10。前置 USB-A 由另一根线连接。',
    sources: [{ id: 'fractal.north', note: '第 14 页' }, { id: 'asus.frontUsb' }], demo: fromComplete(remove('fpUsbc')) },
  { id: 'post.frontAudio', repairStep: 's.fpHda', when: not({ placed: 'fpHda', in: 'mb.aafp' }), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: 'HD Audio 线未接，机箱顶部耳机和麦克风口不可用。',
    explanation: '主板后置音频接口仍可使用。断电后把 HD Audio 线接回 AAFP。',
    sources: [{ id: 'fractal.north', note: '第 14 页' }, { id: 'asus.panel' }, { id: 'asus.boardSpec' }], demo: fromComplete(remove('fpHda')) },
  { id: 'post.displayOnBoard', when: all(isSet('display.board'), gpuReady), severity: 'warning', outcome: 'ok', certainty: 'hint',
    rework: { while: all(gpuReady, not(isSet('display.gpu'))), body: '握住 HDMI 插头，从主板后置接口拔出，插到显卡挡板上的 HDMI 口。',
      actions: [guide(not(isSet('display.gpu')), doAction('display.toGpu'), 'powerRear')] },
    message: '独显已就绪。HDMI 只接主板，本次无信号。',
    explanation: '本演练按 3281 固件默认优先独显，固件设置可以改变。把 HDMI 线移到显卡挡板。',
    sources: postDisplay.noSignalHint.sources,
    demo: bootDemo({ base: 'complete', actions: [] }, undefined, 'display.toBoard') },
  ...[
    { id: 'post.sameChannel', when: sameChannel, message: sameChannelText, demo: sameChannelDemo },
    { id: 'post.otherPair', when: crossChannelPair, message: otherPairText, demo: otherPairDemo },
    { id: 'post.singleDimm', when: singleOutsideA2, message: singleDimmText, demo: singleDimmDemo },
  ].map(({ id, when, message, demo }): PostRuleDef => {
    const single = id === 'post.singleDimm'
    const targets: DimmName[] = single ? ['A2'] : ['A2', 'B2']
    const from: DimmName[] = single ? ['A1', 'B1', 'B2'] : ['A1', 'B1']
    return {
      id, when, message, demo: bootDemo(demo), repairStep: openCaseForRepair,
      rework: { while: any(single ? singleOutsideA2 : outsideRecommendedPair, ...targets.map(unseatedDimm)),
        body: '断电后打开原槽卡扣和目标槽卡扣。对准缺口移入内存，均匀按实两端。',
        actions: [...from.flatMap(slot => moveDimm(slot, targets)), ...targets.flatMap(slot => [
          guide(all(unseatedDimm(slot), not(isSet(latchOpen(slot)))), doAction('latch.' + slot + '.open')),
          guide(unseatedDimm(slot), doAction('dimm.' + slot + '.press')),
        ])] },
      severity: 'warning', outcome: 'ok', certainty: 'confirmed', explanation: '断电后核对主板槽名，再把内存移到推荐位置。',
      sources: [{ id: 'asus.ramSlots' }, { id: 'asus.ramSeat' }],
    }
  }),
  {
    id: 'post.m2FilmOn', repairStep: [...openCaseForRepair, ...uncoverM2],
    when: coveredFilm, severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '散热片导热垫上的保护膜还在。',
    explanation: '保护膜隔在导热垫和固态之间，散热可能变差。持续读写时，如果温度过高，固态可能降速。先断电并取下散热片，揭掉导热垫上的膜，再装回散热片。',
    demo: bootDemo(coveredFilmDemo, 's.m2Tighten'), sources: [
      ...m2Manual('1-15 页，步骤 4 揭膜，步骤 5–6 装回并固定'),
      { id: 'kingston.ssdCooling', note: '持续高负载下的热节流与读写降速' },
    ],
  },
  {
    id: 'post.m2ScrewsLoose', repairStep: boardRepair('s.m2Tighten'), when: { all: [hasSsd, onBoard, { not: bothTight }] },
    severity: 'warning', outcome: 'ok', certainty: 'hint', message: 'M.2 散热片的螺丝还没全部拧紧。',
    explanation: '螺丝松动时，导热垫可能无法均匀贴合固态，散热效果会变差。断电后检查两端，用十字螺丝刀均匀拧紧。',
    demo: fromComplete(m2Do('m2.screwB.to2')),
    sources: [
      ...m2Manual('1-15 页，步骤 6'),
      { id: 'kingston.ssdCooling', note: '导热垫要贴合芯片，固定螺丝太松会削弱散热' },
      { id: 'community.hardwareTea.m2', note: '散热片螺丝要拧紧，让散热片和硬盘充分接触' },
    ],
  },
  {
    id: 'post.m2HeatsinkOff', repairStep: boardRepair('s.m2Return'), when: { all: [latched, onDesk] }, severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '固态上方的散热片还在桌面上。',
    explanation: '缺少散热片时，固态在持续高负载下的温度可能更高。断电后检查导热垫，对准两根螺柱装回散热片，再拧紧螺丝。',
    demo: bootDemo({ base: 's.m2Return', actions: [] }, 's.coolerHookScrews'),
    sources: [...m2Manual('1-15 页，步骤 4–6'), { id: 'kingston.ssdCooling', note: '散热片导出芯片热量，有助于缓解持续负载时的热节流' }],
  },
  {
    id: 'post.m2NotLocked', repairStep: boardRepair('s.m2Lock'), when: { all: [hasSsd, { not: mouth }, { not: latched }] }, severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '固态尾部还没有用卡扣固定。', explanation: '断电后确认金手指已插到底。一手压平盘尾，另一手顺时针转扣固定。',
    demo: bootDemo({ base: 's.m2Lock', actions: [] }, 's.coolerHookScrews'), sources: [...m2Manual('1-14 页，图 3C–E'), { id: 'community.hardwareTea.m2' }],
  },
  {
    id: 'post.m2Absent', repairStep: [...openCaseForRepair, ...uncoverM2,
      { when: not(isSet(m2LatchOpen)), step: 's.m2LatchOpen' }, { when: all(), step: 's.m2Insert' }],
    when: emptySlot, severity: 'warning', outcome: 'ok', certainty: 'hint',
    message: '没有安装固态硬盘。', explanation: '本例没有其他启动设备。仍可进 BIOS。BOOT 黄绿灯可能常亮。',
    demo: bootDemo({ base: 's.m2Loosen', actions: [] }, 's.coolerHookScrews'), sources: [{ id: 'asus.ledFAQ', note: 'D 节，启动设备检查' }, { id: 'asus.m2Spec' }],
  },
  { id: 'post.m2Mouth', when: mouth, repairStep: boardRepair('s.m2Insert'), severity: 'warning', outcome: 'ok', certainty: 'confirmed',
    message: '固态已放到槽口，还没有推到底。', explanation: '断电后沿盘面推到底，再压平并锁住盘尾。',
    demo: bootDemo({ base: 's.m2Insert', actions: [put('m2ssd', 'mb.m2_1')] }, 's.coolerHookScrews'), sources: m2Manual('1-14 页图 3D、3E') },
  ...coolerWarnings,
  {
    id: 'post.extraStandoff', repairStep: openCaseForRepair, rework: standoffRepair, when: boardOverExtraPost, severity: 'fatal', outcome: 'paused', certainty: 'confirmed',
    message: '主板已落平，板下有多余金属柱。',
    explanation: '金属柱可能碰到板背引脚或焊点，造成短路。拔下电源线，拆下主板，移走多余金属柱后再装回。',
    sources: [{ id: 'intel.misplacedStandoff', note: '印刷第 46 页，电源指示灯不亮的排查项' },
      { id: 'asus.standoffFAQ', note: '第二部分步骤 2' }],
    demo: fromComplete(
      { type: 'remove', part: 'atx24Mb' }, { type: 'remove', part: 'epsCpu' },
      { type: 'remove', part: 'pcieGpu' }, ...loosenPciScrews, doAction('pcieLatch.open'), doAction('gpu.lift'), { type: 'remove', part: 'gpu' },
      { type: 'remove', part: 'frontFanLowerPlug' }, { type: 'remove', part: 'rearFanPlug' },
      ...frontPanelParts.map(part => ({ type: 'remove' as const, part: part.id })),
      ...screwHoles.flatMap(h => turns(boardScrew(h), 1, 0)), { type: 'remove', part: 'mbScrews' },
      doAction('case.board.lift'), doAction('case.board.pull'), put('motherboard', 'desk.board'),
      ...extraStandoffDemo.actions, put('mbScrews', 'mb.screws'), ...screwHoles.flatMap(h => turns(boardScrew(h), 1, 2)),
      put('epsCpu', 'mb.atx12v1'), put('atx24Mb', 'mb.atxPwr'), ...seatGpu, ...tightenPciScrews, ...connectGpuPower,
      ...frontPanelSteps.flatMap(step => step.solution), put('frontFanLowerPlug', 'mb.fan.CHA_FAN2'), put('rearFanPlug', 'mb.fan.CHA_FAN1'),
    ),
  },
]
