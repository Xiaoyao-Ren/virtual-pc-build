import type { DragRegion } from '../engine/types'

export function regionAt(localX: number, halfLength: number): DragRegion {
  if (localX >= halfLength / 3) return 'end-a'
  if (localX <= -halfLength / 3) return 'end-b'
  return 'middle'
}
