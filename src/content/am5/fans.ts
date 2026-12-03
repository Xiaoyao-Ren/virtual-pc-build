import type { Action, ActionDef, Blocker, Cond, GestureStage, PartDef, PivotPoses, SlotDef, SourceRef, StepDef, Vec3 } from '../../engine/types'
import { boardGlassBlock, glassBlock } from './case-access'
import { isSet, rearFanScrewIds } from './flags'
import { screwTurns } from './screws'
import { frontPanelReady } from './frontpanel'

const upper = 'frontFanUpperPlug', lower = 'frontFanLowerPlug', chain = 'case.frontFan.chain'
const cpuHeaders = ['mb.fan.CPU_FAN', 'mb.fan.CPU_OPT', 'mb.fan.AIO_PUMP']
export const chaHeaders = [1, 2, 3, 4].map(i => 'mb.fan.CHA_FAN' + i)
const north = { id: 'fractal.north', note: '第 19 页图 1、2，两把前扇串接后接到主板' }
const boardHeaderRef = { id: 'asus.fanHeaders', note: '1-2 页板图与 1-3 页第 4 项，四个 CHA_FAN 插座' }
const headerRefs = [north, boardHeaderRef]
const keyed = '让四针插头的导槽对准接口上的定位舌片。'

function caseRoute(name: string, when: Cond = { all: [] }) {
  return { part: 'case', node: 'ROUTE_case.frontFan' + name, when }
}

// The far-side header needs the higher path from the fork to clear the middle board screw.
// The bottom headers sit beyond the graphics card; the CPU headers sit beyond the DIMMs.
const lowerRoute = [
  caseRoute('Fork'), caseRoute('Lower', { not: { placed: lower, in: 'mb.fan.CHA_FAN1' } }),
  caseRoute('North', { placed: lower, in: cpuHeaders }),
  caseRoute('South', { placed: lower, in: ['mb.fan.CHA_FAN3', 'mb.fan.CHA_FAN4'] }),
]
function frontLead(suffix: string, route: ReturnType<typeof caseRoute>[], routeRest: Vec3): NonNullable<PartDef['tether']> {
  // Aspect 14 PWM retail length, used as an estimate for both supplied fans.
  return { host: 'case', node: 'CABLE_case.frontFan' + suffix, lengthMm: 500, diameterMm: 2, route, routeRest }
}

const rear = 'rearFan', rearSlot = 'case.rearFan', screws = 'rearFanScrews', screwSlot = 'case.rearFan.screws'
const lead = 'rearFanPlug'
export const rearMountRefs = [{ id: 'fractal.north', note: '第 27 页左图，后置风扇' },
  { id: 'fractal.aspect12', note: '120 mm 风扇、四枚随附螺丝和 500 mm 引线' }]
export const rearAirflowRefs = [...rearMountRefs,
  { id: 'fractal.aspect12Rear', note: '背面电机支撑筋' },
  { id: 'noctua.airflow', note: '前进后出的机箱风道' }]
export const rearMounted: Cond = { placed: rear, in: rearSlot }
export const boardHeaders = [...cpuHeaders, ...chaHeaders]
export const lowerConnected: Cond = { placed: lower, in: boardHeaders }
export const upperConnected: Cond = { placed: upper, in: boardHeaders }
export const upperChained: Cond = { placed: upper, in: chain }
export const upperPowered: Cond = { any: [upperConnected, { all: [upperChained, lowerConnected] }] }
const rearLeadConnected: Cond = { placed: lead, in: boardHeaders }
export const rearPowered: Cond = { all: [rearMounted, rearLeadConnected] }
export const caseFanRepairs: { when: Cond; step: string }[] = [
  { when: { not: lowerConnected }, step: 's.frontFanHeader' },
  { when: { not: upperPowered }, step: 's.frontFanChain' },
  { when: { all: [rearMounted, { not: rearLeadConnected }] }, step: 's.rearFanPlug' },
]
export const caseFanUnpowered: Cond = { any: caseFanRepairs.map(row => row.when) }
const mountFanFirst = '先把后扇贴到机尾格栅内侧'
const screwsInPlace: Cond = { placed: screws, in: screwSlot }
const screwsAt = (turn: number): Cond => ({ all: rearFanScrewIds.map(id => isSet(id + '.turn' + turn)) })
export const rearFixed: Cond = { all: [screwsInPlace, screwsAt(2)] }
const screwsEngaged: Cond = { all: [screwsInPlace, { not: screwsAt(0) }] }

export const fanParts: PartDef[] = [
  { id: upper, kind: 'caseFanPlug', name: '上前扇风扇线', model: 'fan_plug_4pin', slotKinds: ['fanChain', 'fanPlug'],
    grips: ['HANDLE_plug.body'], autoAlign: true, tether: { ...frontLead('Upper', [
      caseRoute('Upper'), caseRoute('Fork', upperConnected),
      caseRoute('Lower', { all: [upperConnected, { not: { placed: upper, in: chaHeaders[0] } }] }),
      caseRoute('North', { placed: upper, in: cpuHeaders }), caseRoute('South', { placed: upper, in: chaHeaders.slice(2) }),
    ], [.021, 0, .027]), approaches: { [chaHeaders[3]]: [.035, .040, .055] } } },
  { id: lower, kind: 'caseFanPlug', name: '下前扇风扇线', model: 'fan_plug_4pin', slotKinds: ['fanPlug'],
    grips: ['HANDLE_plug.body'], autoAlign: true, tether: frontLead('Lower', lowerRoute, [-.007, 0, .019]) },
  { id: rear, kind: 'caseFan', name: '后置风扇 Aspect 12 PWM', model: 'fan_aspect12', slotKinds: ['rearFan'],
    rotations: [0, 180], grips: ['HANDLE_rearFan.frame'] },
  { id: screws, kind: 'rearFanScrews', name: '风扇螺丝 ×4', model: 'rear_fan_screws', slotKinds: ['rearFanScrews'],
    rotations: [0], autoAlign: true, grips: rearFanScrewIds.map(id => 'HANDLE_' + id) },
  { id: lead, kind: 'caseFanPlug', name: '后扇风扇线', model: 'fan_plug_4pin', slotKinds: ['fanPlug'],
    grips: ['HANDLE_plug.body'], autoAlign: true,
    tether: { host: rear, node: 'CABLE_rearFan.out', lengthMm: 500, diameterMm: 2,
      // With either fan face mounted, the bottom headers can be reached over the graphics card.
      route: [{ part: rear, node: 'ROUTE_rearFan.exit', when: rearMounted },
        { part: 'case', node: 'ROUTE_case.rearFanLower', when: rearMounted },
        { part: 'case', node: 'ROUTE_case.rearFanGpu', when: { placed: lead, in: chaHeaders.slice(2) } }],
      routeRest: [0, -.020, .018] } },
]

// The board can travel while both ends of a daisy chain stay inside the case.
const boardLeads = fanParts.filter(p => p.kind === 'caseFanPlug' && p.slotKinds.includes('fanPlug'))
const atHeader = (slots: string | string[]): Cond => ({ any: boardLeads.map(p => ({ placed: p.id, in: slots })) })
export const unplugCaseFan: Blocker = {
  when: atHeader(boardHeaders), reason: '本演练只绘制了主板入箱落平后的风扇走线。搬板前先拔下接到主板的机箱风扇线。', certainty: 'hint',
  sources: [boardHeaderRef, { id: 'fractal.north', note: '第 19 页前扇接线、第 27 页后扇安装位。搬主板前先断开接到主板的前扇和后扇引线（提示）' }],
}

// Each rule names its plug, so unplugGuidance can mark the actual occupant's grip.
const cpuOccupants = boardLeads.map((part): Blocker => ({
  when: { placed: part.id, in: 'mb.fan.CPU_FAN' }, reason: '先拔下接在 CPU_FAN 上的机箱风扇线', certainty: 'hint', sources: [boardHeaderRef],
}))

export function boardFanHeader(id: string, cableApproach: Vec3, sources: SourceRef[]): SlotDef {
  const blockers = id === 'mb.fan.CPU_FAN' ? [boardGlassBlock, ...cpuOccupants] : [boardGlassBlock]
  return { id, host: 'motherboard', kind: 'fanPlug', marker: { center: [0, 0, 0], size: [.0107, .0054] },
    blockers, removeBlockers: [boardGlassBlock],
    invariant: { any: [frontPanelReady, { not: atHeader(id) }] }, invariantReason: unplugCaseFan.reason,
    validRotation: 0, rotationReason: keyed, cableApproach, sources }
}

// The two bottom headers face the board edge. Enter from under the card and
// clear the board components on the way to the plug's local +Y wire exit.
const chaApproach: Vec3[] = [[0, .035, 0], [0, .035, 0], [0, .010, 0], [.035, .010, .055]]
export const fanSlots: SlotDef[] = [
  { id: chain, host: 'case', kind: 'fanChain', marker: { center: [0, .00595, -.00035], size: [.013, .008] },
    blockers: [glassBlock], removeBlockers: [glassBlock],
    validRotation: 0, rotationReason: '让插头外侧的两条导轨对准串接座口的两道凹槽。', cableApproach: [0, .025, 0], sources: [north] },
  { id: rearSlot, setOnPlace: { 'skip.rearFan': false }, dropZone: { parts: ['case'] }, host: 'case', kind: 'rearFan', blockers: [glassBlock],
    marker: { center: [0, 0, -.0125], size: [.120, .120], plane: 'xy' },
    removeBlockers: [{ when: { placed: lead }, reason: '先拔下风扇线。', sources: rearMountRefs },
      { when: screwsInPlace, reason: '先拧下四颗风扇螺丝', sources: rearMountRefs }, glassBlock], sources: rearMountRefs },
  { id: screwSlot, dropZone: { parts: ['case'] }, host: 'case', kind: 'rearFanScrews',
    snapOffsets: [[-.0525, 0, -.0525], [.0525, 0, .0525], [.0525, 0, -.0525], [-.0525, 0, .0525]],
    invariant: rearMounted, invariantReason: mountFanFirst,
    requires: rearMounted, blockedReason: mountFanFirst,
    removeBlockers: [{ when: screwsEngaged, reason: '先把四颗风扇螺丝拧下来', sources: rearMountRefs }], sources: rearMountRefs },
  ...chaHeaders.map((id, i) => boardFanHeader(id, chaApproach[i], headerRefs)),
]

export const rearFanActions: ActionDef[] = [], rearFanGestures: GestureStage[] = [], rearFanPoses: PivotPoses[] = []
for (const id of rearFanScrewIds) {
  const screw = screwTurns({ id, part: screws, piece: id, mounted: { all: [rearMounted, screwsInPlace] },
    turns: 2, pitchMm: 25.4 / 32, label: '用 PH2 转动风扇螺丝', reason: '先把四颗风扇螺丝放到后扇安装孔上', sources: rearMountRefs })
  rearFanActions.push(...screw.actions)
  rearFanGestures.push(...screw.strokes.map(({ stage, from }) => ({ ...stage, dragOff: from === 0 || undefined })))
  rearFanPoses.push({ part: screws, node: screw.node, rules: [{ when: isSet(screw.flags[0]), pose: screw.pose(0) },
    { when: isSet(screw.flags[1]), pose: screw.pose(1) }, { when: { all: [] }, pose: screw.pose(2) }] })
}

const fitFan: Action = { type: 'place', part: rear, slot: rearSlot, rotation: 0 }
const fitScrews: Action = { type: 'place', part: screws, slot: screwSlot, rotation: 0 }
export function headerSolutions(part: string, preferred: string): Pick<StepDef, 'solution' | 'guidedSolution'> {
  const headers = [preferred, ...chaHeaders.filter(slot => slot !== preferred)]
  const plugAt = (slot: string): Action => ({ type: 'place', part, slot, rotation: 0 })
  return {
    solution: [plugAt(preferred)],
    guidedSolution: headers.map((slot, i) => ({
      when: { all: [...headers.slice(0, i).map(occupied => ({ occupied })), { not: { occupied: slot } }] },
      action: plugAt(slot),
    })),
  }
}

// All four corners take one turn per pass. Omit passes already made on individual screws.
function screwPass(to: number, needsTurn: (id: string) => Cond) {
  return rearFanScrewIds.map(id => ({ when: needsTurn(id), action: { type: 'do' as const, action: id + '.to' + to },
    framing: 'rear' as const }))
}
const loosen = [...screwPass(1, id => isSet(id + '.turn2')), ...screwPass(0, id => ({ not: isSet(id + '.turn0') }))]
const tighten = [...screwPass(1, id => isSet(id + '.turn0')), ...screwPass(2, id => ({ not: isSet(id + '.turn2') }))]

export const clearCpuFan = boardLeads.flatMap(part =>
  headerSolutions(part.id, part.id === lead ? chaHeaders[0] : chaHeaders[1]).guidedSolution!.map(row => ({
    ...row, when: { all: [{ placed: part.id, in: 'mb.fan.CPU_FAN' }, row.when] },
  })))

const skipRear = { flag: 'skip.rearFan', when: { not: rearMounted }, label: '跳过，保留原配后位' }
const optional = '后扇选装。原配后位可以留空。'
export function rearFanHeaderBody(location: string) {
  return optional + location + '将插头导槽对准定位舌片压入。若 CHA_FAN1 已占用，可接到高亮的空闲插座。四个 CHA_FAN 插座任选其一都可以。'
}
export const fanSteps: StepDef[] = [
  { id: 's.frontFanChain', title: '把上前扇接到下前扇的串接口', after: ['s.fpHda'], certainty: 'hint', framing: 'case',
    body: '沿上方前扇的引线找到四孔插头，再找到下扇四孔头旁的短分支，沿它找到串接座。握住插头外壳，将外侧两条导轨对准座口的凹槽，推到底。也可以把两把前扇分别接到空闲的 CHA_FAN。',
    variantNote: '这两根线也可以在装卡前接，真机也可交换串接顺序。本演练只画了下扇的串接座。两根引线各按 500 mm 估算。本演练把短分支固定在下扇插头停放处附近，长度按实物照片估算。',
    done: { placed: upper, in: [chain, ...chaHeaders] }, solution: [{ type: 'place', part: upper, slot: chain, rotation: 0 }],
    sources: [north, { id: 'fractal.aspect14', note: '零售风扇线长 500 mm，机箱原配引线按此估算' }] },
  { id: 's.frontFanHeader', title: '把下前扇的插头接到 CHA_FAN', after: ['s.frontFanChain'], certainty: 'hint', framing: 'board',
    body: '拿起下前扇的四孔插头，沿 24 针供电座一侧的板边找到 CHA_FAN2，对准定位舌片压入。两把原配前扇各 0.24 A，合计 0.48 A，可共用本板一个 1 A / 12 W 风扇座。再加扇须按铭牌合计，勿超过该座限值。',
    variantNote: '四个 CHA_FAN 均可选用，风扇线也可以在装卡前接。',
    done: { placed: lower, in: chaHeaders }, ...headerSolutions(lower, chaHeaders[1]), sources: [...headerRefs, { id: 'fractal.north', note: '第 37 页，原配 140 mm 风扇额定电流' }] },
  { id: 's.rearFan', optional: skipRear, title: '把后扇贴到机尾格栅内侧，支撑筋朝外', after: ['s.frontFanHeader'], certainty: 'hint', framing: 'case',
    body: optional + '让有电机支撑筋的一面朝向机尾。有风向箭头时，用箭头核对。按 R 翻面，对齐四孔并扶稳。',
    variantNote: '装反后获电转动时会向箱内送风。断电拔线，拧松并取下四颗螺丝，取下后扇，翻面重装。扇框箭头位置为估算。', done: { placed: rear, in: rearSlot, rotation: 0 },
    turn: -1, solution: [fitFan],
    guidedSolution: [
      { when: { placed: lead }, action: { type: 'remove', part: lead }, framing: 'board' },
      ...loosen.map(row => ({ ...row, when: { all: [screwsInPlace, row.when] } })),
      { when: screwsInPlace, action: { type: 'remove', part: screws }, framing: 'rear' },
      { when: rearMounted, action: { type: 'remove', part: rear } },
      { when: rearMounted, action: fitFan },
    ], sources: rearAirflowRefs },
  { id: 's.rearFanScrews', optional: skipRear, title: '从机外放上四颗风扇螺丝，对角拧紧', after: ['s.rearFan'], certainty: 'hint', framing: 'rear', turn: 1,
    body: optional + '继续扶住后扇，把四颗螺丝从机尾钢板外侧穿进扇框四角。用 PH2 十字螺丝刀按对角顺序各拧一圈，再按同样顺序拧紧。',
    variantNote: '螺丝规格、每颗两圈的行程及 25.4/32 mm 螺距均为估算。', done: rearFixed,
    solution: [fitScrews, ...tighten.map(row => row.action)],
    guidedSolution: [{ when: { not: screwsInPlace }, action: fitScrews }, ...tighten], sources: rearMountRefs },
  { id: 's.rearFanPlug', optional: skipRear, title: '把后扇风扇线接到 CHA_FAN', after: ['s.rearFanScrews'], certainty: 'hint', framing: 'board',
    body: rearFanHeaderBody('在 M.2_1 靠后置 I/O 的一端找到 CHA_FAN1。'),
    variantNote: '引线长 500 mm；扇框出线点、走线和插头停放位置为估算。', done: { placed: lead, in: chaHeaders },
    ...headerSolutions(lead, chaHeaders[0]), sources: [...rearMountRefs, boardHeaderRef] },
]
