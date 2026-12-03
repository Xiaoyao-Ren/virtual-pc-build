import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Matrix4, Mesh, MeshStandardMaterial, TubeGeometry, Vector3, type Object3D } from 'three'

import { hoseCurve, hoseLength, hoseRadius, mountedHoseFrame } from './liquid-hose'
const positiveY = new Vector3(0, 1, 0)

function Hose({ pump, radiator, index }: { pump: Object3D; radiator: Object3D; index: number }) {
  const ref = useRef<Mesh>(null)
  const state = useMemo(
    () => ({
      start: new Vector3(),
      end: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
      inverse: new Matrix4(),
      prevStart: new Vector3(Infinity, 0, 0),
      prevEnd: new Vector3(),
      prevA: new Vector3(),
      prevB: new Vector3(),
    }),
    [],
  )
  const material = useMemo(() => new MeshStandardMaterial({ color: '#26282c', roughness: 0.85, metalness: 0.08 }), [])
  useEffect(
    () => () => {
      material.dispose()
    },
    [material],
  )
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const { start, end, a, b, prevStart, prevEnd, prevA, prevB } = state
    pump.getWorldPosition(start)
    radiator.getWorldPosition(end)
    a.copy(positiveY).transformDirection(pump.matrixWorld)
    b.copy(positiveY).transformDirection(radiator.matrixWorld)
    if (mountedHoseFrame(pump, radiator, mesh.matrix, state.inverse)) {
      start.applyMatrix4(state.inverse)
      end.applyMatrix4(state.inverse)
      a.transformDirection(state.inverse)
      b.transformDirection(state.inverse)
    }
    mesh.matrixWorldNeedsUpdate = true
    if (
      start.distanceToSquared(prevStart) < 1e-10 &&
      end.distanceToSquared(prevEnd) < 1e-10 &&
      a.distanceToSquared(prevA) < 1e-9 &&
      b.distanceToSquared(prevB) < 1e-9
    )
      return
    prevStart.copy(start)
    prevEnd.copy(end)
    prevA.copy(a)
    prevB.copy(b)
    mesh.geometry.dispose()
    mesh.geometry = new TubeGeometry(hoseCurve(start.clone(), end.clone(), a, b, index, hoseLength(radiator)), 48, hoseRadius, 10, false)
  })
  return <mesh ref={ref} name={'Sealed hose ' + (index + 1)} matrixAutoUpdate={false} material={material} raycast={() => {}} />
}
export function LiquidHoses({ routes }: { routes: Map<string, Object3D> }) {
  return (
    <>
      {[0, 1].map((i) => {
        const pump = routes.get('cooler:ROUTE_pump.hose' + i),
          radiator = routes.get('aioRadiator:ROUTE_radiator.hose' + i)
        return pump && radiator ? <Hose key={i} index={i} pump={pump} radiator={radiator} /> : null
      })}
    </>
  )
}
