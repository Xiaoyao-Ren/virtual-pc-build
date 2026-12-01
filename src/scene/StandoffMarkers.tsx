import { Fragment, useLayoutEffect } from 'react'
import { createPortal, useThree } from '@react-three/fiber'
import { DoubleSide, type Object3D } from 'three'
import { useStore } from 'zustand'
import type { BuildState } from '../engine/types'
import type { DragStore } from './drag'
import { standoffMarkers, type MarkerState } from './standoff-markers'

const colors: Record<MarkerState, string> = { ok: '#d9dcdf', missing: '#ffba42', extra: '#e5484d', loose: '#ed913d', wrong: '#e68438' }
const noRaycast = () => {}

export function StandoffMarkers({ build, drag, nodes }: { build: BuildState; drag: DragStore; nodes: Map<string, Object3D> }) {
  const draggingBoard = useStore(drag, state => state.active?.part.id === 'motherboard')
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => {
    if (!draggingBoard) return
    invalidate()
    return () => invalidate()
  }, [draggingBoard, invalidate])
  if (!draggingBoard) return null

  return standoffMarkers(build).map(({ hole, state }) => {
    const slot = 'case.hole.' + hole
    const socket = nodes.get('SLOT_' + slot)
    return socket && <Fragment key={hole}>{createPortal(
      <mesh rotation-x={-Math.PI / 2} renderOrder={3} raycast={noRaycast}>
        <ringGeometry args={[0.006, 0.008, 40]} />
        <meshBasicMaterial color={colors[state]} side={DoubleSide} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>, socket)}</Fragment>
  })
}
