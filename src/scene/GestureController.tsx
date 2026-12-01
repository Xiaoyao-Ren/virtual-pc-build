import { useLayoutEffect, useMemo, type ReactNode, type RefObject } from 'react'
import { useThree } from '@react-three/fiber'
import { GestureContext } from './gesture-context'
import { createGestureInput } from './gesture-input'
import type { InteractiveSceneProps } from './Workbench'

type Props = Pick<InteractiveSceneProps, 'content' | 'onAction' | 'drag' | 'beforeAcIn' | 'getGuidance' | 'getBuild'> & {
  hint: RefObject<HTMLOutputElement | null>
  revision?: number
  children: ReactNode
}

export function GestureController({ content, onAction, drag, getGuidance, getBuild, hint, children, revision, beforeAcIn }: Props) {
  const get = useThree(state => state.get)
  const camera = useThree(state => state.camera)
  const scene = useThree(state => state.scene)
  const invalidate = useThree(state => state.invalidate)
  const canvas = useThree(state => state.gl.domElement)
  const controller = useMemo(() => createGestureInput({ content, onAction, drag, beforeAcIn, getBuild, getGuidance }, {
    camera, canvas, invalidate, getHint: () => hint.current,
    enableOrbit(on) {
      const controls = get().controls
      if (controls && 'enabled' in controls) controls.enabled = on
    },
  }), [content, onAction, drag, beforeAcIn, getGuidance, getBuild, get, hint, camera, canvas, invalidate])
  useLayoutEffect(() => controller.listen(), [controller, revision])
  const context = useMemo(() => ({ ...controller, scene }), [controller, scene])
  return <GestureContext.Provider value={context}>{children}</GestureContext.Provider>
}
