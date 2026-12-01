import { useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { createAirflowArrow } from './airflow-arrow'

export function AirflowArrow() {
  const arrow = useMemo(() => createAirflowArrow(), [])
  const invalidate = useThree(s => s.invalidate)
  useLayoutEffect(() => {
    invalidate()
    return () => {
      arrow.geometry.dispose()
      arrow.material.dispose()
      invalidate()
    }
  }, [arrow, invalidate])
  return <primitive object={arrow} />
}
