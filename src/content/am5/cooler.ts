import { boardFanHeader, chaHeaders } from './fans'
import type {
  Action, ActionDef, Blocker, Cond, GestureStage, PartDef, PivotPoses, Rotation, SlotDef, SourceRef, Transform, Vec3,
} from '../../engine/types'
import { bracketScrew, clip, coverStored, ends, film, hookId, hookPositions, hookScrew, isSet, lever, paste, plate,
  selectPosition, sides, spring } from './flags'
import { transferStages } from './case'
import { screwTurns } from './screws'

export const coolerManual = (note: string): SourceRef[] => [{ id: 'thermalright.ba120se', note }]
export const hookRefs = [...coolerManual('AMD 上左图拆四颗原装螺丝，上中图取下两座并保留背板'), { id: 'ek.am5', note: 'AM5 背板结构' }]
export const barRefs = coolerManual('配件 H、D、F 与 AMD 上右图')
export const towerLiftHint = '确认两颗螺丝都脱离螺柱再稳稳提起。若底座仍黏住，停手，按散热器厂商说明解除黏连，勿猛拔。'
export const springRefs = coolerManual('AMD 下中图，两端弹簧压紧件')
export const fanRefs = [...coolerManual('配件 K 与 AMD 下右图，钢丝扣和风扇'), { id: 'thermalright.clipPhoto' }]
export const filmRefs = coolerManual('封面底座保护膜警告')
export const pasteRefs = [...coolerManual('配件 J 与 AMD 下左图'), { id: 'amd.paste', note: 'CPU-7，补涂与清理旧硅脂（AM4 示例）' },
  { id: 'amd.handling', note: 'Thermal Overstress，均匀导热层' }]
export const headerRefs = [...fanRefs, { id: 'asus.fanHeaders', note: '1-2 页布局与 1-3 页第 4 项接口表' }, { id: 'asus.fanError' }]
export const technique = { id: 'community.hardwareTea.cooler', note: '合集 21:23 支架，22:01 小 X，22:44 交替拧，23:15 风向' }
export const directionRefs = [{ id: 'thermalright.ba120se.detail', note: '「裂空」安装方向与内存避让' }, { id: 'thermalright.ba120se.size' }]
export const all = (...conds: Cond[]): Cond => ({ all: conds })
export const any = (...conds: Cond[]): Cond => ({ any: conds })
export const not = (cond: Cond): Cond => ({ not: cond })
export const towerSlot = 'mb.cooler.tower', towerDesk = towerSlot + 'Desk'
export const fanSlot = 'cooler.fan', spacersSlot = 'mb.cooler.spacers'
export const barSlot = (side: string) => 'mb.cooler.bracket' + side
export const barId = (side: string) => 'coolerBracket' + side
export const headerSlot = (header: string) => 'mb.fan.' + header
const placed = (part: string, slot: string): Cond => ({ placed: part, in: slot })
export const towerSeated = placed('cooler', towerSlot), onDesk = placed('cooler', towerDesk)
export const fanSeated = placed('coolerFan', fanSlot), spacersPlaced = placed('coolerSpacers', spacersSlot)
export const barPlaced = (side: string): Cond => ({ occupied: barSlot(side) })
export const isTurn = (id: string, k: number) => isSet(id + '.turn' + k)
const hookAt = (end: string, k: number) => all(...sides.map(side => isTurn(hookScrew(end, side), k)))
export const hooksLoose = all(...ends.map(end => hookAt(end, 0)))
export const hooksOff = all(...ends.map(end => isSet(hookPositions(end).onDesk)))
export const barsOn = all(...sides.map(barPlaced))
const barAt = (side: string, k: number) => all(...ends.map(end => isTurn(bracketScrew(side, end), k)))
export const barsTight = all(barsOn, ...sides.map(side => barAt(side, 2)))
export const springsAt = (k: number) => all(...sides.map(side => isTurn(spring(side), k)))
export const bothClips = all(...sides.map(side => isSet(clip(side))))
export const fanReversed: Cond = { placed: 'coolerFan', in: fanSlot, rotation: 180 }
export const towerReversed: Cond = { placed: 'cooler', in: towerSlot, rotation: 180 }
export const lockedCpu = all(placed('cpu', 'mb.cpuSocket'), isSet(lever.locked), isSet(plate.flat))
// The only fan mount covers the tower's local +X spring, even when the fan is flipped.
const fanCoversSpring: Blocker = { when: fanSeated, reason: '先拆下风扇。', sources: coolerManual('AMD 下中图先拧紧塔体两端弹簧螺丝，下右图再装风扇 B 和钢丝扣 K') }
export const cpuBlocked: Blocker = { when: towerSeated, reason: '先拆下散热器。', sources: [...springRefs, { id: 'asus.cpuOpen' }] }

export const coolerModel = {
  mount: { pitchMm: 0.79375, turns: 2 }, spring: { pitchMm: 0.7, turns: 4 },
  tiltDegPerTurn: Math.atan(0.7 / 76) * 180 / Math.PI,
  closedDeg: { E: 17, W: -17 },
  desk: {
    N: { anchor: 'home', pos: [0.01, -0.00188, -0.0995], rot: [] },
    S: { anchor: 'home', pos: [0.012, -0.00188, -0.1755], rot: [] },
  } satisfies Record<string, Transform>,
  cableLengthMm: 300, // Estimate. The TL-C12C manufacturer's specification gives the connector but no cable length.
}

export const coolerSpacers: PartDef = { id: 'coolerSpacers', kind: 'coolerSpacers', name: '红色胶柱 ×4', model: 'cooler_spacers', slotKinds: ['coolerSpacers'], autoAlign: true }
function bracket(side: 'E' | 'W'): PartDef {
  return { id: barId(side), kind: 'coolerBracket', name: '金属支架 D', model: 'cooler_bracket', slotKinds: ['coolerBracket'] }
}
export const coolerBracketE = bracket('E'), coolerBracketW = bracket('W')
export const pasteTube: PartDef = { id: 'pasteTube', kind: 'paste', name: 'TF4 硅脂管', model: 'paste_tube', slotKinds: [], autoAlign: true }
export const cooler: PartDef = { id: 'cooler', bodyGrip: true, grips: ['HANDLE_cooler.body'], kind: 'cooler', name: 'BA120 SE 塔体', model: 'cooler_ba120se', wideFraming: true, slotKinds: ['cooler'], rotations: [0, 180] }
export const coolerFan: PartDef = { id: 'coolerFan', kind: 'coolerFan', name: 'TL-C12C 风扇', model: 'fan_tlc12c', slotKinds: ['coolerFan'], rotations: [0, 180] }
const sideHeaders = chaHeaders.slice(0, 2), bottomHeaders = chaHeaders.slice(2)
function coolerLeadBends(rotation: Rotation, headers: string[], names: string[]) {
  const when = all({ placed: 'coolerFanPlug', in: headers }, { placed: 'cooler', in: towerSlot, rotation })
  return names.map(name => ({ part: 'motherboard', node: 'ROUTE_mb.fan.' + name, when }))
}

export const coolerFanPlug: PartDef = { id: 'coolerFanPlug', kind: 'fanPlug', name: '风扇线', model: 'fan_plug_4pin', slotKinds: ['fanPlug'], grips: ['HANDLE_plug.body'], autoAlign: true,
  tether: { host: 'coolerFan', node: 'CABLE_fan.out', lengthMm: coolerModel.cableLengthMm,
    // Rise above CPU_FAN before bending, leaving the adjacent DIMM and ATX screw J clear.
    approaches: { 'mb.fan.CPU_FAN': [0, .025, -.005] },
    route: [
      ...coolerLeadBends(0, sideHeaders, ['Ram']), ...coolerLeadBends(180, sideHeaders, ['Io']),
      ...coolerLeadBends(0, bottomHeaders, ['DimmCorner']), ...coolerLeadBends(180, bottomHeaders, ['IoFins', 'IoPipes', 'M2Edge']),
      { part: 'motherboard', node: 'ROUTE_mb.fan.UnderCard', when: { placed: 'coolerFanPlug', in: bottomHeaders } },
    ],
    // Land beside the outer frame in either fan orientation, clear of the D bracket and DIMM sockets.
    restOffsets: { outlet: { 0: [-0.002, 0, -0.024], 180: [-0.002, 0, 0.004] } } } }
export const coolerParts = [coolerSpacers, coolerBracketE, coolerBracketW, pasteTube, cooler, coolerFan, coolerFanPlug]

export const coolerSlots: SlotDef[] = [
  { id: spacersSlot, kind: 'coolerSpacers', host: 'motherboard', validRotation: 0, rotationReason: '让四个胶柱对准背板的四个安装孔。', requires: hooksOff, blockedReason: '先取下两条原装挂钩座，再放四个胶柱。',
    removeRequires: not(any(...sides.map(barPlaced))), removeBlockedReason: '先取下两条金属支架，再收起胶柱。',
    snapOffsets: [-0.027, 0.027].flatMap(x => [-0.045, 0.045].map(z => [x, 0, z] as Vec3)), sources: [...hookRefs, ...barRefs] },
  ...sides.map((side): SlotDef => ({
    id: barSlot(side), kind: 'coolerBracket', host: 'motherboard', validRotation: 0, rotationReason: '让支架两端的弯耳朝向 CPU，对准胶柱，中央螺柱朝上。',
    requires: spacersPlaced, blockedReason: '先放好四个红色胶柱，再放支架。',
    removeBlockers: [cpuBlocked], removeRequires: barAt(side, 0), removeBlockedReason: '先完全拧松这条支架两端的螺丝。', sources: barRefs,
  })),
  { id: towerSlot, kind: 'cooler', host: 'motherboard', blockers: [
      { when: not(lockedCpu), reason: '先装好 CPU 并扣紧压杆。', sources: [{ id: 'asus.cpuLock' }] },
      { when: not(isSet(coverStored)), reason: '先取走已弹出的保护盖，露出 CPU 顶盖。', sources: [{ id: 'asus.cpuLock', note: '1-11 页，图 5' }] },
    ],
    requires: barsTight, blockedReason: '装好两条金属支架，将四颗支架螺丝都拧紧，再放塔体。', rotationReason: '让两端弹簧螺丝对准支架中央的螺柱。',
    removeBlockers: [
      { when: { placed: 'coolerFanPlug' }, reason: '先拔下风扇线。', sources: headerRefs },
      { when: fanSeated, reason: '先拆下风扇。', sources: fanRefs },
    ], removeRequires: springsAt(0), removeBlockedReason: '交替拧松两侧弹簧螺丝。' + towerLiftHint,
    setOnVacate: { when: not(isSet(paste.none)), set: selectPosition(paste, 'used') }, sources: [...barRefs, ...springRefs, ...pasteRefs] },
  // The socket sits at the inverted base, 148 mm above the desk. Mark the tower's 87 × 124 mm
  // plan silhouette (fins plus heat-pipe bends) on the desk instead, with a 3 mm margin.
  { id: towerDesk, dropZone: 'desk', kind: 'cooler', host: 'bench', sources: filmRefs,
    marker: { center: [0, 0.1475, 0], size: [0.093, 0.130] } },
  { id: fanSlot, dropZone: { parts: ['cooler'] }, kind: 'coolerFan', host: 'cooler', requires: towerSeated, blockedReason: '本演练在塔体装到主板后开放装扇。',
    removeRequires: not(any(...sides.map(side => isSet(clip(side))))), removeBlockedReason: '先松开风扇两侧的钢丝扣。', sources: fanRefs },
  // Approach over the north edge of the board, alongside the fan and above the VRM heatsink.
  ...['CPU_FAN', 'CPU_OPT', 'AIO_PUMP'].map(id => boardFanHeader(headerSlot(id), [0, .027, -.025], headerRefs)),
]

export const coolerActions: ActionDef[] = []
export const coolerGestures: GestureStage[] = []
export const coolerPoses: PivotPoses[] = []
function tiltPose(delta: number): Transform {
  return { rot: [{ axis: 'z', deg: delta * coolerModel.tiltDegPerTurn }] }
}
const always = all()
const pose = (part: string, node: string, when: Cond, yes: Transform, no: Transform) =>
  coolerPoses.push({ part, node, rules: [{ when, pose: yes }, { when: always, pose: no }] })
type Movement = Omit<GestureStage, 'action'> & { set: ActionDef['set']; blockers?: Blocker[]; sources: SourceRef[]; label: string }
type DeskTransfer = { parked: Transform & { pos: Vec3 }; returning: boolean }
function addGesture(stage: GestureStage, transfer?: DeskTransfer) {
  coolerGestures.push(...(transfer ? transferStages(stage, transfer.parked, transfer.returning) : [stage]))
}
function move({ set, sources, blockers, ...stage }: Movement, transfer?: DeskTransfer) {
  coolerActions.push({ id: stage.id, host: stage.part, handle: stage.handle, label: stage.label, requires: stage.when,
    blockedReason: stage.wrongHint, set, sources, blockers })
  addGesture({ ...stage, action: stage.id }, transfer)
}
function blocked(id: string, part: string, handle: string, when: Cond, wrongHint: string, sources: SourceRef[], transfer?: DeskTransfer) {
  addGesture({ id, part, handle, when, axis: [0, 1, 0], distance: 0.08, wrongHint, sources, live: [] }, transfer)
}
function screw(id: string, part: string, piece: string, mounted: Cond, sources: SourceRef[], options: { spring?: boolean; bracketSlot?: string; cover?: Blocker } = {}) {
  const { spring: springScrew, bracketSlot, cover } = options
  const { pitchMm, turns } = springScrew ? coolerModel.spring : coolerModel.mount
  const reason = springScrew ? '先把塔体放在 CPU 上，让弹簧螺丝对准支架螺柱。' : '先将扣具放回主板，再逐圈拧动螺丝。'
  const { flags: group, node, handle, pose: screwPose, actions, strokes } = screwTurns({ id, part, piece,
    mounted, turns, pitchMm, label: '转动' + (springScrew ? '弹簧' : '固定') + '螺丝', reason, sources, blockers: cover && [cover] })
  coolerActions.push(...actions)
  // The flag group belongs to a hole on the board. Either D bracket can supply its screw mesh.
  const hosts = bracketSlot ? sides.map(barId) : [part]
  for (const host of hosts) {
    let pivot = coolerPoses.find(p => p.node === node && p.part === host)
    if (!pivot) {
      pivot = { part: host, node, rules: [{ when: always, pose: screwPose(0) }] }
      coolerPoses.push(pivot)
    }
    pivot.rules.unshift(...group.map((flag, k) => ({
      when: bracketSlot ? all(placed(host, bracketSlot), isSet(flag)) : isSet(flag), pose: screwPose(k),
    })))
  }
  for (const { stage, from, to } of strokes) {
    if (!springScrew) {
      for (const host of hosts) {
        coolerGestures.push(bracketSlot ? { ...stage, id: stage.id + '.' + host, part: host,
          when: all(placed(host, bracketSlot), stage.when) } : stage)
      }
      continue
    }
    const east = id === spring('E'), other = spring(east ? 'W' : 'E')
    for (let k = 0; k <= turns; k++) {
      coolerGestures.push({ ...stage, id: stage.id + '.other' + k, when: all(stage.when, isTurn(other, k)),
        live: [...stage.live, { node: 'PIVOT_cooler.tilt', from: tiltPose(east ? k - from : from - k), to: tiltPose(east ? k - to : to - k) }] })
    }
  }
  if (cover) {
    for (const host of hosts) blocked(id + '.covered.' + host, host, handle,
      all(bracketSlot ? placed(host, bracketSlot) : mounted, cover.when), cover.reason, cover.sources)
  }
  if (!bracketSlot) blocked(id + '.blocked', part, handle, not(mounted), reason, sources)
}

for (const end of ends) {
  const id = hookId(end), group = hookPositions(end), board = isSet(group.onBoard), desk = isSet(group.onDesk)
  const part = 'motherboard', node = 'PIVOT_' + id, handle = 'HANDLE_' + id
  const rest: Transform = { pos: [0, 0, 0] }, parked = coolerModel.desk[end]
  const via: Transform[] = [{ pos: [0, 0.055, 0] }, { pos: [parked.pos[0], 0.055, parked.pos[2]] }]
  pose(part, node, desk, parked, rest)
  const loose = hookAt(end, 0)
  for (const side of sides) screw(hookScrew(end, side), part, hookScrew(end, side), board, hookRefs)
  move({ id: id + '.lift', part, handle, when: all(board, loose), axis: [0, 1, 0], distance: 0.065, sources: hookRefs,
    label: '向上提起塑料挂钩座', wrongHint: '两颗十字螺丝都松开后，抓住黑色挂钩座向上提。', set: selectPosition(group, 'onDesk'),
    live: [{ node, from: rest, via, to: parked }] }, { parked, returning: false })
  blocked(id + '.held', part, handle, all(board, not(loose)), '先将这条挂钩座两端的螺丝都完全拧松。', hookRefs, { parked, returning: false })
  move({ id: id + '.return', part, handle, when: all(desk, not(spacersPlaced)), axis: [-parked.pos[0], 0, -parked.pos[2]], distance: 0.09,
    sources: hookRefs, label: '放回塑料挂钩座', wrongHint: '从桌面把挂钩座拖回对应的两个背板安装孔。', set: selectPosition(group, 'onBoard'),
    live: [{ node, from: parked, via: [...via].reverse(), to: rest }] }, { parked, returning: true })
  blocked(id + '.occupied', part, handle, all(desk, spacersPlaced), '先取走支架和胶柱，再装回原装挂钩座。', barRefs, { parked, returning: true })
}

for (const side of sides) {
  for (const end of ends) {
    const local = side === 'E' ? end : end === 'N' ? 'S' : 'N'
    screw(bracketScrew(side, end), barId(side), 'bracket.screw' + local, barPlaced(side), barRefs, { bracketSlot: barSlot(side), cover: cpuBlocked })
  }
  screw(spring(side), 'cooler', spring(side), towerSeated, springRefs, { spring: true, cover: side === 'E' ? fanCoversSpring : undefined })
}

export const difference = (d: number): Cond => any(...[0, 1, 2, 3, 4].filter(e => e + d >= 0 && e + d <= 4)
  .map(e => all(isTurn(spring('E'), e), isTurn(spring('W'), e + d))))
// Local +X points east. Tightening the east screw lowers that edge (negative roll).
coolerPoses.push({ part: 'cooler', node: 'PIVOT_cooler.tilt', rules: [-4,-3,-2,-1,1,2,3,4,0].map(d => ({
  when: d ? all(towerSeated, difference(d)) : always, pose: tiltPose(d),
})) })

const filmNode = 'PIVOT_cooler.film'
const linerAway: Transform = { pos: [-0.025, -0.015, 0.035], visible: false }
pose('cooler', filmNode, isSet(film), { visible: true }, linerAway)
move({ id: 'cooler.film.peel', sound: 'peel', part: 'cooler', handle: 'HANDLE_cooler.film', when: all(onDesk, isSet(film)),
  label: '从底座翘角揭膜', axis: [-0.5, -0.3, 1], distance: 0.075, sources: filmRefs,
  wrongHint: '让底座朝上，抓住膜角，沿底面揭向另一端。', set: { [film]: false },
  live: [{ node: filmNode, from: { visible: true }, to: linerAway }] })

const exposedCpu = all(lockedCpu, isSet(coverStored), not(towerSeated))
for (const [layer, cond] of [['stroke1', any(isSet(paste.stroke1), isSet(paste.x))], ['stroke2', isSet(paste.x)], ['used', isSet(paste.used)]] as const) {
  pose('cpu', 'PIVOT_cpu.paste.' + layer, all(not(towerSeated), cond), { visible: true }, { visible: false })
}
const pasteBlockers: Blocker[] = [cpuBlocked,
  { when: isSet(paste.used), reason: '先擦掉旧硅脂。', sources: pasteRefs },
  { when: not(exposedCpu), reason: '先装好 CPU、扣紧压杆并取走保护盖。', sources: [{ id: 'asus.cpuLock' }] },
  { when: isSet(paste.x), reason: '两笔硅脂已经画好。', sources: [...pasteRefs, technique] },
]
for (const [before, after, z] of [['none', 'stroke1', -1], ['stroke1', 'x', 1]] as const) {
  move({ id: 'cooler.paste.' + after, sound: 'spread', part: 'cpu', handle: 'Integrated heat spreader', when: all(exposedCpu, isSet(paste[before])),
    label: after === 'x' ? '沿另一条对角线补上第二笔' : '沿顶盖对角线挤出第一笔', axis: [1, 0, z], distance: 0.085,
    tool: { part: 'pasteTube', surface: towerSlot, start: [-0.008, 0, -z * 0.008], end: [0.008, 0, z * 0.008] },
    wrongHint: '从箭头起点开始划，沿对角线划到箭头末端。', blockers: pasteBlockers, sources: [...pasteRefs, technique],
    set: selectPosition(paste, after), live: [] })
}
move({ id: 'cooler.paste.wipe', sound: 'spread', part: 'cpu', handle: 'PIVOT_cpu.paste.used', when: all(not(towerSeated), isSet(paste.used), { placed: 'cpu' }),
  label: '来回擦拭，代表两面都已清洁', axis: [1, 0, 0], distance: 0.065, roundTrip: true,
  wrongHint: '沿箭头往返一次，代表顶盖和底座都已擦净。', sources: pasteRefs, set: selectPosition(paste, 'none'),
  live: [{ node: 'PIVOT_cpu.paste.used', from: { visible: true }, via: [{ pos: [0.006, 0, 0], visible: true }], to: { visible: false } }] })

for (const side of sides) {
  const node = 'PIVOT_fan.clip' + side, handle = 'HANDLE_fan.clip' + side, flag = clip(side)
  const rules: PivotPoses['rules'] = []
  for (const reversed of [true, false]) {
    const orientation = reversed ? fanReversed : not(fanReversed)
    const clipPose = (closed: boolean): Transform => ({
      pos: [reversed ? -0.020 : 0, 0, 0], rot: [{ axis: 'z', deg: reversed ? 180 : 0 }, { axis: 'y', deg: closed ? coolerModel.closedDeg[side] : 0 }],
    })
    for (const closed of [true, false]) {
      const state = { flag, is: closed }, from = clipPose(closed), to = clipPose(!closed)
      rules.push({ when: !reversed && !closed ? always : all(orientation, state), pose: from })
      const id = flag + (closed ? '.open' : '.close') + (reversed ? '.reversed' : '')
      move({ id, part: 'coolerFan', handle, when: all(fanSeated, orientation, state), live: [{ node, from, to }],
        label: closed ? '向外松开钢丝扣' : '将钢丝扣扣入塔侧凹槽', axis: [0, 0, (side === 'E' ? 1 : -1) * (closed ? -1 : 1)],
        distance: 0.065, wrongHint: closed ? '握住钢丝中间的折弯，向塔侧外方拉开。' : '握住钢丝中间的折弯，向塔侧凹槽扣入。',
        set: { [flag]: !closed }, sources: fanRefs, sound: 'click' })
    }
  }
  coolerPoses.push({ part: 'coolerFan', node, rules })
}

export const doAction = (action: string): Action => ({ type: 'do', action })
export const put = (part: string, slot: string, rotation: Rotation = 0): Action => ({ type: 'place', part, slot, rotation })
export const turns = (id: string, ...levels: number[]) => levels.map(k => doAction(id + '.to' + k))
export const alternating = (tighten: boolean) => (tighten ? [[1], [2, 3], [4]] : [[3, 2], [1, 0]])
  .flatMap(pair => sides.flatMap(side => turns(spring(side), ...pair)))
export const removeCooler: Action[] = [{ type: 'remove', part: 'coolerFanPlug' }, ...sides.map(side => doAction(clip(side) + '.open')),
  { type: 'remove', part: 'coolerFan' }, ...alternating(false), put('cooler', towerDesk)]
