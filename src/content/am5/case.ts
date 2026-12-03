import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import type { ActionDef, Blocker, Cond, Content, GestureStage, PartDef, PivotPoses, Placement, SlotDef, SourceRef, Transform, Vec3 } from '../../engine/types'
import { unplugBoardPower } from './cables'
import { unplugCaseFan } from './fans'
import { unplugFrontPanel } from './frontpanel'
import { boardGlassBlock, boardInCase, glassBlock, glassOnCase, panelRefs, thumbScrews, thumbsLoose } from './case-access'
import { boardPhase, gpuSlot, initialTurn, isSet, psuFlagGroups, rearFanScrewIds, selectPosition } from './flags'
import { screwTurns } from './screws'

export { boardGlassBlock, boardInCase, glassBlock, glassOnCase, panelRefs, thumbScrews, thumbsLoose }

// Positions and rim height are in metres. trayOrigin sums PIVOT_case.boardCarrier and SLOT_case.tray in the seated GLB.
export const caseModel = {
  position: [-0.405, -0.0002, -0.245] satisfies Vec3,
  trayOrigin: [-0.07475, 0.03235, -0.0275] satisfies Vec3,
  rimHeight: 0.215,
  pciScrew: { turns: 2, pitchMm: 25.4 / 32, parkedMm: 16 },
}

// These pivots have board-aligned rest axes. Their rest origins cancel when subtracting
// the desk and seated positions. The parked M.2 grip is flipped, so undo that rotation.
function transferAxis(parked: Transform & { pos: Vec3 }, returning: boolean, boardDeskX = 0, reversed = false): Vec3 {
  const direction = new Vector3(...caseModel.position).add(new Vector3(...caseModel.trayOrigin))
  direction.x -= boardDeskX
  // The Z790 M.2 cover is mounted in a frame rotated 180° about the board normal.
  if (reversed) direction.set(-direction.x, direction.y, -direction.z)
  direction.sub(new Vector3(...parked.pos))
  if (returning) {
    const rotation = new Euler()
    for (const { axis, deg } of parked.rot ?? []) rotation[axis] = MathUtils.degToRad(deg)
    direction.applyQuaternion(new Quaternion().setFromEuler(rotation).invert())
  } else direction.negate()
  return direction.normalize().toArray()
}

export function withBoardWorkingRoom(content: Content, xl: boolean): Content {
  // The XL front intake and the padded upright cradle project into the original flat-board area.
  // Move the board and its tower preparation position together. Parked board mechanisms follow its home.
  const x = 0.165
  const intel = content.parts.some(part => part.model === 'motherboard_z790_atx')
  const blockedReturn = content.gestures.find(stage => stage.id === 'm2.heatsink.return.inCase')?.live[0]
  const move = (node: string, pos: Vec3): PivotPoses => ({ part: 'bench', node, rules: [{ when: { all: [] }, pose: { pos } }] })
  return {
    ...content,
    poses: [move('PIVOT_bench.boardArea', [x, 0, 0]), ...(xl ? [move('SLOT_bench.glassDesk', [0, 0, .050])] : []), ...content.poses],
    gestures: content.gestures.map(stage => {
      if (stage.part !== 'motherboard' || !stage.id.endsWith('.inCase')) return stage
      const track = stage.live[0] ?? (stage.id.startsWith('m2.heatsink.blocked') ? blockedReturn : undefined)
      if (!track) return stage
      const returning = track.from.anchor === 'home'
      const parked = returning ? track.from : track.to
      if (!parked.pos || parked.anchor !== 'home') return stage
      const axis = transferAxis({ ...parked, pos: parked.pos }, returning, x, intel && stage.id.startsWith('m2.heatsink.'))
      const live = xl ? stage.live.map(t => ({ ...t, via: t.via?.map(p =>
        p.pos ? { ...p, pos: [p.pos[0], p.pos[1] + .025, p.pos[2]] as Vec3 } : p) })) : stage.live
      return { ...stage, axis, live }
    }),
  }
}

export function transferStages(stage: GestureStage, parked: Transform & { pos: Vec3 }, returning: boolean): GestureStage[] {
  const height = caseModel.rimHeight + 0.035
  const aboveDesk: Transform = { ...parked, pos: [parked.pos[0], height, parked.pos[2]] }
  return [
    { ...stage, when: { all: [stage.when, { placed: 'motherboard', in: 'desk.board' }] } },
    { ...stage, id: stage.id + '.inCase', when: { all: [stage.when, boardInCase] },
      axis: transferAxis(parked, returning), distance: 0.19,
      live: stage.live.map(track => {
        const aboveBoard: Transform = { ...(returning ? track.to : track.from), pos: [0, height, 0] }
        return { ...track, via: returning ? [aboveDesk, aboveBoard] : [aboveBoard, aboveDesk] }
      }) },
  ]
}

export const boardGrips = ['HANDLE_mb.gripW', 'HANDLE_mb.gripE']
const glassGrip = 'HANDLE_glass.panel'
export const glassPhase = { closed: 'case.glass.closed', slid: 'case.glass.slid', tilted: 'case.glass.tilted' }
export { boardPhase } from './flags'
export const screwHoles = ['F', 'J', 'M', 'C', 'L', 'A', 'G', 'K'] as const
export const atxHoles: readonly string[] = [...screwHoles, 'H']
export const extraHoles: readonly string[] = ['B', 'R', 'S']
const allHoles = [...atxHoles, ...extraHoles]
const holeSlot = (hole: string) => 'case.hole.' + hole
const postTurns = 3
export const standoffTool = '自备的 5 mm 或 3/16 英寸六角扳手或套筒'
// The seated 244 × 305 mm ATX PCB covers all three microATX-only tray holes.
export const extraHolesUnderBoard: readonly string[] = extraHoles
export const boardScrew = (hole: string) => 'mbScrew.' + hole
const screwAt = (id: string, level: number) => isSet(id + '.turn' + level)
export const locatorAt = (hole: string): Cond => ({ placed: 'standoff.H', in: holeSlot(hole) })
export const standoffTight = (hole: string): Cond => ({
  all: [{ occupied: holeSlot(hole) }, screwAt(holeSlot(hole), postTurns)],
})
export const threaded = (hole: string): Cond => ({ all: [standoffTight(hole), { not: locatorAt(hole) }] })
export const looseAt = (hole: string): Cond => ({
  all: [{ occupied: holeSlot(hole) }, { not: screwAt(holeSlot(hole), postTurns) }],
})
export const missingAt = (hole: string): Cond => ({ not: { occupied: holeSlot(hole) } })
export const centreLocator: Cond = { all: [locatorAt('H'), standoffTight('H')] }
export const factorySupports: Cond = { all: [centreLocator, ...screwHoles.map(threaded), { not: { any: extraHoles.map(looseAt) } }] }
export const emptyCentre = '中央 H 孔为空。托盘空着时，装回本演练的定位柱。'
export const plainCentre = 'H 孔有普通柱支撑。本演练在此使用带凸头的定位柱。'
export const misplacedLocator = '定位柱装错了孔。将凸头柱移回中央 H 孔。'
export const extraUnderBoard: Cond = { any: extraHolesUnderBoard.map(standoffTight) }
export const boardScrewsTight: Cond = { all: screwHoles.map(h => ({ all: [threaded(h), screwAt(boardScrew(h), 2)] })) }
const looseBoardScrewFlags = screwHoles.map(h => initialTurn(boardScrew(h), 2, 0))
export const boardRefs = [{ id: 'fractal.north', note: '第 9、13 页，八颗 6-32 螺丝与中央留位' }, { id: 'asus.ioShield' }]
export const locatorRefs = [{ id: 'fractal.north', note: '第 13 页，中央留位，其余八处上螺丝' },
  { id: 'atx22', note: '图 2（PDF 10），中央孔 H' },
  { id: 'community.northLocator', note: '第 4 页样机有定位凸头。无内牙为本演练的模型设定。' }]
const stopRefs = [{ id: 'asus.mbTighten', note: '§1.7，第 52 页，步骤 3' }]
const always: Cond = { all: [] }
const screwsPlaced: Cond = { placed: 'mbScrews', in: 'mb.screws' }
export const removeGpu: Blocker = { when: { occupied: gpuSlot }, reason: '先拆下显卡',
  sources: [{ id: 'asus.gpuInstall', note: '拆卸前先解除机尾固定，再从主板插槽取出显卡' }] }
const standoffRefs = [{ id: 'fractal.north', note: '第 9 页备用柱、第 13 页移柱工具与安装位置' }]
export const holeMatchRefs = [{ id: 'asus.standoffFAQ', note: '第二部分步骤 2，核对板孔并移除多余柱' },
  { id: 'fractal.north', note: '第 13 页，核对板孔与支点' }, { id: 'intel.misplacedStandoff', note: '印刷第 46 页，错柱可能接触板背引脚' }]
const postBlockers: Blocker[] = [{ when: boardInCase, reason: '先把主板从机箱里拿出来', sources: standoffRefs }, glassBlock]
const loosePost: Blocker = {
  when: { any: allHoles.map(looseAt) },
  reason: '先把这根螺丝柱拧紧或拧下', sources: standoffRefs,
}
const unplugBoardDisplay: Blocker = { when: isSet('display.board'), reason: '先拔下主板上的显示线',
  sources: [{ id: 'asus.boardSpec', note: '主板后置显示接口' }] }
const screwsBlock: Blocker = { when: screwsPlaced, reason: '先拧下主板螺丝', sources: boardRefs }
const stagedOnly: Blocker = { when: { any: [isSet(boardPhase.pushed), isSet(boardPhase.seated)] },
  reason: '先把主板抬起并向机头拉出', sources: boardRefs }

const standoffs: PartDef[] = [...atxHoles, 'spare'].map(id => ({
  id: 'standoff.' + id, kind: 'standoff', name: id === 'H' ? '中央定位柱 H' : '螺丝柱',
  model: id === 'H' ? 'standoff_locator' : 'standoff', slotKinds: ['standoff'],
}))
export const caseParts: PartDef[] = [
  { id: 'case', kind: 'case', name: 'North 机箱', model: 'case_north', fixed: true, position: caseModel.position, slotKinds: [] },
  { id: 'glassPanel', bodyGrip: true, kind: 'glassPanel', name: '玻璃侧板', model: 'case_glass_panel', anchored: true,
    slotKinds: ['glassPanel'], grips: [glassGrip], rotations: [0], carryHeight: caseModel.rimHeight + 0.02 },
  ...standoffs,
  { id: 'mbScrews', kind: 'mbScrews', name: '主板螺丝 ×8（#6-32 圆头）', model: 'mb_screws',
    slotKinds: ['mbScrews'], rotations: [0], autoAlign: true },
]
export const casePlacements: Record<string, Placement> = {
  glassPanel: { slot: 'case.side', rotation: 0 },
  psu: { slot: 'bench.psuDesk', rotation: 0 },
  psuBracket: { slot: 'case.psuBracket', rotation: 0 },
  ...Object.fromEntries(atxHoles.map(h => ['standoff.' + h, { slot: holeSlot(h), rotation: 0 }])),
}
export const caseFlagGroups = [
  ...psuFlagGroups, ...rearFanScrewIds.map(id => initialTurn(id, 2, 0)),
  selectPosition(glassPhase, 'closed'), selectPosition(boardPhase, 'staged'),
  ...thumbScrews.map(id => initialTurn(id, 2, 2)), ...looseBoardScrewFlags,
  ...allHoles.map(h => initialTurn(holeSlot(h), postTurns, atxHoles.includes(h) ? postTurns : 0)),
]

// Offsets from SLOT_mb.screws at the board origin, matching the drilled PCB, not nominal ATX.
const screwOffsets: Vec3[] = [
  [-0.0895, 0.00164, -0.1465], [0.0431, 0.00164, -0.1465], [0.1155, 0.00164, -0.1465],
  [-0.1124, 0.00164, 0.0115], [0.1155, 0.00164, 0.0115], [-0.1124, 0.00164, 0.1355],
  [0.0431, 0.00164, 0.1355], [0.1155, 0.00164, 0.1355],
]
export const caseSlots: SlotDef[] = [
  { id: 'case.side', dropZone: { parts: ['case'] }, host: 'case', kind: 'glassPanel', removeRequires: isSet(glassPhase.tilted),
    blockers: [{ when: { all: [boardInCase, { not: isSet(boardPhase.seated) }] }, reason: '先让主板落平在螺丝柱上', sources: boardRefs }],
    removeBlockedReason: '先拧松两枚手拧螺丝，把侧板向机尾滑出并倾出', sources: panelRefs,
    setOnVacate: { when: always, set: selectPosition(glassPhase, 'tilted') } },
  { id: 'bench.glassDesk', dropZone: 'desk', host: 'bench', kind: 'glassPanel',
    // Full parked GLB, including the loose captive heads and lower ears, plus 3 mm on each edge.
    marker: { center: [-0.00505, -0.0085, 0.0015], size: [0.3491, 0.429] }, sources: panelRefs },
  { id: 'case.tray', dropZone: { parts: ['case'] }, host: 'case', kind: 'motherboard', marker: { center: [0, 0, 0], size: [0.244, 0.305] },
    blockers: [glassBlock, loosePost], removeBlockers: [unplugBoardDisplay, unplugBoardPower, removeGpu, unplugFrontPanel, unplugCaseFan, screwsBlock, glassBlock, stagedOnly],
    invariantWhen: 'always', invariant: { any: [boardInCase, { not: unplugBoardDisplay.when }] }, invariantReason: unplugBoardDisplay.reason,
    setOnVacate: { when: always, set: selectPosition(boardPhase, 'staged') }, sources: boardRefs },
  ...allHoles.map((h): SlotDef => ({ id: holeSlot(h), host: 'case', kind: 'standoff',
    blockers: postBlockers, removeBlockers: postBlockers, sources: standoffRefs,
    removeRequires: screwAt(holeSlot(h), 0), removeBlockedReason: '先把螺丝柱拧下来',
    setOnVacate: { when: always, set: initialTurn(holeSlot(h), postTurns, 0) } })),
  { id: 'mb.screws', dropZone: { parts: ['motherboard', 'case'] }, host: 'motherboard', kind: 'mbScrews', snapOffsets: screwOffsets,
    blockers: [boardGlassBlock],
    requires: { all: [boardInCase, isSet(boardPhase.seated)] }, blockedReason: '先让主板落平在螺丝柱上',
    // Older builds could record screw turns over a solid locator. Only engaged threads hold the set.
    removeBlockers: [glassBlock], removeRequires: { all: screwHoles.map(h => ({ any: [screwAt(boardScrew(h), 0), { not: threaded(h) }] })) },
    setOnVacate: { when: always, set: Object.assign({}, ...looseBoardScrewFlags) },
    removeBlockedReason: '先把八颗螺丝都拧下来', sources: boardRefs },
]

const glassPoses: Record<keyof typeof glassPhase, Transform> = {
  closed: { rot: [{ axis: 'x', deg: 0 }] },
  slid: { pos: [-0.008, 0, 0], rot: [{ axis: 'x', deg: 0 }] },
  tilted: { pos: [-0.008, 0, 0], rot: [{ axis: 'x', deg: 15 }] },
}
const boardPoses: Record<keyof typeof boardPhase, Transform> = {
  staged: { pos: [0.006, 0.012, 0], rot: [{ axis: 'z', deg: 8 }] },
  pushed: { pos: [0, 0.012, 0], rot: [{ axis: 'z', deg: 8 }] },
  seated: { rot: [{ axis: 'z', deg: 0 }] },
}
const glassNode = 'PIVOT_glass.panel', carrier = 'PIVOT_case.boardCarrier'
export const casePoses: PivotPoses[] = [
  { part: 'glassPanel', node: glassNode, rules: [
    ...(['slid', 'tilted'] as const).map(p => ({ when: { all: [glassOnCase, isSet(glassPhase[p])] }, pose: glassPoses[p] })),
    { when: always, pose: glassPoses.closed },
  ] },
  { part: 'case', node: carrier, rules: [
    { when: isSet(boardPhase.seated), pose: boardPoses.seated }, { when: isSet(boardPhase.pushed), pose: boardPoses.pushed },
    { when: always, pose: boardPoses.staged },
  ] },
]
export const caseActions: ActionDef[] = []
export const caseGestures: GestureStage[] = []

type CaseStroke = Omit<GestureStage, 'handle'> & { label: string; sources: SourceRef[] }
export function caseStroke(actions: ActionDef[], stage: CaseStroke, handles: string[],
  set: ActionDef['set'], blockers: Blocker[], { blockedHints = false } = {}): GestureStage[] {
  actions.push({ id: stage.id, host: stage.part, handle: handles[0], label: stage.label, requires: stage.when,
    blockedReason: stage.wrongHint, blockers, sources: stage.sources, set })
  const clear = blockers.map(blocker => ({ not: blocker.when }))
  const when = { all: [stage.when, ...clear] }
  const stages: GestureStage[] = handles.map((handle, i) => ({
    ...stage, id: i ? stage.id + '.' + handle : stage.id, action: stage.id, when, handle,
  }))
  if (blockedHints) {
    for (const [i, blocker] of blockers.entries()) {
      const first = { all: [stage.when, ...clear.slice(0, i), blocker.when] }
      for (const handle of handles) {
        stages.push({ id: stage.id + '.blocked.' + i + '.' + handle, part: stage.part, handle, when: first,
          axis: stage.axis, distance: stage.distance, dragOff: stage.dragOff, live: [],
          wrongHint: blocker.reason, sources: blocker.sources, certainty: blocker.certainty })
      }
    }
  }
  return stages
}
const thumbsHeld = { when: { not: thumbsLoose }, reason: '先拧松两枚手拧螺丝。', sources: panelRefs }
for (const [id, from, to, axis, label] of [
  ['slide', 'closed', 'slid', [-1, 0, 0], '向机尾滑出玻璃侧板'],
  ['tilt', 'slid', 'tilted', [0, 1, 0], '抬起上沿，向外倾出玻璃'],
  ['flatten', 'tilted', 'slid', [0, -1, 0], '放平玻璃侧板'],
  ['close', 'slid', 'closed', [1, 0, 0], '向机头推回玻璃侧板'],
] as const) {
  caseGestures.push(...caseStroke(caseActions, { id: 'case.glass.' + id, part: 'glassPanel', when: { all: [glassOnCase, isSet(glassPhase[from])] },
    axis: [...axis], maxTravelPx: 96, distance: axis[1] ? 0.34 : 0.19, label, wrongHint: label + '。', sources: panelRefs,
    live: [{ node: glassNode, from: glassPoses[from], to: glassPoses[to] }], dragOff: from === 'tilted' || undefined },
  [glassGrip], selectPosition(glassPhase, to), id === 'slide' ? [thumbsHeld] : []))
}
caseGestures.push({ id: 'case.glass.held', part: 'glassPanel', handle: glassGrip,
  when: { all: [glassOnCase, isSet(glassPhase.closed), thumbsHeld.when] }, axis: [-1, 0, 0], distance: 0.19,
  wrongHint: thumbsHeld.reason, sources: panelRefs, live: [] })

for (const [id, from, to, axis, label] of [
  ['push', 'staged', 'pushed', [-1, 0, 0], '向机尾推入 I/O 挡板'],
  ['seat', 'pushed', 'seated', [0, -1, 0], '让主板落平在螺丝柱上'],
  ['lift', 'seated', 'pushed', [0, 1, 0], '托住板边，抬起机头侧'],
  ['pull', 'pushed', 'staged', [1, 0, 0], '向机头拉出 I/O 挡板'],
] as const) {
  const stages = caseStroke(caseActions, { id: 'case.board.' + id, part: 'motherboard', when: { all: [boardInCase, isSet(boardPhase[from])] },
    // Vertical travel is strongly foreshortened in the open tray overview.
    axis: [...axis], distance: axis[1] ? 0.75 : 0.19, label, wrongHint: label + '。', sources: boardRefs,
    live: [{ part: 'case', node: carrier, from: boardPoses[from], to: boardPoses[to] }], dragOff: from === 'staged' || undefined },
  boardGrips, selectPosition(boardPhase, to), [unplugBoardDisplay, unplugBoardPower, ...(id === 'lift' || id === 'pull' ? [removeGpu] : []),
    unplugFrontPanel, unplugCaseFan, screwsBlock, glassBlock])
  for (const stage of stages) {
    if (id === 'seat') {
      caseGestures.push(
        { ...stage, when: { all: [stage.when, centreLocator] } },
        { ...stage, id: stage.id + '.missingH', when: { all: [stage.when, missingAt('H')] },
          wrongHint: emptyCentre, sources: locatorRefs, certainty: 'hint' },
        { ...stage, id: stage.id + '.plainH', when: { all: [stage.when, threaded('H')] }, wrongHint: plainCentre, sources: locatorRefs, certainty: 'hint' },
        { ...stage, id: stage.id + '.looseH', when: { all: [stage.when, looseAt('H')] }, wrongHint: 'H 孔的柱还没拧紧。' },
      )
    } else caseGestures.push(stage)
  }
}
function boardScrewBlockers(hole: string): (Blocker & { stage: string })[] {
  return [
    { stage: 'freeSpin', when: missingAt(hole), reason: '空转：下面没有螺丝柱，拧不紧', sources: holeMatchRefs },
    { stage: 'loose', when: looseAt(hole), reason: '柱还没拧紧。先移开主板，再固定螺丝柱。', sources: holeMatchRefs },
    { stage: 'locator', when: { all: [standoffTight(hole), { not: threaded(hole) }] },
      reason: '本演练的定位柱顶端无内牙。请将它移回中央 H 孔。', certainty: 'hint',
      sources: locatorRefs },
  ]
}

for (const position of [...thumbScrews, ...screwHoles]) {
  const isBoardScrew = screwHoles.some(hole => hole === position), part = isBoardScrew ? 'mbScrews' : 'glassPanel'
  const id = isBoardScrew ? boardScrew(position) : position
  const mounted: Cond = isBoardScrew ? screwsPlaced : { all: [glassOnCase, isSet(glassPhase.closed)] }
  const sources = isBoardScrew ? boardRefs : panelRefs
  const turnBlockers = isBoardScrew ? boardScrewBlockers(position) : []
  const { flags, pose, node, handle, strokes, actions } = screwTurns({ id, part, piece: id, mounted, turns: 2,
    pitchMm: isBoardScrew ? 0.79375 : 0.8, label: isBoardScrew ? '用 PH2 转动主板螺丝' : '转动侧板手拧螺丝',
    reason: isBoardScrew ? '先把八颗主板螺丝放到安装孔上。' : '先把侧板放平并向机头推到位。', sources,
    blockers: isBoardScrew ? [glassBlock, ...turnBlockers] : [] })
  casePoses.push({ part, node, rules: [{ when: isSet(flags[0]), pose: pose(0) }, { when: isSet(flags[1]), pose: pose(1) },
    { when: always, pose: pose(2) }] })
  caseActions.push(...actions)
  // Oblique screw-head planes foreshorten the arc. Keep its short radius above 18 CSS px.
  const turnRadiusPx = isBoardScrew ? 34 : 46
  caseGestures.push(...strokes.map(({ stage, from }) => isBoardScrew && from === 0
    ? { ...stage, turnRadiusPx, dragOff: true as const, wrongHint: '这颗螺丝已经完全松开。八颗都松开后，可直线拖走螺丝组。' } : { ...stage, turnRadiusPx }))
  if (isBoardScrew) {
    const accessible: Cond = { all: [mounted, { not: glassOnCase }] }
    const turn = { part, handle, axis: [0, 1, 0] satisfies Vec3, distance: 1, turn: 1 as const, turnRadiusPx, live: [] }
    caseGestures.push(
      ...turnBlockers.map(block => ({ ...turn, id: id + '.' + block.stage, when: { all: [accessible, block.when] },
        dragOff: true as const, wrongHint: block.reason, certainty: block.certainty, sources: block.sources })),
      { ...turn, id: id + '.stop', when: { all: [accessible, threaded(position), isSet(flags[2])] },
        wrongHint: '已固定，停手。继续用力可能压裂主板 PCB。', sources: stopRefs },
    )
  }
}

// Turn flags belong to each hole across post swaps.
const postScrews = allHoles.map(hole => {
  const slot = holeSlot(hole)
  // The action host is nominal. The post occupying this hole supplies the mesh and gesture handle.
  const screw = screwTurns({ id: slot, part: 'standoff.' + (atxHoles.includes(hole) ? hole : 'spare'), piece: 'standoff.body',
    mounted: { occupied: slot }, turns: postTurns, pitchMm: 25.4 / 32, label: standoffTool,
    reason: '先把螺丝柱放进孔里，再逐圈转动', sources: standoffRefs, blockers: postBlockers })
  caseActions.push(...screw.actions)
  return { slot, screw }
})
for (const { id: part } of standoffs) {
  const rules: PivotPoses['rules'] = []
  for (const { slot, screw } of postScrews) {
    const mounted: Cond = { placed: part, in: slot }
    rules.push(...screw.flags.map((flag, k) => ({ when: { all: [mounted, isSet(flag)] }, pose: screw.pose(k) })))
    for (const { stage, from } of screw.strokes) {
      caseGestures.push({ ...stage, id: stage.id + '.' + part, part, when: { all: [mounted, stage.when] },
        label: standoffTool, dragOff: from === 0 || undefined,
        wrongHint: from === 0 ? '螺丝柱已经拧松，可以直线拖走。' : from === postTurns ? '这根螺丝柱已经拧紧。' : stage.wrongHint })
    }
  }
  rules.push({ when: always, pose: {} })
  casePoses.push({ part, node: 'PIVOT_standoff.body', rules })
}
