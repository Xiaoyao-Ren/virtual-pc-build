import { evalCond } from './cond'
import type { BuildState, Content, PartId, Placement, Transform } from './types'

export function targetPoses(c: Content, s: BuildState): Record<string, Transform> {
  const targets: Record<string, Transform> = {}
  for (const { part, node, rules } of c.poses) {
    const rule = rules.find(rule => evalCond(rule.when, s))
    if (!rule) throw new Error(`缺少兜底姿态：${part}:${node}`)
    targets[`${part}:${node}`] = rule.pose
  }
  return targets
}

// External cable heads use command flags so that existing progress links still describe their sockets.
export function modelPlacement(c: Content, build: BuildState, part: PartId): Placement | undefined {
  const sockets = c.power?.cableSlots?.[part]
  if (!sockets) return build.placements[part]
  const socket = sockets.find(({ flag }) => build.flags[flag])
  return socket && { slot: socket.slot, rotation: 0 }
}
