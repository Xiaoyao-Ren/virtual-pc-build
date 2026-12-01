// @vitest-environment jsdom
import { Profiler, StrictMode, useContext, type ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, assert, expect, it, vi } from 'vitest'
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three'
import { createAppStore } from '../app/store'
import { am5Content as content } from '../content/am5'
import { doAction } from '../content/am5/cooler'
import { completeState, demoState } from '../engine/presets'
import { loadBuild } from '../models/build-fixture'
import { PostPanel } from '../ui/PostPanel'
import * as audio from './sound'
import { PostEffects } from './PostEffects'
import { PostTimelineContext, PostTimelineProvider, usePostTimeline } from './post-timeline'

const camera = new PerspectiveCamera(50, 1, 0.01, 10)
camera.position.z = 2
camera.updateMatrixWorld()
const view = { camera, invalidate: vi.fn() }
let frame: (state: typeof view, delta: number) => void
vi.mock('@react-three/drei', () => ({ Html: ({ children }: { children: ReactNode }) => children }))
vi.mock('@react-three/fiber', () => ({
  createPortal: (children: ReactNode) => children,
  useFrame: (fn: typeof frame) => { frame = fn },
  useThree: (select: (state: typeof view) => unknown) => select(view),
}))

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers() })

function mockCanvas() {
  const fillText = vi.fn(), fillRect = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype as { getContext(kind: '2d'): CanvasRenderingContext2D | null }, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
    return { canvas: this, fillRect, fillText } as unknown as CanvasRenderingContext2D
  })
  return { fillText, fillRect }
}

function fixtures() {
  const nodes = new Map<string, Object3D>()
  const leds = ['CPU', 'DRAM', 'VGA', 'BOOT', 'power'].map((led, i) => {
    const material = new MeshStandardMaterial()
    material.userData.litColor = ['#ff3024', '#ffc600', '#ffffff', '#baff32', '#ffddaa'][i]
    const lens = new Mesh(undefined, material)
    nodes.set(led === 'power' ? 'LED_case.power' : 'LED_mb.qled.' + led, lens)
    return lens
  })
  const rotors = ['fan', 'case.frontFanLower', 'case.frontFanUpper', 'rearFan'].map(name => {
    const pivot = new Group()
    pivot.userData.axis = [0, 0, 1]
    pivot.add(new Mesh(new BoxGeometry(.12, .12, .01)))
    nodes.set('PIVOT_' + name + '.rotor', pivot)
    return pivot
  })
  const lcd = new Mesh(undefined, new MeshBasicMaterial())
  nodes.set('SCREEN_monitor', lcd)
  const { fillRect, fillText } = mockCanvas()
  return { nodes, leds, rotors, lcd, fillRect, fillText }
}

function setup(build = completeState(content), configure?: (hardware: ReturnType<typeof fixtures>) => void) {
  vi.useFakeTimers()
  const hardware = fixtures()
  configure?.(hardware)
  const store = createAppStore(content, { state: build }, false)
  const commits = vi.fn()
  function Bench() {
    const timeline = usePostTimeline(store)
    return <PostEffects timeline={timeline} nodes={hardware.nodes} />
  }
  const rendered = render(<Profiler id="post" onRender={commits}><Bench /></Profiler>)
  const command = (action: string) => act(() => { expect(store.getState().dispatch(doAction(action)).ok).toBe(true) })
  const boot = () => { for (const action of ['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button']) command(action) }
  const lit = () => hardware.leds.map(mesh => mesh.material.emissive.getHexString())
  const spin = () => {
    const before = hardware.rotors.map(rotor => rotor.quaternion.clone())
    frame(view, 1 / 60)
    return hardware.rotors.map((rotor, i) => !rotor.quaternion.equals(before[i]))
  }
  return { ...hardware, ...rendered, boot, command, lit, spin, commits, store }
}

it('lights the authored lenses and rotates visible powered pivots without React commits or screen uploads per frame', () => {
  const s = setup()
  const texture = s.lcd.material.map!
  expect(texture).toBeInstanceOf(CanvasTexture)
  expect(texture.flipY).toBe(false)
  expect(s.lit()).toEqual(Array(5).fill('000000'))
  expect(s.spin()).toEqual(Array(4).fill(false))
  s.boot()
  expect(s.lit()).toEqual(['ff3024', '000000', '000000', '000000', 'ffddaa'])
  const blackVersion = texture.version
  for (const [ms, color] of [[300, 'ffc600'], [1400, 'ffffff'], [300, 'baff32']] as const) {
    act(() => vi.advanceTimersByTime(ms))
    expect(s.lit().slice(0, 4).filter(hex => hex !== '000000')).toEqual([color])
    expect(texture.version).toBe(blackVersion)
  }
  act(() => vi.advanceTimersByTime(300))
  expect(s.lit().slice(0, 4)).toEqual(Array(4).fill('000000'))
  expect(s.fillText.mock.calls.flat()).toContain('UEFI BIOS Utility — EZ Mode')
  s.commits.mockClear()
  const biosVersion = texture.version
  view.invalidate.mockClear()
  act(() => { for (let i = 0; i < 20; i++) expect(s.spin()).toEqual(Array(4).fill(true)) })
  expect(view.invalidate).toHaveBeenCalledTimes(20)
  expect(s.commits).not.toHaveBeenCalled()
  expect(texture.version).toBe(biosVersion)
  s.command('display.toGpu')
  expect(texture.version).toBe(biosVersion)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
  hidden.mockReturnValue(false)
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(view.invalidate).toHaveBeenCalled()
  s.command('power.switchOff')
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
  expect(s.lit()).toEqual(Array(5).fill('000000'))
})

it('uses the actual lead, header, rotor mount and PLED polarity', () => {
  const build = completeState(content)
  build.placements.coolerFanPlug.slot = 'mb.fan.CHA_FAN4'
  delete build.placements.frontFanUpperPlug
  delete build.placements.rearFan
  delete build.placements.rearFanScrews
  delete build.placements.rearFanPlug
  build.placements.fpPled.slot = 'mb.panel.reset'
  const s = setup(build)
  s.boot()
  expect(s.lit()[4]).toBe('000000')
  expect(s.spin()).toEqual([true, true, false, false])
  act(() => vi.advanceTimersByTime(2300))
  expect(s.fillText.mock.calls.flat()).toContain('Press F1 to Run SETUP')
  act(() => s.store.getState().confirmF1())
  expect(s.fillText.mock.calls.flat()).toContain('CPU_FAN   未接')
})

it('stops both front fans when their board lead is open and keeps a reversed PLED dark', () => {
  const build = completeState(content)
  delete build.placements.frontFanLowerPlug
  build.placements.fpPled.rotation = 180
  const s = setup(build)
  s.boot()
  expect(s.spin()).toEqual([true, false, false, true])
  expect(s.lit()[4]).toBe('000000')
})

it('shows the firmware error with an installed rear fan and no powered fan leads, then sleeps', () => {
  const build = completeState(content)
  for (const part of ['coolerFanPlug', 'frontFanLowerPlug', 'rearFanPlug']) delete build.placements[part]
  const s = setup(build)
  s.boot()
  act(() => vi.advanceTimersByTime(2300))
  expect(s.fillText.mock.calls.flat()).toContain('CPU Fan speed detection error!')
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
})

it('keeps Q-LED and all rotors still at an undocumented fatal stage even with fully connected fans', () => {
  const build = completeState(content)
  delete build.placements.epsCpu
  const s = setup(build)
  s.boot()
  expect(s.lit()).toEqual(['000000', '000000', '000000', '000000', '000000'])
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
})

it.each([
  ['post.noCpu', '000000', '000000'], ['post.noRam', '000000', 'ffc600'],
  ['post.noCooler', '000000', '000000'], ['post.springsUnengaged', '000000', '000000'],
  ['post.extraStandoff', '000000', '000000'], ['post.noAc', '000000', '000000'],
])('holds only the sourced lamps and leaves all rotors still on a restored %s result', (id, cpu, dram) => {
  const build = demoState(content, content.postRules.find(rule => rule.id === id)!.demo)
  const s = setup(build)
  expect(s.lit().slice(0, 4)).toEqual([cpu, dram, '000000', '000000'])
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
})

it.each([
  ['missing pivot', null], ['missing axis', undefined], ['zero axis', [0, 0, 0]],
  ['short axis', [1, 0]], ['non-finite axis', [NaN, 0, 1]], ['non-unit axis', [2, 0, 0]],
])('skips a rotor with %s and continues spinning the other powered rotors', (_, axis) => {
  const s = setup(completeState(content), ({ nodes, rotors }) => {
    if (axis === null) nodes.delete('PIVOT_fan.rotor')
    else rotors[0].userData.axis = axis
  })
  s.boot()
  expect(s.spin()).toEqual([false, true, true, true])
})

it('lets the demand loop sleep when the monitor close-up moves all powered rotors outside the camera', () => {
  const s = setup()
  s.boot()
  for (const rotor of s.rotors) rotor.position.x = 10
  view.invalidate.mockClear()
  expect(s.spin()).toEqual(Array(4).fill(false))
  expect(view.invalidate).not.toHaveBeenCalled()
  s.rotors[1].position.x = 0
  expect(s.spin()).toEqual([false, true, false, false])
  expect(view.invalidate).toHaveBeenCalledOnce()
})

it('shares one clock with the panel on the shipped GLBs and releases instance materials on unmount', async () => {
  const build = completeState(content)
  const assembled = await loadBuild(build)
  const nodes = new Map<string, Object3D>()
  for (const [part, names] of [
    ['motherboard', ['CPU', 'DRAM', 'VGA', 'BOOT'].map(id => 'LED_mb.qled.' + id)],
    ['case', ['LED_case.power', 'PIVOT_case.frontFanUpper.rotor', 'PIVOT_case.frontFanLower.rotor']],
    ['coolerFan', ['PIVOT_fan.rotor']], ['rearFan', ['PIVOT_rearFan.rotor']], ['monitor', ['SCREEN_monitor']],
  ] as const) for (const name of names) nodes.set(name, assembled.node(part, name))
  const lens = nodes.get('LED_mb.qled.DRAM') as Mesh
  const lcd = nodes.get('SCREEN_monitor') as Mesh
  const originalLens = lens.material, originalScreen = lcd.material
  const { fillText } = mockCanvas()
  vi.useFakeTimers()
  const store = createAppStore(content, { state: build }, false)
  function Hardware() {
    return <PostEffects nodes={nodes} timeline={useContext(PostTimelineContext)!} />
  }
  const bench = (panel: boolean) => <StrictMode><PostTimelineProvider store={store}>
    <Hardware />{panel && <PostPanel store={store} />}
  </PostTimelineProvider></StrictMode>
  const { rerender, unmount } = render(bench(true))
  assert.instanceOf(lcd.material, MeshBasicMaterial)
  const texture = lcd.material.map
  assert.instanceOf(texture, CanvasTexture)
  const disposeTexture = vi.spyOn(texture, 'dispose')
  act(() => {
    for (const action of ['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button']) store.getState().dispatch(doAction(action))
  })
  expect(vi.getTimerCount()).toBe(4)
  act(() => vi.advanceTimersByTime(300))
  expect(screen.getByLabelText('Q-LED 指示灯').querySelector('[aria-current]')?.textContent).toBe('DRAM')
  assert.instanceOf(lens.material, MeshStandardMaterial)
  expect(lens.material.emissive.getHexString()).toBe('ffc600')
  expect(lens.material).not.toBe(originalLens)
  const rotor = nodes.get('PIVOT_fan.rotor')!
  const expected = rotor.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(...rotor.userData.axis), 12 / 60))
  frame(view, 1 / 60)
  expect(rotor.quaternion.angleTo(expected)).toBeLessThan(1e-6)
  rerender(bench(false))
  act(() => vi.advanceTimersByTime(2000))
  rerender(bench(true))
  expect(screen.getByRole('heading', { name: '进入 BIOS' })).toBeTruthy()
  expect(fillText.mock.calls.flat()).toContain('UEFI BIOS Utility — EZ Mode')
  expect(vi.getTimerCount()).toBe(0)
  expect(lens.material).toBe(originalLens)
  unmount()
  expect(lcd.material).toBe(originalScreen)
  expect(disposeTexture).toHaveBeenCalledOnce()
})

it('requests fan audio only while at least one on-screen rotor actually spins', () => {
  const moving = vi.spyOn(audio, 'setFanMoving')
  const s = setup()
  s.boot()
  s.spin()
  expect(moving).toHaveBeenLastCalledWith(expect.anything(), true)
  for (const rotor of s.rotors) rotor.position.x = 10
  s.spin()
  expect(moving).toHaveBeenLastCalledWith(expect.anything(), false)
  s.rotors[1].position.x = 0
  s.spin()
  expect(moving).toHaveBeenLastCalledWith(expect.anything(), true)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(moving).toHaveBeenLastCalledWith(expect.anything(), false)
})

it('keeps the fan demonstration independent of a missing GPU signal', () => {
  const s = setup(demoState(content, content.postRules.find(rule => rule.id === 'post.gpuNoPower')!.demo))
  expect(s.spin()).toEqual(Array(4).fill(true))
  expect(s.lit().slice(0, 4)).toEqual(Array(4).fill('000000'))
})
