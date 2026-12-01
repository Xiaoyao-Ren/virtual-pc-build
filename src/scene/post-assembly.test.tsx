// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import type { CanvasProps, RootState } from '@react-three/fiber'
import { useModel } from './model-cache'
import { useStore } from 'zustand'
import { assert, expect, it, vi } from 'vitest'
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PropertyBinding, Raycaster, Vector2, Vector3, type Scene } from 'three'
import { createAppStore } from '../app/store'
import { am5Content } from '../content/am5'
import { doAction } from '../content/am5/cooler'
import { demoState } from '../engine/presets'
import { deserializeState, serializeState } from '../engine/serialize'
import { loadModel } from '../models/build-fixture'
import { modelUrl } from './model-url'
import { Workbench } from './Workbench'
import { PostTimelineProvider } from './post-timeline'

const precompile = vi.fn(async (_group: Group, _camera: unknown, _scene: Scene) => {})
const files = new Map<string, { scene: Group }>()
let view: RootState
// The stand-in renderer cannot draw the reflection map.
vi.mock('./StudioLight', () => ({ StudioLight: () => null }))

vi.mock('./model-cache', () => ({
  useModel: vi.fn((url: string) => files.get(url)), preloadModels() {}, useModelsReady: () => true,
  useModelCounts: () => ({ ready: files.size, failed: 0 }),
}))

// Keep Canvas's real context bridge, R3F reconciler, portals and frame callbacks.
vi.mock('@react-three/fiber', async importOriginal => {
  const fiber = await importOriginal<typeof import('@react-three/fiber')>()
  const renderer: CanvasProps['gl'] = ({ canvas }) => ({
    domElement: canvas, setSize() {}, setPixelRatio() {}, compileAsync: precompile,
    render(scene: Scene) { scene.updateMatrixWorld() },
  })
  return { ...fiber, Canvas: (props: CanvasProps) => <fiber.Canvas {...props} gl={renderer}
    frameloop="never" onCreated={state => { view = state }} /> }
})

it('drives the nested PartModel instances on a restored boot, then labels only the first local DRAM training phase', async () => {
  const models = new Set(am5Content.parts.map(part => part.model))
  await Promise.all([...models].map(async name => files.set(modelUrl(name), await loadModel(name))))
  const saved = demoState(am5Content, { base: 'complete', actions: ['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction) })
  const build = deserializeState(am5Content, serializeState(saved))!
  const store = createAppStore(am5Content, { state: build }, false)

  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 800))
  const fillText = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype as { getContext(kind: '2d'): CanvasRenderingContext2D | null }, 'getContext').mockReturnValue({ fillRect: vi.fn(), fillText } as unknown as CanvasRenderingContext2D)
  function Bench() {
    const state = useStore(store, s => s.build)
    return <Workbench build={state} content={am5Content} onAction={store.getState().dispatch} />
  }

  const node = (name: string) => {
    const found = view.scene.getObjectByName(PropertyBinding.sanitizeNodeName(name))
    assert.isDefined(found, name)
    return found
  }
  const lamp = (name: string) => {
    const mesh = node(name)
    assert.instanceOf(mesh, Mesh)
    assert.instanceOf(mesh.material, MeshStandardMaterial)
    return mesh.material.emissive.getHexString()
  }
  const command = (id: string) => act(() => { expect(store.getState().dispatch(doAction(id)).ok).toBe(true) })
  const mounted = render(<PostTimelineProvider store={store}><Bench /></PostTimelineProvider>)
  const host = mounted.container
  try {
    await act(async () => { window.dispatchEvent(new Event('resize')) })
    let time = 0
    const frame = () => view.advance(time += 1 / 60, false)
    frame()
    const [warmModels, , litScene] = precompile.mock.calls.at(-1)!
    expect(litScene === view.scene).toBe(true)
    expect(warmModels.isGroup).toBe(true)
    const lcd = node('SCREEN_monitor')
    assert.instanceOf(lcd, Mesh)
    assert.instanceOf(lcd.material, MeshBasicMaterial)
    expect(lcd.material.map).toBeInstanceOf(CanvasTexture)
    expect(fillText.mock.calls.flat()).toContain('UEFI BIOS Utility — EZ Mode')
    const led = (id: string) => lamp('LED_mb.qled.' + id)
    expect(['CPU', 'DRAM', 'VGA', 'BOOT'].map(led)).toEqual(Array(4).fill('000000'))
    expect(lamp('LED_case.power')).toBe('ffddaa')
    const rotors = ['fan', 'rearFan', 'case.frontFanLower', 'case.frontFanUpper'].map(id => node('PIVOT_' + id + '.rotor'))
    const turns = () => {
      const before = rotors.map(rotor => rotor.quaternion.clone())
      frame()
      return rotors.map((rotor, i) => !rotor.quaternion.equals(before[i]))
    }
    // Settle the initial dolly, then back out until all four rotors fit in the same view.
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 2000)
    frame()
    view.camera.position.set(0, .6, 2)
    expect(turns()).toEqual(Array(4).fill(true))
    vi.useFakeTimers()
    command('power.switchOff')
    expect(lamp('LED_case.power')).toBe('000000')
    expect(turns()).toEqual(Array(4).fill(false))
    command('power.switchOn')
    command('power.button')
    expect(led('CPU')).toBe('ff3024')
    const loads = vi.mocked(useModel).mock.calls.length
    expect(host.textContent).not.toContain('演练已加速')
    act(() => vi.advanceTimersByTime(300))
    frame()
    expect(led('DRAM')).toBe('ffc600')
    const tag = host.querySelector<HTMLElement>('.post-training-label')
    assert.isNotNull(tag)
    expect(tag.textContent).toBe('演练已加速')
    const anchor = node('LED_mb.qled.DRAM')
    const position = anchor.getWorldPosition(new Vector3()).project(view.camera)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(position.x, position.y), view.camera)
    expect(ray.intersectObjects(anchor.children, true)).toEqual([])
    expect((tag.firstElementChild as HTMLElement).style.pointerEvents).toBe('none')
    const x = (1 + position.x) * 400, y = (1 - position.y) * 400
    const match = tag.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/)
    assert.isNotNull(match)
    expect(Number(match[1])).toBeCloseTo(x)
    expect(Number(match[2])).toBeCloseTo(y)
    act(() => vi.advanceTimersByTime(1400))
    expect(host.textContent).not.toContain('演练已加速')
    expect(led('VGA')).toBe('ffffff')
    expect(vi.mocked(useModel).mock.calls.length).toBe(loads)
    act(() => vi.advanceTimersByTime(600))
    command('power.switchOff')
    command('power.switchOn')
    command('power.button')
    act(() => vi.advanceTimersByTime(300))
    expect(led('DRAM')).toBe('ffc600')
    expect(host.textContent).not.toContain('演练已加速')
  } finally {
    mounted.unmount()
    files.clear()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})
