import type { Action, ActionDef, Cond, GestureStage, LiveTrack, SourceRef } from '../../engine/types'
import { dimmEnds, dimmNames, dimmSlot, isSet, latchEnds, latchOpen, seatFlag, type DimmEnd, type DimmName } from './flags'
import { latchesOpen, seated } from './slots'
import { dimmParts } from './parts'
import {
  dimmDown, dimmLevel, dimmLiftNode, dimmRaised, dimmTilt, latchClosed, latchJammed, latchRaised, raisedModuleEnd, tiltNode,
} from './poses'

const body = 'HANDLE_dimm.body'
const referenceModule = dimmParts[0].id
const seatSources: SourceRef[] = [
  { id: 'asus.ramSeat', note: '1-13 页，图 2A、2B' }, { id: 'community.hardwareTea.ram', note: 'P4 约 1:01–1:27，两端均匀下压' },
]
const latchSources: SourceRef[] = [
  { id: 'asus.ramSeat', note: '1-13 页，安装图 1、拆卸图 A' }, { id: 'community.hardwareTea.ram', note: 'P4 约 0:48，辨认活动端' },
]
export const openLatchHint = '内存还没到位。向外打开活动卡扣，重新对准缺口，两端均匀压到底，再检查固定端。'

type LatchMove = 'open' | 'open.eject' | 'close'
function latchActionId(name: DimmName, end: DimmEnd, move: LatchMove) {
  return 'latch.' + name + (end === 'a' ? '.' : '.b.') + move
}

export function openDimmLatches(name: DimmName, move: 'open' | 'open.eject' = 'open'): Action[] {
  return latchEnds[dimmSlot(name)].map(end => ({ type: 'do', action: latchActionId(name, end, move) }))
}

export function makeDimmInteractions(name: DimmName, latches: DimmEnd[]) {
  const slot = dimmSlot(name)
  const actions: ActionDef[] = []
  const gestures: GestureStage[] = []

  for (const end of latches) {
    const open = latchOpen(name, end)
    const seat = seatFlag(name, end)
    const node = 'PIVOT_' + open
    const handle = 'HANDLE_' + slot + (end === 'a' ? '.latch' : '.latchB')
    const unlatched = isSet(open)
    const latched: Cond = { flag: open, is: false }
    const moves: { move: LatchMove; when: Cond; set: ActionDef['set'] }[] = [
      { move: 'open', when: { all: [latched, { flag: seat, is: false }] }, set: { [open]: true } },
      { move: 'open.eject', when: { all: [latched, isSet(seat)] }, set: { [open]: true, [seat]: false, [slot + '.ejected']: true, ...(latches.length === 1 && { [seatFlag(name, 'b')]: false }) } },
      { move: 'close', when: unlatched, set: { [open]: false } },
    ]
    for (const { move, when, set } of moves) {
      const id = latchActionId(name, end, move)
      const closing = move === 'close'
      const label = closing ? '把卡扣往里合上' : '把卡扣往外掰开'
      actions.push({
        id, host: 'motherboard', handle, label, set, requires: when,
        blockedReason: closing ? '卡扣已经合上了。' : '检查卡扣是否已打开，再按内存端部的状态操作。',
        sources: latchSources,
      })
      const stage: GestureStage = {
        id, action: id, part: 'motherboard', handle, label, when,
        // Each latch grip's local +X points away from its socket.
        axis: [closing ? -1 : 1, 0, 0], distance: closing ? 0.052 : 0.04, resistance: 1, sound: 'click',
        live: [{ node, from: closing ? latchRaised[end] : latchClosed, to: closing ? latchClosed : latchRaised[end] }],
        wrongHint: closing ? '握住卡扣，朝内存槽方向合上。' : '握住卡扣，朝远离内存槽的方向掰开。',
      }
      if (move !== 'open.eject') {
        const obstructed = raisedModuleEnd(name, end)
        gestures.push(
          { ...stage, when: { all: [when, { not: obstructed }] } },
          {
            ...stage, id: id + '.jammed', when: { all: [when, obstructed] },
            live: [{ node, from: closing ? latchRaised[end] : latchJammed[end],
              to: closing ? latchJammed[end] : latchRaised[end] }],
            sound: closing ? undefined : 'click',
          },
        )
        continue
      }
      const other = end === 'a' ? 'b' : 'a'
      const otherDown = isSet(seatFlag(name, other))
      for (const { id: part } of dimmParts) {
        const stageId = part === referenceModule ? id : id + '.' + part
        const placed: Cond = { placed: part, in: slot }
        if (latches.length === 1) {
          gestures.push({ ...stage, id: stageId, when: { all: [when, placed] },
            live: [...stage.live, { part, node: dimmLiftNode, from: dimmDown, to: dimmRaised }] })
          continue
        }
        // Only a two-latch socket can release one end while its other end stays seated.
        gestures.push({
          ...stage, id: stageId, when: { all: [when, placed, otherDown] },
          live: [...stage.live, { part, node: tiltNode(other), from: dimmLevel, to: dimmTilt[other] }],
        })
        // Only a two-latch socket can eject the remaining seated end.
        if (latches.includes(other)) gestures.push({
          ...stage, id: stageId + '.secondLatch', when: { all: [when, placed, { not: otherDown }] },
          live: [...stage.live, { part, node: tiltNode(end), from: dimmTilt[end], to: dimmLevel },
            { part, node: dimmLiftNode, from: dimmDown, to: dimmRaised }],
        })
      }
    }
  }

  const id = `dimm.${name}.press`
  const label = '两手按住两头，整根往下压到底'
  const open = latchesOpen(name, latches)
  const notSeated: Cond = { not: seated(name) }
  const set: ActionDef['set'] = Object.fromEntries(dimmEnds.map(end => [seatFlag(name, end), true]))
  for (const end of latches) set[latchOpen(name, end)] = false
  set[slot + '.ejected'] = false
  const latchTracks = latches.map((end): LiveTrack => {
    const flag = latchOpen(name, end)
    return { part: 'motherboard', node: 'PIVOT_' + flag, from: latchRaised[end], to: latchClosed, range: [0.65, 1] }
  })
  actions.push({
    id, host: referenceModule, handle: body, label, requires: { all: [{ occupied: slot }, open, notSeated] },
    blockedReason: `先打开 ${name} 槽的卡扣，放好内存，再把整根内存压到底。`, set, sources: seatSources,
  })

  for (const { id: part } of dimmParts) {
    const stageId = part === referenceModule ? id : id + '.' + part
    const placed: Cond = { placed: part, in: slot }
    const stage: GestureStage = {
      id: stageId, action: id, part, handle: body, label, dragOff: true,
      withdrawal: { hint: '握住两端边缘，垂直主板直直取出。' }, guideRegions: ['end-a', 'end-b'],
      when: { all: [placed, open, ...(latches.length === 1 ? [notSeated] : dimmEnds.map(end => ({ flag: seatFlag(name, end), is: false })))] },
      axis: [0, -1, 0], distance: 0.025, resistance: 2, sound: 'snap',
      live: [{ node: dimmLiftNode, from: dimmRaised, to: dimmDown }, ...latchTracks],
      wrongHint: '按住内存条，朝主板均匀用力压到底。',
    }
    gestures.push(stage)
    for (const raised of latches.length === 1 ? [] : dimmEnds) {
      const pivot = raised === 'a' ? 'b' : 'a'
      gestures.push({
        ...stage, id: stageId + '.raised-' + raised,
        when: { all: [placed, open, { flag: seatFlag(name, raised), is: false }, isSet(seatFlag(name, pivot))] },
        live: [{ node: tiltNode(pivot), from: dimmTilt[pivot], to: dimmLevel }, ...latchTracks],
      })
    }
    gestures.push({
      id: stageId + '.blocked', part, handle: body, label: '先往外掰开卡扣',
      when: { all: [placed, notSeated, { not: open }] },
      axis: [0, -1, 0], distance: 0.025, live: [], wrongHint: openLatchHint, certainty: 'hint', sources: seatSources,
    })
  }
  return { actions, gestures }
}

export const dimmInteractions = dimmNames.map(name => makeDimmInteractions(name, latchEnds[dimmSlot(name)]))
