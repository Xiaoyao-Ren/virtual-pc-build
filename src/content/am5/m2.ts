import { transferStages } from './case'
import type {
  Action, ActionDef, Cond, GestureStage, LiveTrack, PartDef, PivotPoses, SlotDef, SourceRef, Transform, Vec3,
} from '../../engine/types'
import {
  isSet, m2Film, m2Heatsink, m2LatchOpen, m2PadSlot, m2Screw, m2ScrewIds, m2Slot, m2Ssd, selectPosition, type ScrewId,
} from './flags'

export { m2Film, m2Heatsink, m2LatchOpen, m2Screw, m2Ssd }
export const m2Parts: PartDef[] = [
  { id: 'm2ssd', kind: 'm2', name: 'M.2 固态硬盘', model: 'ssd_m2_2280', slotKinds: ['m2'], autoAlign: true },
  { id: 'm2pad', kind: 'm2pad', name: 'M.2 橡胶垫', model: 'm2_rubber_pad', slotKinds: ['m2pad'] },
]

export const onBoard = isSet(m2Heatsink.onBoard), onDesk = isSet(m2Heatsink.onDesk)
export const hasSsd: Cond = { occupied: m2Slot }
export const emptySlot: Cond = { not: hasSsd }
export const latched = isSet(m2Ssd.latched)
const inserted = isSet(m2Ssd.inserted), pressed = isSet(m2Ssd.pressed), open = isSet(m2LatchOpen)
export const mouth: Cond = { all: [hasSsd, { not: { any: [inserted, pressed, latched] } }] }
const padAccessible: Cond = { all: [onDesk, emptySlot] }
export const m2Slots: SlotDef[] = [
  { id: m2Slot, kind: 'm2', host: 'motherboard', requires: onDesk,
    blockedReason: '先拿下短散热片，露出 M.2 接口。', validRotation: 0,
    removeRequires: { all: [onDesk, { not: latched }, { not: pressed }] },
    removeBlockedReason: '先拿下散热片，转开卡扣。等盘尾抬起，沿盘的长轴向外拔出。',
    resetOnVacate: Object.values(m2Ssd) },
  { id: m2PadSlot, kind: 'm2pad', setOnPlace: { 'skip.m2Pad': false }, host: 'motherboard', requires: padAccessible, removeRequires: padAccessible,
    blockedReason: '先拿下散热片，在放入固态之前垫好橡胶垫。', removeBlockedReason: '先拿下散热片和固态，再取出附加橡胶垫。' },
]

export const m2Manual = (note: string): SourceRef[] => [{ id: 'asus.m2', note }]
const opening = m2Manual('1-14 页，步骤 1–2')
const closing = m2Manual('1-15 页，步骤 5–6')
const fitting = [...m2Manual('1-14 页，图 3C–E'), { id: 'community.hardwareTea.m2' }]
export const m2Model = {
  insertDeg: 20, mouthMm: 3.5, openDeg: 90, pitchMm: 0.4, turns: 3,
  desk: { anchor: 'home', pos: [-0.005, -0.002866207496076822, -0.183],
    rot: [{ axis: 'x', deg: 171.50839305858798 }, { axis: 'z', deg: 0.3421753664398822 }] } satisfies Transform,
}
const pivot = (piece: string) => 'PIVOT_' + m2Slot + '.' + piece
const handle = (piece: string) => 'HANDLE_' + m2Slot + '.' + piece
const body = 'HANDLE_ssd.body'
const tilt = 'PIVOT_ssd.tilt', slide = 'PIVOT_ssd.slide'
const angle = (axis: 'x' | 'y', deg: number): Transform => ({ rot: [{ axis, deg }] })
const flat = angle('x', 0), inclined = angle('x', m2Model.insertDeg)
const shut = angle('y', 0), swung = angle('y', m2Model.openDeg)
const seated: Transform = { pos: [0, 0, 0] }, outside: Transform = { pos: [0, 0, m2Model.mouthMm / 1000] }
const mounted: Transform = { pos: [0, 0, 0], rot: [{ axis: 'x', deg: 0 }, { axis: 'z', deg: 0 }] }
const desk = m2Model.desk
const peeled: Transform = { visible: false, pos: [0.09, -0.016, 0] }
const always: Cond = { all: [] }
const phases = (part: string, node: string, when: Cond, active: Transform, rest: Transform): PivotPoses =>
  ({ part, node, rules: [{ when, pose: active }, { when: always, pose: rest }] })

export const m2Poses: PivotPoses[] = [
  phases('motherboard', pivot('heatsink'), onDesk, desk, mounted),
  phases('motherboard', pivot('film'), isSet(m2Film), { visible: true }, peeled),
  phases('motherboard', pivot('latch'), open, swung, shut),
  phases('m2ssd', tilt, { any: [mouth, inserted] }, inclined, flat),
  phases('m2ssd', slide, mouth, outside, seated),
]
export const m2Actions: ActionDef[] = []
export const m2Gestures: GestureStage[] = []
const levels = [0, 1, 2, 3] as const
type Level = typeof levels[number]
const turnKey = (k: Level) => `turn${k}` as const
const screwPose = (k: Level): Transform => ({
  rot: [{ axis: 'y', deg: (m2Model.turns - k) * 360 }],
  pos: [0, (m2Model.turns - k) * m2Model.pitchMm / 1000, 0],
})
const bothAt = (k: Level): Cond => ({ all: m2ScrewIds.map(id => isSet(m2Screw(id)[turnKey(k)])) })
export const bothLoose = bothAt(0), bothTight = bothAt(3)
const screwAction = (id: ScrewId, k: Level) => 'm2.screw' + id + '.to' + k

for (const id of m2ScrewIds) {
  const piece = 'screw' + id, flags = m2Screw(id), node = pivot(piece)
  m2Poses.push({ part: 'motherboard', node, rules: [
    ...levels.slice(0, -1).map(k => ({ when: isSet(flags[turnKey(k)]), pose: screwPose(k) })),
    { when: always, pose: screwPose(3) },
  ] })
  for (const to of levels) {
    const action = screwAction(id, to)
    const neighbors = levels.filter(k => Math.abs(k - to) === 1)
    m2Actions.push({ id: action, sound: to === m2Model.turns ? 'tight' : 'ratchet', label: '转动散热片螺丝 ' + id, host: 'motherboard', handle: handle(piece),
      requires: { all: [onBoard, { any: neighbors.map(k => isSet(flags[turnKey(k)])) }] },
      blockedReason: '将散热片放在主板的螺柱上，再逐圈拧动螺丝。', set: selectPosition(flags, turnKey(to)),
      sources: [...opening, ...closing] })
    for (const from of neighbors) {
      const turn = to > from ? 1 : -1
      const label = turn === 1 ? '顺时针转圈拧紧' : '逆时针转圈拧松'
      const wrongHint = from === 0 ? '这颗螺丝已经完全松开。' : from === 3 ? '这颗螺丝已经拧紧。' : label + '。'
      m2Gestures.push({ id: action + '.from' + from, action, part: 'motherboard', handle: handle(piece),
        when: { all: [onBoard, isSet(flags[turnKey(from)])] }, label, wrongHint, axis: [0, 1, 0], turn,
        distance: 1, live: [{ node, from: screwPose(from), to: screwPose(to) }] })
    }
  }
}

type Move = Pick<GestureStage, 'id' | 'axis' | 'distance' | 'when' | 'live' | 'wrongHint' | 'sound' | 'dragOff' | 'withdrawal'> & {
  piece: string; label: string; set: ActionDef['set']; sources: SourceRef[]
}
function move({ piece, sources, set, ...stage }: Move, transfer?: 'lift' | 'return') {
  const part = piece === 'ssd' ? 'm2ssd' : 'motherboard'
  const grip = piece === 'ssd' ? body : handle(piece)
  m2Actions.push({ id: stage.id, label: stage.label, host: part, handle: grip, requires: stage.when,
    blockedReason: stage.wrongHint, set, sources })
  const gesture = { ...stage, action: stage.id, part, handle: grip }
  m2Gestures.push(...(transfer ? transferStages(gesture, desk, transfer === 'return') : [gesture]))
}

// Keep the cover level until it clears its posts, and carry it above the fitted DIMMs.
const overBoard: Transform = { ...mounted, pos: [0, 0.06, 0] }
const overDesk: Transform = { ...desk, pos: [desk.pos[0], 0.06, desk.pos[2]] }
// Direction from the desk to the posts in the flipped handle's local frame.
const returnAxis: Vec3 = [0.028, 0.13, -1]
move({ id: 'm2.heatsink.lift', piece: 'heatsink', label: '提起短散热片', axis: [0, 1, 0], distance: 0.045,
  when: { all: [onBoard, bothLoose] }, set: selectPosition(m2Heatsink, 'onDesk'), sources: opening,
  wrongHint: '把短散热片两端的螺丝都拧松，再向上提起。',
  live: [{ node: pivot('heatsink'), from: mounted, via: [overBoard, overDesk], to: desk }] }, 'lift')
move({ id: 'm2.heatsink.return', piece: 'heatsink', label: '将散热片拖回主板', axis: returnAxis, distance: 0.10,
  when: { all: [onDesk, { any: [emptySlot, latched] }] }, set: selectPosition(m2Heatsink, 'onBoard'), sources: closing,
  wrongHint: '握住散热片边缘，向主板上的两根螺柱拖动。',
  live: [{ node: pivot('heatsink'), from: desk, via: [overDesk, overBoard], to: mounted }] }, 'return')
function blockedReturn(id: string, phase: Cond, wrongHint: string) {
  return transferStages({ id, part: 'motherboard', handle: handle('heatsink'), when: { all: [onDesk, phase] },
    axis: returnAxis, distance: 0.10, live: [], sources: [...fitting, ...closing], wrongHint }, desk, true)
}
m2Gestures.push(
  ...blockedReturn('m2.heatsink.blocked.mouth', mouth, '固态还在槽口。先沿盘面推到底，压平并锁住盘尾，再装回散热片。也可以先抽出固态。'),
  ...blockedReturn('m2.heatsink.blocked', inserted, '固态还翘着，散热片会顶在固态上。先把固态压平，再转卡扣锁住。'),
  ...blockedReturn('m2.heatsink.blocked.pressed', pressed, '保持按住盘尾，转动卡扣锁住固态，再装回散热片。'),
)
move({ id: 'm2.film.peel', sound: 'peel', piece: 'film', label: '沿导热垫长边揭膜', axis: [1, 0, 0], distance: 0.06,
  when: { all: [onDesk, isSet(m2Film)] }, set: { [m2Film]: false }, sources: m2Manual('1-15 页，步骤 4'),
  wrongHint: '抓住保护膜翘起的一角，沿导热垫的长边向另一端揭开。',
  live: [{ node: pivot('film'), from: { visible: true }, to: peeled }] })

const openLatch: LiveTrack = { node: pivot('latch'), from: shut, to: swung }
const closeLatch: LiveTrack = { node: pivot('latch'), from: swung, to: shut }
move({ id: 'm2.latch.open', sound: 'click', piece: 'latch', label: '逆时针转开卡扣', axis: [-1, 0, 0], distance: 0.04,
  when: { all: [onDesk, { not: open }, { not: latched }] }, set: { [m2LatchOpen]: true },
  live: [openLatch], sources: fitting, wrongHint: '沿手柄的切向拨开，让手柄指向远离插槽的一侧。' })
move({ id: 'm2.latch.close', sound: 'click', piece: 'latch', label: '顺时针合上卡扣', axis: [1, 0, 0], distance: 0.04,
  when: { all: [onDesk, open, { not: pressed }] }, set: { [m2LatchOpen]: false },
  live: [closeLatch], sources: fitting, wrongHint: '沿手柄的切向顺时针合上卡扣。' })
move({ id: 'm2.ssd.insert', dragOff: true, withdrawal: { hint: '沿盘的长轴向外拔出。' }, piece: 'ssd', label: '沿长轴斜插到底', axis: [0, 0, 1], distance: 0.04,
  when: { all: [onDesk, mouth] }, set: selectPosition(m2Ssd, 'inserted'), sources: fitting,
  live: [{ node: slide, from: outside, to: seated }], wrongHint: '捏住固态边缘，沿盘面朝接口推到底。' })
move({ id: 'm2.ssd.press', piece: 'ssd', label: '压平固态尾部并保持', axis: [0, -1, 0], distance: 0.045,
  when: { all: [onDesk, hasSsd, inserted, open] }, set: selectPosition(m2Ssd, 'pressed'), sources: fitting,
  live: [{ node: tilt, from: inclined, to: flat }], wrongHint: '先插到底并转开卡扣，再朝主板压住尾部。' })
m2Gestures.push({ id: 'm2.ssd.press.blocked', part: 'm2ssd', handle: body, axis: [0, -1, 0], distance: 0.045,
  when: { all: [onDesk, inserted, { not: open }] }, live: [], sources: fitting,
  wrongHint: '卡扣挡住了固态尾部，先把卡扣转开。' })
move({ id: 'm2.ssd.lock', piece: 'ssd', label: '保持按压，顺时针转扣', axis: [1, 0, 0], distance: 0.04,
  when: { all: [onDesk, hasSsd, pressed, open] }, set: { ...selectPosition(m2Ssd, 'latched'), [m2LatchOpen]: false },
  sources: fitting, sound: 'click', live: [{ ...closeLatch, part: 'motherboard' }],
  wrongHint: '继续按住盘尾，沿卡扣合上的方向拖动。' })
m2Actions.push({ id: 'm2.ssd.spring', host: 'm2ssd', handle: body, label: '松手让固态尾部弹起',
  requires: pressed, blockedReason: '盘尾压平但还未固定时，松手会弹起。', set: selectPosition(m2Ssd, 'inserted'), sources: fitting })
move({ id: 'm2.latch.release', sound: 'click', piece: 'latch', label: '转开卡扣，让盘尾弹起', axis: [-1, 0, 0], distance: 0.04,
  when: { all: [onDesk, hasSsd, latched] }, set: { ...selectPosition(m2Ssd, 'inserted'), [m2LatchOpen]: true },
  sources: fitting, live: [{ ...openLatch, range: [0, 0.65] },
    { part: 'm2ssd', node: tilt, from: flat, to: inclined, range: [0.65, 1] }],
  wrongHint: '先移开散热片，再逆时针转开固定盘尾的卡扣。' })

export const m2Do = (action: string): Action => ({ type: 'do', action })
export const turnScrews = (direction: 1 | -1) => m2ScrewIds.flatMap(id =>
  (direction === 1 ? [1, 2, 3] as const : [2, 1, 0] as const).map(k => m2Do(screwAction(id, k))))
