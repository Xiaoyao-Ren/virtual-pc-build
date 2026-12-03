import type { Cond, Content } from '../../engine/types'

// The empty M.2 socket retains its factory-fitted heat spreader.
function withoutNvmeHold(cond: Cond): Cond {
  if (('placed' in cond && cond.placed === 'm2ssd') || ('occupied' in cond && cond.occupied.startsWith('mb.m2')))
    return { any: [] }
  if ('all' in cond) return { all: cond.all.map(withoutNvmeHold) }
  if ('any' in cond) return { any: cond.any.map(withoutNvmeHold) }
  if ('not' in cond) return { not: withoutNvmeHold(cond.not) }
  return cond
}

export function withoutNvme(content: Content): Content {
  const steps = content.steps
    .filter((step) => !step.id.startsWith('s.m2'))
    .map((step) =>
      step.after.some((id) => id.startsWith('s.m2'))
        ? { ...step, after: step.after.filter((id) => !id.startsWith('s.m2')) }
        : step,
    )
  return {
    ...content,
    steps,
    parts: content.parts.filter((part) => !['m2ssd', 'm2pad'].includes(part.id)),
    slots: content.slots.filter((slot) => !slot.id.startsWith('mb.m2')),
    actions: content.actions
      .filter((action) => !action.id.startsWith('m2.'))
      .map((action) =>
        action.id === 'power.acIn' && action.requires
          ? { ...action, requires: withoutNvmeHold(action.requires) }
          : action,
      ),
    gestures: content.gestures.filter((stage) => !stage.id.startsWith('m2.')),
    poses: content.poses.filter((pose) => !pose.node.startsWith('PIVOT_mb.m2') && pose.part !== 'm2ssd'),
    mistakes: content.mistakes.filter((rule) => !rule.id.startsWith('m2.')),
    postRules: content.postRules.filter((rule) => !rule.id.startsWith('post.m2')),
    holds: content.holds.filter((hold) => !hold.releaseAction.startsWith('m2.')),
    bios: content.bios && { ...content.bios, storage: [] },
  }
}
