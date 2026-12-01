import { rearAirflowRefs } from './fans'
import { frontPanelMistakes } from './frontpanel'
import { atxRefs, pcieRefs, psuInserted, sixOnly } from './cables'
import { all, any, bothClips, difference, directionRefs, doAction, fanRefs, fanReversed, fanSeated, fanSlot, filmRefs,
  headerRefs, headerSlot, not, pasteRefs, put, springRefs, technique, towerDesk, towerReversed, towerSeated, towerSlot, turns } from './cooler'
import { psuOrientationRefs } from './psu'
import { clip, film, paste, spring } from './flags'
import { hasSsd, m2Do, m2Film, m2Manual, onBoard } from './m2'
import type { Cond, Demo, MistakeDef } from '../../engine/types'
import { dimmEnds, dimmNames, isSet, latchEnds, latchOpen, lever, plate, seatFlag, type DimmName } from './flags'
import { openDimmLatches, openLatchHint } from './dimm-interactions'
import { cpuPlaced, dimmSlot, latchesOpen, seated } from './slots'
import { atxHoles, screwHoles, emptyCentre, plainCentre, misplacedLocator, locatorAt, threaded, looseAt, boardInCase, boardPhase, extraHolesUnderBoard, holeMatchRefs, locatorRefs, missingAt } from './case'

export const cpuNotLocked: Cond = {
  all: [{ placed: 'cpu' }, { any: [{ flag: lever.locked, is: false }, { flag: plate.flat, is: false }] }],
}

export const unlockedCpuDemo: Demo = {
  base: 's.lockLever', actions: [
    { type: 'do', action: 'lever.pushDown.flatten' }, { type: 'do', action: 'lever.release.toResting' },
  ],
}

const restingRam: Cond = {
  any: dimmNames.map(name => ({ all: [
    { occupied: dimmSlot(name) }, latchesOpen(name),
    { not: isSet(dimmSlot(name) + '.ejected') }, ...dimmEnds.map(end => ({ flag: seatFlag(name, end), is: false })),
  ] })),
}
export const outsideRecommendedPair: Cond = {
  all: [
    { placed: 'ram1' }, { placed: 'ram2' },
    { not: { all: [{ occupied: dimmSlot('A2') }, { occupied: dimmSlot('B2') }] } },
  ],
}

export const sameChannel = any(...(['A', 'B'] as const).map(channel =>
  all({ occupied: 'mb.dimm.' + channel + '1' }, { occupied: 'mb.dimm.' + channel + '2' })))
export const crossChannelPair = all(outsideRecommendedPair, not(sameChannel))
export const singleOutsideA2 = all(any({ placed: 'ram1' }, { placed: 'ram2' }),
  not(all({ placed: 'ram1' }, { placed: 'ram2' })), not({ occupied: dimmSlot('A2') }))
export const sameChannelText = '两根内存在同一通道，另一通道为空。两根推荐 A2 和 B2。'
export const otherPairText = '两根内存各占一个通道。本板推荐双条装在 A2 和 B2。'
export const singleDimmText = '只装一根内存时，本板首选 A2。'

function restingDemo(name: DimmName): Demo {
  return {
    base: 's.ram', actions: [
      ...openDimmLatches(name),
      { type: 'place', part: 'ram1', slot: dimmSlot(name), rotation: 0 },
    ],
  }
}
export const unseatedDemo = restingDemo('A2')
export const otherPairDemo: Demo = {
  base: 'complete',
  actions: [
    ...openDimmLatches('B2', 'open.eject'), ...openDimmLatches('B1'),
    { type: 'place', part: 'ram2', slot: dimmSlot('B1'), rotation: 0 },
    { type: 'do', action: 'dimm.B1.press' },
  ],
}

export const sameChannelDemo: Demo = { base: 'complete', actions: [
  ...openDimmLatches('B2', 'open.eject'), ...openDimmLatches('A1'), put('ram2', dimmSlot('A1')), doAction('dimm.A1.press'),
] }
export const singleDimmDemo: Demo = { base: 'complete', actions: [
  ...openDimmLatches('A2', 'open.eject'), { type: 'remove', part: 'ram1' },
] }

function manualLatchMistake(name: DimmName): MistakeDef {
  const slot = dimmSlot(name)
  const demo = restingDemo(name)
  return {
    id: 'ram.manualLatch.' + name, when: { all: [{ occupied: slot }, { any: latchEnds[slot].map(end => ({
      all: [{ flag: latchOpen(name, end), is: false }, { flag: seatFlag(name, end), is: false }],
    })) }] },
    hint: openLatchHint, certainty: 'hint',
    demo: { ...demo, actions: [...demo.actions, { type: 'do', action: `latch.${name}.close` }] },
    sources: [{ id: 'community.hardwareTea.ram', note: 'P4 约 1:01–1:27，活动卡扣自动扣合' },
      { id: 'asus.ramSeat', note: '1-13 页，图 2A、2B' }],
  }
}

export const coveredFilm: Cond = { all: [hasSsd, onBoard, isSet(m2Film)] }
export const coveredFilmDemo: Demo = { base: 's.m2Film', actions: [m2Do('m2.heatsink.return')] }

const seatBoard = [put('motherboard', 'case.tray'), doAction('case.board.push'), doAction('case.board.seat')]
export const extraStandoffDemo: Demo = { base: 's.boardIntoCase', actions: [
  put('standoff.spare', 'case.hole.B'), ...turns('case.hole.B', 1, 2, 3), ...seatBoard,
] }
export const boardOverExtraPost = all(boardInCase, isSet(boardPhase.seated), any(...extraHolesUnderBoard.map(h => ({ occupied: 'case.hole.' + h }))))

const tower = put('cooler', towerSlot)
const peeled = [put('cooler', towerDesk), doAction('cooler.film.peel')]
const demoBefore = (step: string, ...actions: Demo['actions']): Demo => ({ base: 's.cooler' + step, actions })
export const coolerMistakes = {
  filmOn: { when: all(towerSeated, isSet(film)), hint: '底座保护膜还在。真机不要这样通电。拆下塔体，将底座朝上放到桌面，揭净后再装。',
    certainty: 'confirmed', demo: demoBefore('Film', tower), sources: [...filmRefs, { id: 'intel.film' }] },
  noPaste: { when: all(towerSeated, isSet(paste.none)), hint: '底座和顶盖间还没有导热硅脂。真机不要这样通电。拆下塔体，清洁接触面，重新涂好再装。',
    certainty: 'confirmed', demo: demoBefore('Paste', ...peeled, tower), sources: [...pasteRefs, { id: 'amd.tim' }] },
  thinPaste: { when: all(towerSeated, isSet(paste.stroke1)), hint: '只画了一笔，硅脂覆盖可能不足。重装时清洁两面，再按教程涂细 X。',
    certainty: 'hint', demo: demoBefore('Paste', doAction('cooler.paste.stroke1'), ...peeled, tower), sources: [...pasteRefs, { id: 'intel.paste' }] },
  oldPaste: { when: all(towerSeated, isSet(paste.used)), hint: '已压开的旧硅脂还在。揭起塔体后，擦净顶盖和底座，重新涂硅脂。',
    certainty: 'confirmed', demo: demoBefore('Springs', put('cooler', towerDesk), tower), sources: [...pasteRefs, { id: 'amd.tim' }] },
  uneven: { when: all(towerSeated, any(...[-4, -3, 3, 4].map(difference))), hint: '换到另一边拧，让两边一起往下走。',
    certainty: 'hint', demo: demoBefore('Springs', ...turns(spring('E'), 1, 2, 3)), sources: [...springRefs, technique] },
  towerReversed: { when: towerReversed, hint: '塔体与说明书的偏移方向相反。看塔顶标志，让长方块朝后置 I/O，两枚小方块朝内存。',
    certainty: 'confirmed', demo: demoBefore('Tower', put('cooler', towerSlot, 180)), sources: directionRefs },
  fanReversed: { when: all(fanSeated, any(all(towerReversed, not(fanReversed)), all(not(towerReversed), fanReversed))),
    hint: '气流正吹向内存。核对风扇与塔体的朝向，让风从内存侧穿塔吹向后置接口。',
    certainty: 'hint', demo: demoBefore('Fan', put('coolerFan', fanSlot, 180)), sources: [...fanRefs, { id: 'noctua.airflow' }, technique] },
  oneClip: { when: all(fanSeated, any(isSet(clip('E')), isSet(clip('W'))), not(bothClips)), hint: '风扇只有一侧扣住，再将另一侧钢丝扣拉进鳍片凹槽。',
    certainty: 'confirmed', demo: demoBefore('Clips', doAction(clip('E') + '.close')), sources: fanRefs },
  fanHeader: { when: all({ placed: 'coolerFanPlug' }, not({ placed: 'coolerFanPlug', in: headerSlot('CPU_FAN') })), hint: '核对接口丝印，这根主风扇线应接 CPU_FAN。',
    certainty: 'confirmed', demo: demoBefore('Plug', put('coolerFanPlug', headerSlot('CPU_OPT'))), sources: headerRefs },
} satisfies Record<string, Omit<MistakeDef, 'id'>>

export const mistakes: MistakeDef[] = [
  {
    id: 'cpu.leverLoose', when: { all: [cpuPlaced, isSet(lever.sprung)] },
    hint: '压杆还没勾住。确认 CPU 放平、载板合好，重新压到底，把末端向内勾进挂钩再松手。',
    certainty: 'confirmed', demo: unlockedCpuDemo,
    sources: [{ id: 'asus.cpuLock', note: '图 4–5' }, { id: 'asus.am5' }],
  },
  {
    id: 'ram.unseated', when: restingRam,
    hint: '内存还放在槽口上。对准缺口，把两头都压到底。卡扣端会自动扣合，再检查两端是否齐平。',
    certainty: 'confirmed', demo: unseatedDemo,
    sources: [
      { id: 'asus.ramSeat', note: '安装图 2' },
      { id: 'asus.ledFAQ', note: 'B 节第 1 项：两端完全插入' }, { id: 'community.hardwareTea.ram' },
    ],
  },
  ...dimmNames.map(manualLatchMistake),
  ...[
    { id: 'ram.sameChannel', when: sameChannel, hint: sameChannelText, demo: sameChannelDemo },
    { id: 'ram.otherPair', when: crossChannelPair, hint: otherPairText, demo: otherPairDemo },
    { id: 'ram.singleDimm', when: all(singleOutsideA2, any(...dimmNames.map(name => all({ occupied: dimmSlot(name) }, seated(name))))), hint: singleDimmText, demo: singleDimmDemo },
  ].map(rule => ({ ...rule, certainty: 'confirmed' as const, sources: [{ id: 'asus.ramSlots' }] })),
  {
    id: 'm2.filmOn', when: coveredFilm, hint: '导热垫上的保护膜撕了吗？',
    certainty: 'confirmed', demo: coveredFilmDemo, sources: m2Manual('1-15 页，步骤 4'),
  },
  ...Object.entries(coolerMistakes).map(([name, rule]) => ({ id: 'cooler.' + name, ...rule })),
  { id: 'cables.atx10Missing', when: all({ placed: 'atx24Psu' }, not({ placed: 'atx10' })),
    deferDuring: { step: 's.atx24Psu', when: not(psuInserted) }, certainty: 'hint',
    hint: '主板 24 针线的电源端有两个头，18 针和 10 针都要插。把同一根线的 10 针头插进旁边空座。若电源已入仓，先断电并解除已接的板端和显卡端，再松框抽回仓口。',
    demo: { base: 's.atx24Psu', actions: [put('atx24Psu', 'psu.mb18'), put('psu', 'case.psu'), doAction('case.psu.push')] }, sources: atxRefs },
  { id: 'cables.pcie6Only', when: sixOnly, certainty: 'hint',
    hint: '显卡要接满 8 针：断电拔线。按扣握壳拔出整头，两半并齐后整头插回。',
    demo: { base: 's.fpPwr', legacyFlags: { 'pcie.twoSeated': false }, actions: [] }, sources: pcieRefs },
  { id: 'psu.fanUp', when: all(psuInserted, { placed: 'psu', rotation: 180 }), certainty: 'confirmed',
    hint: 'North 底部有滤网进风口。留出进风空间，让电源风扇朝下。', sources: psuOrientationRefs,
    demo: { base: 's.psuInsert', actions: [put('psu', 'case.psu', 180), doAction('case.psu.push')] } },
  { id: 'case.extraStandoff', when: boardOverExtraPost, certainty: 'confirmed', sources: holeMatchRefs,
    hint: '板下有多余金属柱，可能碰到主板背面的引脚或焊点。', demo: extraStandoffDemo },
  { id: 'case.missingStandoff', when: all(boardInCase, any(...screwHoles.map(missingAt))), certainty: 'confirmed',
    hint: '这个孔下面没有螺丝柱。', sources: holeMatchRefs, demo: { base: 's.boardIntoCase', actions: [
      ...turns('case.hole.F', 2, 1, 0), { type: 'remove', part: 'standoff.F' }, ...seatBoard,
    ] } },
  { id: 'case.emptyH', when: missingAt('H'), hint: emptyCentre, certainty: 'hint', sources: locatorRefs,
    demo: { base: 's.boardIntoCase', actions: [...turns('case.hole.H', 2, 1, 0), { type: 'remove', part: 'standoff.H' }] } },
  { id: 'case.plainH', when: threaded('H'), hint: plainCentre, certainty: 'hint', sources: locatorRefs,
    demo: { base: 's.boardIntoCase', actions: [...turns('case.hole.H', 2, 1, 0), { type: 'remove', part: 'standoff.H' },
      put('standoff.spare', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3)] } },
  { id: 'case.locatorElsewhere', when: all({ placed: 'standoff.H' }, not(locatorAt('H'))), hint: misplacedLocator,
    certainty: 'hint', sources: locatorRefs, demo: { base: 's.boardIntoCase', actions: [
      ...turns('case.hole.H', 2, 1, 0), put('standoff.H', 'case.hole.B')] } },
  { id: 'case.loosePost', when: any(...[...atxHoles, ...extraHolesUnderBoard].map(looseAt)), hint: '柱还没拧紧。先在空托盘上核对柱位，再拧紧。',
    certainty: 'confirmed', sources: holeMatchRefs, demo: { base: 's.boardIntoCase', actions: turns('case.hole.H', 2) } },
  ...frontPanelMistakes,
  { id: 'rearFanReversed', when: { placed: 'rearFan', in: 'case.rearFan', rotation: 180 },
    hint: '后扇装反了。获电转动时会向箱内送风。', certainty: 'hint',
    demo: { base: 's.rearFan', actions: [put('rearFan', 'case.rearFan', 180)] }, sources: rearAirflowRefs },
]
