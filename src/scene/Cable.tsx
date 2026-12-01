import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CurvePath, Group, Quaternion, TubeGeometry, Vector3, type Mesh, type Object3D } from 'three'
import type { PartDef, Rotation } from '../engine/types'
import { cableSurface, outletReach, plugCableSpec, restOffset, routedCurves, setHangingPose, type CableGuide, type CableSpec } from './cable.ts'

const direct: Object3D[] = []

export function HangingPlug({ outlet, tether, rotation, children, via = direct }: {
  outlet: Object3D; tether: NonNullable<PartDef['tether']>; rotation: Rotation; children: ReactNode; via?: Object3D[]
}) {
  const mount = useRef<Group>(null)
  useFrame(() => {
    if (!mount.current) return
    const { frame, floorY } = cableSurface(outlet)
    const anchor = via.at(-1)
    const offset = restOffset(tether, anchor?.userData.name ?? 'outlet', rotation)
    const restFloor = floorY + (tether.tipBelowOriginMm ?? 0) / 1000
    setHangingPose(mount.current, outlet, outletReach(outlet, via, tether.lengthMm / 1000, (tether.departureMm ?? 0) / 1000), offset, frame, restFloor, anchor)
  }, -0.125) // After the host drag and live poses, before the cable samples its endpoints.
  return <group ref={mount}>{children}</group>
}

interface CableEnds { departureMm?: number; from: Object3D; to: Object3D; guide?: CableGuide; via?: Object3D[] }

export function Cable({ from, to, spec, guide, departureMm, via = direct }: CableEnds & { spec: CableSpec }) {
  const mesh = useRef<Mesh>(null)
  const invalidate = useThree(s => s.invalidate)
  const nodes = useMemo(() => [from, ...via, to], [from, via, to])
  const guided = !!guide || !!departureMm
  const cache = useRef({
    points: [] as { node: Object3D; position: Vector3 }[],
    position: new Vector3(), orientation: new Quaternion(), approach: new Vector3(), previousApproach: new Vector3(),
    departure: new Vector3(), previousDeparture: new Vector3(),
    floorY: NaN, dirty: true,
  })

  useLayoutEffect(() => {
    cache.current.dirty = true
    invalidate()
  }, [spec.lengthM, spec.radiusM, spec.liftM, spec.floorY, guided, invalidate])
  useFrame(() => {
    const tube = mesh.current
    if (!tube) return
    const c = cache.current
    const surface = cableSurface(from)
    const support = surface.frame
    const floorY = spec.floorY ?? surface.floorY
    let changed = c.dirty || c.floorY !== floorY || c.points.length !== nodes.length
    for (const [i, node] of nodes.entries()) {
      node.getWorldPosition(c.position)
      if (support) support.worldToLocal(c.position)
      const point = c.points[i]
      if (!point || point.node !== node || !point.position.equals(c.position)) {
        if (point) {
          point.node = node
          point.position.copy(c.position)
        } else c.points.push({ node, position: c.position.clone() })
        changed = true
      }
    }
    c.points.length = nodes.length
    if (support) tube.matrixWorld.copy(support.matrixWorld)
    else tube.matrixWorld.identity()
    if (guided) {
      const socket = guide?.socket ?? to
      c.approach.fromArray(guide?.offset ?? [0, .035, 0]).applyQuaternion(socket.getWorldQuaternion(c.orientation))
      if (support) c.approach.applyQuaternion(support.getWorldQuaternion(c.orientation).invert())
    }
    if (departureMm) {
      c.departure.set(0, departureMm / 1000, 0).applyQuaternion(from.getWorldQuaternion(c.orientation))
      if (support) c.departure.applyQuaternion(support.getWorldQuaternion(c.orientation).invert())
    }
    if (!changed && c.approach.equals(c.previousApproach) && c.departure.equals(c.previousDeparture)) return
    c.previousDeparture.copy(c.departure)
    c.previousApproach.copy(c.approach)
    c.dirty = false
    c.floorY = floorY
    const path = new CurvePath<Vector3>()
    path.curves = routedCurves(c.points.map(p => p.position.toArray()), { ...spec, floorY }, guided ? c.approach.toArray() : undefined, departureMm ? c.departure.toArray() : undefined)
    tube.geometry.dispose()
    tube.geometry = new TubeGeometry(path, 32 * path.curves.length, spec.radiusM, 6, false)
    invalidate()
  })
  useLayoutEffect(() => {
    const tube = mesh.current!
    return () => tube.geometry.dispose()
  }, [])

  return <mesh ref={mesh} matrixWorldAutoUpdate={false} raycast={() => {}}>
    <meshStandardMaterial color="#28282a" roughness={0.85} />
  </mesh>
}

export function PlugCable({ lengthMm, diameterMm, ...ends }: CableEnds & { lengthMm: number; diameterMm?: number }) {
  return <Cable {...ends} spec={plugCableSpec(lengthMm, diameterMm)} />
}
