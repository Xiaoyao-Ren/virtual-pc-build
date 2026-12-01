import { createContext, useContext } from 'react'
import type { Object3D, Scene, Vector3 } from 'three'
import type { BuildState, PartDef } from '../engine/types'
import type { PoseNode } from './pose-node'
import type { ProjectedAxis } from '../interaction/gesture'

export interface Grip {
  part: PartDef
  handle: Object3D
  local: Vector3
  root?: Object3D // Mounted frame for retaining the grip point on an anchored drag.
  liftBodyOnPull?: boolean // A guided, liftable body with an inactive captive control under the finger.
  down: PointerEvent
  build: BuildState
}

interface GestureInput {
  scene: Scene
  isActive(): boolean
  pivots: Map<string, PoseNode>
  begin(grip: Grip): void
  reject(reason: string, event: MouseEvent, showHint?: boolean): void
  heldAxis(stageId: string): ProjectedAxis | undefined
}
export const GestureContext = createContext<GestureInput | null>(null)
export const useGestures = () => useContext(GestureContext)!
