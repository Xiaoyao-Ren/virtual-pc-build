import type { ActionDef, Blocker, Cond, GestureStage, PartDef, PivotPoses, SlotDef, Transform, Vec3 } from '../../engine/types'
import { unplugBoardPower, unplugGpuPower } from './cables'
import { captiveRef } from './case-access'
import { caseModel, caseStroke } from './case'
import { all, any, not } from './cooler'
import { isSet, psuBracketPhase, psuPhase, psuScrewIds, psuThumbIds, selectPosition } from './flags'
import { screwTurns } from './screws'

export { psuBracketPhase, psuPhase, psuScrewIds, psuThumbIds } from './flags'
export const psuRefs = [{ id: 'fractal.north', note: '第 11 页，机尾转接框的拆装顺序' }, captiveRef]
export const psuScrewRefs = [...psuRefs, { id: 'corsair.rmx', note: 'Step 2，按机箱说明固定电源' },
  { id: 'corsair.safety', note: '第 10 条，使用电源随附的安装螺丝' }]
export const psuOrientationRefs = [{ id: 'corsair.orientation', note: '机箱底部有进风口时风扇朝下' },
  { id: 'fractal.north', note: '第 36 页，底部电源进风滤网' }]

export const bracketOnCase: Cond = { placed: 'psuBracket', in: 'case.psuBracket' }
export const bracketOnPsu: Cond = { placed: 'psuBracket', in: 'psu.bracket' }
export const psuInCase: Cond = { placed: 'psu', in: 'case.psu' }
const screwsOnPsu: Cond = { placed: 'psuScrews', in: 'psu.screws' }
const allAt = (ids: string[], level: number) => all(...ids.map(id => isSet(id + '.turn' + level)))
export const psuThumbsLoose = allAt(psuThumbIds, 0)
export const psuThumbsTight = allAt(psuThumbIds, 2)
const screwsLoose = allAt(psuScrewIds, 0)
export const psuFrameFixed = all(bracketOnPsu, screwsOnPsu, allAt(psuScrewIds, 2))
export const psuLocked = all(psuInCase, isSet(psuPhase.inserted), psuFrameFixed, psuThumbsTight)
const thumbsMounted = any(all(bracketOnCase, isSet(psuBracketPhase.seated)),
  all(bracketOnPsu, psuInCase, isSet(psuPhase.inserted)))

const engagedThumbs = not(psuThumbsLoose)
const bareFrameHeld: Blocker = { when: all(bracketOnCase, engagedThumbs), reason: '先拧松转接框的两枚手拧螺丝', sources: psuRefs }
const thumbsHeld: Blocker = { ...bareFrameHeld, when: all(bracketOnPsu, engagedThumbs) }
const screwsHeld: Blocker = { when: all(screwsOnPsu, not(screwsLoose)), reason: '先把四颗电源螺丝拧下来', sources: psuScrewRefs }
const removeScrewsFirst: Blocker = { when: screwsOnPsu, reason: '先取下四颗电源螺丝', sources: psuScrewRefs }
const frameUnfixed: Blocker = { when: not(psuFrameFixed), reason: '先用四颗螺丝把转接框固定在电源上', certainty: 'hint', sources: psuScrewRefs }
const withdrawFirst: Blocker = { when: psuInCase, reason: '先把电源从机尾抽出来', sources: psuRefs }
// The frame travels with the PSU until its four mounting screws are accessible on the desk.
const turnOnDesk: Blocker = { when: psuInCase, reason: '本演练把电源抽到桌上后再拧电源螺丝。', certainty: 'hint', sources: psuRefs }
const psuGrips = ['HANDLE_psu.gripN', 'HANDLE_psu.gripS'], frameGrip = 'HANDLE_psuBracket.frame'
// In the side-lying North the 166 mm wide frame stands on edge. Clear the rim with either desk or case orientation.
const carryHeight = caseModel.rimHeight + 0.085
export const psuParts: PartDef[] = [
  { id: 'psu', bodyGrip: true, kind: 'psu', name: 'RM850x 电源', model: 'psu_rm850x', slotKinds: ['psu'],
    anchored: true, grips: psuGrips, rotations: [0, 180], carryHeight },
  { id: 'psuBracket', bodyGrip: true, kind: 'psuBracket', name: '电源转接框', model: 'psu_bracket', slotKinds: ['psuBracket'],
    anchored: true, grips: [frameGrip], rotations: [0], carryHeight },
  { id: 'psuScrews', kind: 'psuScrews', name: '电源随附螺丝 ×4（#6-32）', model: 'psu_screws', slotKinds: ['psuScrews'],
    grips: psuScrewIds.map(id => 'HANDLE_' + id), autoAlign: true, rotations: [0] },
]

// Hole centres in the AC face's glTF X/Z plane, from case_dimensions.PSU_HOLES.
const screwOffsets: Vec3[] = [[-.069, .001, -.037], [.069, .001, -.037], [-.069, .001, .027], [.045, .001, .037]]
export const psuSlots: SlotDef[] = [
  { id: 'bench.psuDesk', dropZone: 'desk', host: 'bench', kind: 'psu' },
  { id: 'bench.bracketDesk', dropZone: 'desk', host: 'bench', kind: 'psuBracket' },
  { id: 'case.psuBracket', dropZone: { parts: ['case'] }, host: 'case', kind: 'psuBracket', blockers: [withdrawFirst], removeBlockers: [bareFrameHeld],
    removeRequires: isSet(psuBracketPhase.pulled), removeBlockedReason: '先把转接框向机尾拉出', sources: psuRefs },
  { id: 'psu.bracket', dropZone: { parts: ['psu'] }, host: 'psu', kind: 'psuBracket', requires: { placed: 'psu', in: 'bench.psuDesk' },
    blockedReason: '本演练在桌面上把转接框贴到电源上。', removeBlockers: [withdrawFirst, removeScrewsFirst], sources: psuRefs },
  { id: 'psu.screws', dropZone: { parts: ['psu'] }, host: 'psu', kind: 'psuScrews', snapOffsets: screwOffsets,
    requires: bracketOnPsu, blockedReason: '先把转接框装到电源上', removeBlockers: [screwsHeld], sources: psuScrewRefs },
  { id: 'case.psu', dropZone: { parts: ['case'] }, host: 'case', kind: 'psu', blockers: [
    { when: { occupied: 'case.psuBracket' }, reason: '先取下机尾的转接框', sources: psuRefs }, frameUnfixed,
  ], removeBlockers: [unplugBoardPower, unplugGpuPower, thumbsHeld, { ...withdrawFirst, when: isSet(psuPhase.inserted) }],
    setOnVacate: { when: all(), set: selectPosition(psuPhase, 'staged') }, sources: psuRefs },
]

// Both nodes are parented to the case root. Move the bare-frame socket to carry its captive heads with it.
const bracketSocket = 'SLOT_case.psuBracket', carrier = 'PIVOT_case.psuCarrier'
const seated: Transform = { pos: [0, 0, 0] }, pulled: Transform = { pos: [-.01, 0, 0] }
const staged: Transform = { pos: [-.18, 0, 0] } // PIVOT_case.psuCarrier.stagedMm
export const psuPoses: PivotPoses[] = [
  { part: 'case', node: bracketSocket, rules: [{ when: isSet(psuBracketPhase.pulled), pose: pulled }, { when: all(), pose: seated }] },
  { part: 'case', node: carrier, rules: [{ when: isSet(psuPhase.inserted), pose: seated }, { when: all(), pose: staged }] },
]
export const psuActions: ActionDef[] = []
export const psuGestures: GestureStage[] = []
// The handle's local +Y points out through the AC face (case −X), even after a 180° flip.
for (const [id, phase, next, from, to, sign, label] of [
  ['pull', 'seated', 'pulled', seated, pulled, 1, '把转接框向机尾拉出'],
  ['seat', 'pulled', 'seated', pulled, seated, -1, '把转接框推回机尾'],
] as const) {
  psuGestures.push(...caseStroke(psuActions, { id: 'psu.bracket.' + id, part: 'psuBracket',
    when: all(bracketOnCase, isSet(psuBracketPhase[phase])), axis: [0, sign, 0], distance: .19,
    label, wrongHint: label + '。', sources: psuRefs, dragOff: phase === 'pulled' || undefined,
    live: [{ part: 'case', node: bracketSocket, from, to }] },
  [frameGrip], selectPosition(psuBracketPhase, next), [bareFrameHeld]))
}
psuGestures.push({ id: 'psu.bracket.held', part: 'psuBracket', handle: frameGrip,
  when: all(bareFrameHeld.when, isSet(psuBracketPhase.seated)), axis: [0, 1, 0], distance: .19,
  wrongHint: bareFrameHeld.reason, sources: bareFrameHeld.sources, live: [] })

for (const [id, phase, next, from, to, sign, label, blockers] of [
  ['push', 'staged', 'inserted', staged, seated, -1, '从机尾推入电源', [frameUnfixed]],
  ['pull', 'inserted', 'staged', seated, staged, 1, '把电源从机尾抽出来', [unplugBoardPower, unplugGpuPower, thumbsHeld]],
] as const) {
  const when = all(psuInCase, isSet(psuPhase[phase]))
  const axis: Vec3 = [0, sign, 0]
  psuGestures.push(...caseStroke(psuActions, { id: 'case.psu.' + id, part: 'psu', when, axis, distance: .18,
    label, wrongHint: label + '。', sources: psuRefs, dragOff: phase === 'staged' || undefined,
    live: [{ part: 'case', node: carrier, from, to }] },
  psuGrips, selectPosition(psuPhase, next), [...blockers], { blockedHints: true }))
}

for (const id of [...psuThumbIds, ...psuScrewIds]) {
  const captive = psuThumbIds.includes(id)
  const part = captive ? 'psuBracket' : 'psuScrews', mounted = captive ? thumbsMounted : all(screwsOnPsu, bracketOnPsu)
  // 手拧螺丝的 0.8 mm 螺距为动画估算，和 case_dimensions.THUMB_PITCH 一致。
  const screw = screwTurns({ id, part, piece: id, mounted, turns: 2, pitchMm: captive ? 0.8 : 25.4 / 32,
    blockers: captive ? [] : [turnOnDesk],
    label: captive ? '转动转接框手拧螺丝' : '用 PH2 转动电源螺丝', sources: captive ? psuRefs : psuScrewRefs,
    reason: captive ? '先把转接框推到机尾的安装位置' : '先把转接框和四颗电源螺丝放到安装孔上' })
  psuActions.push(...screw.actions)
  psuPoses.push({ part, node: screw.node, rules: [
    { when: isSet(screw.flags[0]), pose: screw.pose(0) }, { when: isSet(screw.flags[1]), pose: screw.pose(1) },
    { when: all(), pose: screw.pose(2) },
  ] })
  // The desk view looks down across the AC face. Its screw guides need a wider arc.
  const turnRadiusPx = captive ? 50 : 66
  psuGestures.push(...screw.strokes.map(({ stage, from }) => ({ ...stage, turnRadiusPx,
    dragOff: (!captive && from === 0) || undefined })))
  if (!captive) {
    const turn = { part, handle: screw.handle, axis: [0, 1, 0] satisfies Vec3, distance: 1, turn: 1 as const, turnRadiusPx, live: [] }
    psuGestures.push(
      { ...turn, id: id + '.inCase', when: all(mounted, turnOnDesk.when), wrongHint: turnOnDesk.reason,
        certainty: turnOnDesk.certainty, sources: turnOnDesk.sources, dragOff: true },
      { ...turn, id: id + '.stop', when: all(mounted, not(turnOnDesk.when), isSet(screw.flags[2])),
        wrongHint: '已固定，停手。', sources: psuRefs },
    )
  }
}
