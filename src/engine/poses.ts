import { evalCond } from './cond'
import type { BuildState, Content, Transform } from './types'

export function targetPoses(c: Content, s: BuildState): Record<string, Transform> {
  const targets: Record<string, Transform> = {}
  for (const { part, node, rules } of c.poses) {
    const rule = rules.find(rule => evalCond(rule.when, s))
    if (!rule) throw new Error(`缺少兜底姿态：${part}:${node}`)
    targets[`${part}:${node}`] = rule.pose
  }
  return targets
}
