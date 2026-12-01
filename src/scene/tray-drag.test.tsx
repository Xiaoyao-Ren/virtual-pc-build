// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, extend } from '@react-three/fiber'
import { Group, PerspectiveCamera, Scene } from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { towerDesk, towerSlot } from '../content/am5/cooler'
import { applyAction } from '../engine/apply'
import { stateForStep } from '../engine/presets'
import type { Action } from '../engine/types'
import { createDragStore } from './drag'
import { DragController } from './DragController'

extend({ Group })
const towerModel = new Group()
vi.mock('./model-cache', () => ({ useModel: () => ({ scene: towerModel }) }))

let root: ReturnType<typeof createRoot>
afterEach(async () => {
  await act(() => root.unmount())
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.unstubAllGlobals()
})

async function setup(parked = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const build = stateForStep(content, parked ? 's.coolerTower' : 's.coolerFilm')
  const tower = content.parts.find(p => p.id === 'cooler')!
  const canvas = document.createElement('canvas'), rect = new DOMRect(0, 0, 400, 400)
  canvas.getBoundingClientRect = () => rect
  const tray = document.createElement('section'), panel = document.createElement('aside')
  tray.className = 'tray'
  panel.className = 'guide-panel'
  const button = tray.appendChild(document.createElement('button'))
  const label = panel.appendChild(document.createElement('label'))
  // The collapsed guide covers the projected CPU socket. Pointer capture keeps
  // delivering events to the original target even when the finger is over UI.
  document.elementFromPoint = (x, y) => y >= 400 ? button : x === 200 && y === 200 ? label : canvas
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, .01, 10)
  camera.position.y = 1
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const desk = new Group(), sockets = new Map([[towerDesk, desk], [towerSlot, new Group()]])
  desk.position.x = -.3
  const drag = createDragStore()
  const onAction = vi.fn((action: Action) => applyAction(content, build, action))
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() {} }
  root = createRoot(canvas)
  await root.configure({ gl, scene, camera, size: { width: 400, height: 400, top: 0, left: 0 }, frameloop: 'never' })
  const bench = await act(async () => root.render(<DragController content={content} drag={drag} build={build}
    sockets={sockets} routes={new Map()} setRoutes={vi.fn()} outlets={new Map()} poses={{}}
    guidance={{ cues: [], highlight: [], arrows: [] }} onAction={onAction} hint={{ current: null }} />))
  let time = 0
  const paint = () => bench.getState().advance(time += 1 / 60, false)
  const pointer = (type: string, x: number, y: number) => new PointerEvent(type, {
    clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0,
  })
  await act(() => { drag.getState().begin(tower, pointer('pointerdown', 55, parked ? 200 : 440), build.placements.cooler) })
  const event = (type: string, x: number, y: number) => act(() => { window.dispatchEvent(pointer(type, x, y)) })
  return { paint, event, onAction, drag, scene, camera }
}

it.each([
  ['tap', 55, 440], ['drag across the tray', 340, 450], ['release over the guide', 200, 200],
])('keeps a tower in the tray on %s', async (_, x, y) => {
  const { event, onAction, drag, paint } = await setup()
  await event('pointermove', x, y)
  paint()
  expect(drag.getState().previewSlot).toBeNull()
  await event('pointerup', x, y)
  expect(onAction).not.toHaveBeenCalled()
})

it.each([
  ['tray', 340, 450, null], ['guide', 200, 200, towerDesk], ['empty canvas', 390, 390, towerDesk],
])('releases a parked tower over the %s', async (_, x, y, expected) => {
  const { event, onAction, drag, paint } = await setup(true)
  await event('pointermove', x, y)
  paint()
  expect(drag.getState().previewSlot).toBe(expected)
  await event('pointerup', x, y)
  if (expected) expect(onAction).not.toHaveBeenCalled()
  else {
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: 'remove', part: 'cooler' })
    expect(onAction.mock.results[0].value.state.placements.cooler).toBeUndefined()
  }
})

it('resamples the bare desk only when the pointer or view changes during a tower drag', async () => {
  const { event, paint, scene, camera } = await setup()
  const hits = vi.spyOn(scene, 'raycast')
  await event('pointermove', 375, 375)
  paint()
  paint()
  expect(hits).toHaveBeenCalledTimes(1)
  await event('pointermove', 380, 375)
  paint()
  expect(hits).toHaveBeenCalledTimes(2)
  camera.position.x += .1
  paint()
  expect(hits).toHaveBeenCalledTimes(3)
  camera.zoom = 1.1
  camera.updateProjectionMatrix()
  paint()
  expect(hits).toHaveBeenCalledTimes(4)
  await event('pointerup', 380, 375)
  expect(hits).toHaveBeenCalledTimes(4)
})
