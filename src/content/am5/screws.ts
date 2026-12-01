import type { ActionDef, Blocker, Cond, GestureStage, SourceRef, Transform } from '../../engine/types'
import { isSet, turnFlags } from './flags'

interface ScrewSpec {
  id: string
  part: string
  piece: string
  mounted: Cond
  turns: number
  pitchMm: number
  parkedMm?: number // Total axial offset after the shank clears the last thread.
  label: string
  reason: string
  sources: SourceRef[]
  blockers?: Blocker[]
}

// Each GLB screw has its local +Y facing out of the head. One stroke commits one full turn.
export function screwTurns({ id, part, piece, mounted, turns, pitchMm, parkedMm = turns * pitchMm, label, reason, sources, blockers = [] }: ScrewSpec) {
  const flags = turnFlags(id, turns), node = 'PIVOT_' + piece, handle = 'HANDLE_' + piece
  const pose = (k: number): Transform => ({
    pos: [0, (k === 0 ? parkedMm : (turns - k) * pitchMm) / 1000, 0], rot: [{ axis: 'y', deg: (turns - k) * 360 }],
  })
  const actions: ActionDef[] = [], strokes: { stage: GestureStage; from: number; to: number }[] = []
  for (const [to, flag] of flags.entries()) {
    const action = id + '.to' + to
    const neighbors = [to - 1, to + 1].filter(k => k >= 0 && k <= turns)
    actions.push({ id: action, sound: to === turns ? 'tight' : 'ratchet', host: part, handle, label, sources, blockers,
      requires: { all: [mounted, { any: neighbors.map(k => isSet(flags[k])) }] }, blockedReason: reason,
      set: Object.fromEntries(flags.map(f => [f, f === flag])) })
    for (const from of neighbors) {
      const turn = to > from ? 1 : -1, direction = turn === 1 ? '顺时针转圈拧紧' : '逆时针转圈拧松'
      const stage: GestureStage = { id: action + '.from' + from, action, part, handle, turn, label: direction,
        when: { all: [mounted, ...blockers.map(b => ({ not: b.when })), isSet(flags[from])] },
        axis: [0, 1, 0], distance: 1,
        wrongHint: from === 0 ? '这颗螺丝已经完全松开。' : from === turns ? '这颗螺丝已经拧紧。' : direction + '。',
        live: [{ node, from: pose(from), to: pose(to) }] }
      strokes.push({ stage, from, to })
    }
  }
  return { flags, pose, node, handle, actions, strokes }
}
