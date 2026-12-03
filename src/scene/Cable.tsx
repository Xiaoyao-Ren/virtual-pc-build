import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, TubeGeometry, type Mesh, type Object3D } from 'three'
import type { PartDef, Rotation } from '../engine/types'
import { cableSurface, outletReach, plugCableSpec, restOffset, setHangingPose, type CableGuide, type CableSpec } from './cable.ts'

import { CableShape } from './cable-shape'

const direct: Object3D[] = []

export function HangingPlug({ outlet, tether, departureMm, rotation, children, via = direct }: {
  outlet: Object3D; tether: NonNullable<PartDef['tether']>; departureMm: number; rotation: Rotation; children: ReactNode; via?: Object3D[]
}) {
  const mount = useRef<Group>(null)
  useFrame(() => {
    if (!mount.current) return
    const { frame, floorY } = cableSurface(outlet)
    const anchor = via.at(-1)
    const offset = restOffset(tether, anchor?.userData.name ?? 'outlet', rotation)
    const restFloor = floorY + (tether.tipBelowOriginMm ?? 0) / 1000
    setHangingPose(mount.current, outlet, outletReach(outlet, via, tether.lengthMm / 1000, departureMm / 1000), offset, frame, restFloor, anchor)
  }, -0.125) // After the host drag and live poses, before the cable samples its endpoints.
  return <group ref={mount}>{children}</group>
}

interface CableEnds { terminalMm?: number; departureMm?: number; from: Object3D; to: Object3D; guide?: CableGuide; via?: Object3D[] }

export function Cable({ from, to, spec, guide, departureMm, terminalMm, via = direct }: CableEnds & { spec: CableSpec }) {
  const mesh = useRef<Mesh>(null)
  const invalidate = useThree(s => s.invalidate)
  const nodes = useMemo(() => [from, ...via, to], [from, via, to])
  const guided = !!guide || !!departureMm
  const shape = useMemo(() => new CableShape(), [])
  useLayoutEffect(() => { invalidate() }, [spec.lengthM, spec.radiusM, spec.liftM, spec.floorY, guided, departureMm, terminalMm, invalidate])
  useFrame(() => {
    const tube = mesh.current
    if (!tube) return
    const { support, path } = shape.read(nodes, spec, guide, departureMm, terminalMm)
    if (support) tube.matrixWorld.copy(support.matrixWorld)
    else tube.matrixWorld.identity()
    if (!path) return
    tube.geometry.dispose()
    tube.geometry = new TubeGeometry(path, 32 * path.curves.length, spec.radiusM, 6, false)
    invalidate()
  })
  useLayoutEffect(() => {
    const tube = mesh.current!
    return () => tube.geometry.dispose()
  }, [])

  return <mesh ref={mesh} name={from.userData.name ?? from.name} matrixWorldAutoUpdate={false} raycast={() => {}}>
    <meshStandardMaterial color="#28282a" roughness={0.85} />
  </mesh>
}

export function PlugCable({ lengthMm, diameterMm, ...ends }: CableEnds & { lengthMm: number; diameterMm?: number }) {
  return <Cable {...ends} spec={plugCableSpec(lengthMm, diameterMm)} />
}
