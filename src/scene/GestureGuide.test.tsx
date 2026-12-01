// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { isValidElement, type ReactNode } from 'react'
import { Object3D, OrthographicCamera, Scene, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content } from '../content/am5'
import { screwContent, screwPivot } from '../engine/__fixtures__/screw'
import { GestureArrow } from './GestureGuide'
import { GestureContext } from './gesture-context'

interface FrameView {
  camera: OrthographicCamera
  gl: { domElement: HTMLCanvasElement }
}
const invalidate = vi.fn()
let frame: (view: FrameView) => void
let arc: Object3D | undefined
vi.mock('@react-three/fiber', () => ({
  createPortal: (children: ReactNode) => {
    if (isValidElement<{ object: Object3D }>(children) && children.type === 'primitive') {
      arc = children.props.object
      return null
    }
    return children
  },
  useThree: (select: (state: { invalidate: typeof invalidate }) => unknown) => select({ invalidate }),
  useFrame: (callback: typeof frame) => { frame = callback },
}))
vi.mock('@react-three/drei', () => ({ Html: ({ children }: { children: ReactNode }) => children, ScreenSizer: () => null }))

it('projects the visible arrow on existing frames without requesting another frame', () => {
  const stage = am5Content.gestures.find(stage => stage.id === 'dimm.A2.press')!
  const camera = new OrthographicCamera(-0.1, 0.1, 0.1, -0.1)
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 1000 }, clientHeight: { value: 1000 } })
  const view = { camera, gl: { domElement: canvas } }
  const gestures = { scene: new Scene(), pivots: new Map(), begin: vi.fn(), reject: vi.fn(), heldAxis: () => undefined, isActive: () => false }
  const { container } = render(<GestureContext.Provider value={gestures}>
    <GestureArrow stage={stage} handle={new Object3D()} />
  </GestureContext.Provider>)
  const arrow = container.querySelector<HTMLDivElement>('.gesture-arrow')!
  expect(invalidate).toHaveBeenCalledTimes(1) // Project once after the DOM ref attaches.
  invalidate.mockClear()
  frame(view)
  expect(arrow.hidden).toBe(false)
  const initial = arrow.style.transform
  expect(initial).toContain('rotate(')
  frame(view)
  expect(invalidate).not.toHaveBeenCalled()
  expect(arrow.style.transform).toBe(initial)
  camera.rotateZ(Math.PI / 4)
  camera.updateMatrixWorld()
  frame(view)
  expect(arrow.style.transform).not.toBe(initial)
  expect(invalidate).not.toHaveBeenCalled()
})

it('centers the arc at the pivot, points it around the transformed axis, and lets the demand loop sleep', () => {
  const pivot = new Object3D(), handle = new Object3D()
  pivot.userData.name = screwPivot
  pivot.position.set(1, 2, 3)
  pivot.add(handle)
  handle.position.x = 0.01
  handle.rotation.y = Math.PI / 2 // The screw points along world +X.
  const gestures = { scene: new Scene(), pivots: new Map(), begin: vi.fn(), reject: vi.fn(), heldAxis: () => undefined, isActive: () => false }
  const view = { camera: new OrthographicCamera(), gl: { domElement: document.createElement('canvas') } }
  const cue = (index: number) => <GestureContext.Provider value={gestures}>
    <GestureArrow stage={screwContent.gestures[index]} handle={handle} />
  </GestureContext.Provider>
  invalidate.mockClear()
  const { rerender } = render(cue(0))
  expect(invalidate).toHaveBeenCalledTimes(1)
  invalidate.mockClear()
  frame(view)
  expect(arc!.position.toArray()).toEqual([1, 2, 3])
  const normal = () => new Vector3(0, 0, 1).applyQuaternion(arc!.quaternion)
  expect(normal().x).toBeCloseTo(-1) // Clockwise as seen from the head.
  frame(view)
  expect(invalidate).not.toHaveBeenCalled()
  rerender(cue(1))
  expect(invalidate).toHaveBeenCalledTimes(1)
  invalidate.mockClear()
  pivot.position.z = 3.001
  frame(view)
  expect(arc!.position.z).toBe(3.001)
  expect(normal().x).toBeCloseTo(1)
  expect(invalidate).not.toHaveBeenCalled()
})
