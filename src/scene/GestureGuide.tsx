import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { Html, ScreenSizer } from '@react-three/drei'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { Group, Vector3, type Object3D } from 'three'
import type { DragRegion, GestureStage, Vec3 } from '../engine/types'
import { TURN_GUIDE_RADIUS_PX } from '../interaction/turn'
import type { ProjectedAxis } from '../interaction/gesture'
import { guideInk } from './highlights'
import { useGestures } from './gesture-context'
import { gripPoint, screenAxis, turnPivot } from './gesture-geometry'

interface ArrowProps { stage: GestureStage; localGrip?: Vec3; bodyGrip?: boolean; region?: DragRegion; handle: Object3D }

export function GestureArrow(props: ArrowProps) {
  return props.stage.turn ? <TurnArrow {...props} /> : <LinearArrow {...props} />
}

const forward = new Vector3(0, 0, 1)

function TurnArrow({ stage, handle }: ArrowProps) {
  const { scene } = useGestures()
  const arcRadius = stage.turnRadiusPx ?? TURN_GUIDE_RADIUS_PX
  const pivot = useMemo(() => turnPivot(handle), [handle])
  const arrow = useMemo(() => new Group(), [])
  const axis = useMemo(() => new Vector3(), [])
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => { invalidate() }, [handle, stage, invalidate])
  useFrame(() => {
    handle.updateWorldMatrix(true, false)
    arrow.position.setFromMatrixPosition(pivot.matrixWorld)
    // The torus sweeps counterclockwise about +Z. Flip its normal to tighten.
    axis.fromArray(stage.axis).transformDirection(handle.matrixWorld).multiplyScalar(-stage.turn!)
    arrow.quaternion.setFromUnitVectors(forward, axis)
  }, -0.5) // Update the world pose before ScreenSizer measures it on this frame.
  return createPortal(<primitive object={arrow} userData={{ turnArrow: { id: stage.id, part: stage.part, handle: stage.handle } }}>
    <ScreenSizer>
      <mesh renderOrder={2}>
        <torusGeometry args={[arcRadius, 1.7, 6, 36, 1.5 * Math.PI]} />
        <meshBasicMaterial {...guideInk} />
      </mesh>
      <mesh position={[0, -arcRadius, 0]} rotation-z={-Math.PI / 2} renderOrder={2}>
        <coneGeometry args={[4.5, 10, 12]} />
        <meshBasicMaterial {...guideInk} />
      </mesh>
    </ScreenSizer>
  </primitive>, scene)
}

function LinearArrow({ stage, region = stage.region, handle, localGrip, bodyGrip }: ArrowProps) {
  const point = useMemo(() => stage.tool ? new Vector3(...stage.tool.start) : gripPoint(handle, region, localGrip), [stage.tool, handle, region, localGrip])
  const projection = useMemo<ProjectedAxis>(() => ({ dir: [0, 0], lengthPx: 0 }), [])
  const gestures = useGestures()
  const arrow = useRef<HTMLDivElement>(null)
  const invalidate = useThree(state => state.invalidate)
  const attach = useCallback((element: HTMLDivElement | null) => {
    arrow.current = element
    if (element) invalidate()
  }, [invalidate])
  useFrame(({ camera, gl }) => {
    if (!arrow.current) return
    const projected = gestures.heldAxis(stage.id) ?? screenAxis(stage, handle, point, camera, gl.domElement, projection)
    arrow.current.hidden = !projected
    if (projected) {
      const angle = Math.atan2(projected.dir[1], projected.dir[0])
      arrow.current.style.transform = `rotate(${angle}rad)`
    }
  })
  return createPortal(<Html position={point} style={{ pointerEvents: 'none' }} zIndexRange={[1, 0]}>
    <div ref={attach} data-body={bodyGrip || undefined} data-tool={stage.tool?.part} data-region={region} data-arrow={stage.id} data-part={stage.part} data-handle={stage.handle} className="gesture-arrow" aria-hidden="true" />
  </Html>, handle)
}
