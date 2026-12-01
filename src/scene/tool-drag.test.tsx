// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, extend } from '@react-three/fiber'
import { Group, OrthographicCamera, Scene } from 'three'
import { expect, it, vi } from 'vitest'
import { useStore } from 'zustand'
import { createAppStore } from '../app/store'
import { am5Content } from '../content/am5'
import { stateForStep } from '../engine/presets'
import * as audio from './sound'
import { DragController } from './DragController'
import { createDragStore } from './drag'
import { GestureController } from './GestureController'

extend({ Group })
const tube = new Group()
vi.mock('./model-cache', () => ({ useModel: () => ({ scene: tube }) }))

it('shows failed paste attempts in the pointer hint and clears it when a fresh diagonal succeeds', async () => {
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const canvas = document.createElement('canvas')
  const size = { left: 0, top: 0, width: 400, height: 400 }
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400))
  Object.defineProperties(canvas, { clientWidth: { value: 400 }, clientHeight: { value: 400 } })
  const camera = Object.assign(new OrthographicCamera(-.2, .2, .2, -.2, .001, 2), { manual: true })
  camera.position.y = .5
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()

  const content = am5Content, slot = 'mb.cooler.tower'
  const app = createAppStore(content, { state: stateForStep(content, 's.coolerSprings') }, false)
  const part = content.parts.find(p => p.id === 'pasteTube')!
  const drag = createDragStore()
  const surface = new Group()
  surface.position.y = .01
  const sockets = new Map([[slot, surface]])
  const hint = { current: document.createElement('output') }
  hint.current.hidden = true
  const root = createRoot(canvas)
  function Bench() {
    const build = useStore(app, s => s.build)
    const props = { content, build, drag, sockets, outlets: new Map(), routes: new Map(), setRoutes: vi.fn(), poses: {}, guidance: { cues: [], arrows: [], highlight: [] },
      onAction: app.getState().dispatch, hint }
    return <GestureController {...props}><DragController {...props} /></GestureController>
  }
  const pointer = (type: string, x: number, y: number) => new PointerEvent(type, {
    clientX: x, clientY: y, button: 0, pointerId: 3, isPrimary: true,
  })
  const begin = () => act(() => { drag.getState().begin(part, pointer('pointerdown', -20, 180)) })
  const send = (type: string, x: number, y: number) => act(() => { window.dispatchEvent(pointer(type, x, y)) })
  const checkHint = (text: string) => {
    expect(hint.current.hidden).toBe(false)
    expect(hint.current.textContent).toContain(text)
  }
  try {
    const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() {} }
    await root.configure({ gl, size, camera, scene: new Scene(), frameloop: 'never' })
    await act(async () => { root.render(<Bench />) })
    await begin()
    await send('pointerup', 192, 208)
    checkHint('先拆下散热器')
    expect(sound.mock.calls).toEqual([['deny']])
    await act(() => { app.getState().dispatch({ type: 'remove', part: 'cooler' }) })
    await begin()
    await send('pointermove', 192, 208)
    checkHint('先擦掉旧硅脂')
    await send('pointerup', 192, 208)
    await send('lostpointercapture', 192, 208)
    checkHint('先擦掉旧硅脂')
    await act(() => { app.getState().dispatch({ type: 'do', action: 'cooler.paste.wipe' }) })

    await begin()
    await send('pointermove', 219, 208) // 27 mm from the first arrow's start.
    checkHint('从箭头起点开始划')
    await send('pointermove', 192, 208)
    expect(hint.current.hidden).toBe(true)
    await send('pointermove', 216, 232) // Perpendicular to the first diagonal.
    checkHint('从箭头起点开始划')
    await send('pointerup', 216, 232)
    checkHint('从箭头起点开始划')
    expect(app.getState().build.flags['mb.cpu.paste.none']).toBe(true)

    sound.mockClear()
    for (const [y, endY] of [[208, 143], [192, 257]]) {
      await begin()
      await send('pointermove', 192, y)
      await send('pointermove', 257, endY)
      await send('pointerup', 261, endY)
    }
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['spread', 'spread'])
    expect(app.getState().build.flags['mb.cpu.paste.x']).toBe(true)
    await begin()
    await act(() => { app.getState().dispatch({ type: 'do', action: 'power.acIn' }) })
    sound.mockClear()
    await send('pointermove', 192, 208)
    await send('pointerup', 192, 208)
    expect(drag.getState().active).toBeNull()
    checkHint('先拔下电源线')
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['deny'])
  } finally {
    await act(() => root.unmount())
    sound.mockRestore()
    vi.unstubAllGlobals()
  }
})
