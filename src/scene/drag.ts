import { createStore } from 'zustand/vanilla'
import { Quaternion, Vector3, type Object3D } from 'three'
import type { PartDef, Placement, Rotation, Vec3 } from '../engine/types'
import type { DropModel } from './snap'
import { hoseEnds, limitHoseTravel, type HoseEnd } from './liquid-hose'
import { clampToLength, type CableGuide } from './cable.ts'

interface DragCable {
  outlet: Object3D
  via: Object3D[]
  anchor: Object3D
  freeLengthM: number
  guide?: CableGuide
  pickup: Object3D // The actual mounting or hanging frame at pointer-down.
  endOffset: Vector3 // Plug-side cable node, relative to the mounting origin.
}

export const dragThresholdPx = 3

export interface DragSession {
  committedToolStroke?: true
  part: PartDef
  pointerId: number
  startX: number
  startY: number
  from?: Placement
  cable?: DragCable
  hoses?: HoseEnd[]
  grabOffset?: Vector3 // Picked point in the mounted part’s local coordinates.
  restoreRotation?: Rotation
}

const cableAnchor = new Vector3(), cableOffset = new Vector3()
const anchorCoords: Vec3 = [0, 0, 0], pointCoords: Vec3 = [0, 0, 0]

// Both the mount and its offset strain relief must stay inside the sphere about the anchor.
export function dragPosition(session: DragSession, target: Vector3, orientation: Quaternion, result?: Vector3): Vector3 {
  if (session.hoses?.length) return limitHoseTravel(session.hoses, target, orientation, result ?? new Vector3())
  if (!session.cable) return result?.copy(target) ?? target
  const { anchor, endOffset, freeLengthM } = session.cable
  const point = result ?? new Vector3()
  anchor.getWorldPosition(cableAnchor).toArray(anchorCoords)
  const offset = cableOffset.copy(endOffset).applyQuaternion(orientation)
  target.toArray(pointCoords)
  const mount = clampToLength(anchorCoords, pointCoords, freeLengthM, pointCoords)
  point.fromArray(mount).add(offset).toArray(pointCoords)
  const end = clampToLength(anchorCoords, pointCoords, freeLengthM, pointCoords)
  return point.fromArray(end).sub(offset)
}

export function createDragStore(canManipulate?: (part?: PartDef) => boolean) {
  let captureTarget: Element | null = null
  return createStore<{
    models: Map<string, DropModel>
    previewSlot: string | null
    active: DragSession | null
    rotation: Rotation
    livePose: { position: Vector3; quaternion: Quaternion } | null
    begin(part: PartDef, event: PointerEvent, from?: Placement, cable?: DragCable, grabOffset?: Vector3): boolean
    rotate(): void
    end(): void
  }>((set, get) => ({
    models: new Map(), previewSlot: null, active: null, livePose: null, rotation: 0,
    begin(part, event, from, cable, grabOffset) {
      if (get().active || event.button !== 0 || !event.isPrimary) return false
      if (canManipulate && !canManipulate(part)) return false
      if (part.tether && !cable?.outlet.parent) return false
      captureTarget = event.target as Element | null
      const rotation = get().rotation
      const active: DragSession = { part, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, from, cable, grabOffset, hoses: hoseEnds(part.id, get().models) }
      const livePose = part.anchored ? { position: new Vector3(), quaternion: new Quaternion() } : null
      if (part.autoAlign || (part.tether && !from)) {
        active.restoreRotation = rotation
        set({ active, livePose, rotation: 0 })
      } else {
        if (part.rotations) active.restoreRotation = rotation
        set({ active, livePose, rotation: from?.rotation ?? (part.rotations && !part.rotations.includes(rotation) ? part.rotations[0] : rotation) })
      }
      return true
    },
    rotate() {
      const part = get().active?.part
      if (canManipulate && !canManipulate(part)) return
      if (part?.autoAlign) return
      const choices: Rotation[] = part?.rotations ?? [0, 90, 180, 270]
      set(state => ({ rotation: choices[(choices.indexOf(state.rotation) + 1) % choices.length] }))
    },
    end() {
      const { active, rotation } = get()
      if (!active) return
      const target = captureTarget
      captureTarget = null
      set({ active: null, previewSlot: null, livePose: null, rotation: active.restoreRotation ?? rotation })
      if (target?.hasPointerCapture?.(active.pointerId)) target.releasePointerCapture(active.pointerId)
    },
  }))
}

export type DragStore = ReturnType<typeof createDragStore>
