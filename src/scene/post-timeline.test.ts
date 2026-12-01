// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createAppStore } from '../app/store'
import { am5Content as content } from '../content/am5'
import { doAction } from '../content/am5/cooler'
import { completeState, demoState } from '../engine/presets'
import { usePostTimeline } from './post-timeline'

afterEach(() => { cleanup(); vi.useRealTimers() })

it('uses the original press time across HDMI changes, remounts and F1, then starts a fresh untrained-length check', () => {
  vi.useFakeTimers()
  const state = completeState(content)
  state.placements.coolerFanPlug.slot = 'mb.fan.CPU_OPT'
  const store = createAppStore(content, { state }, false)
  const mount = () => renderHook(() => usePostTimeline(store))
  let hook = mount()
  const command = (action: string) => act(() => { expect(store.getState().dispatch(doAction(action)).ok).toBe(true) })
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  expect(hook.result.current).toMatchObject({ checking: false, screen: 'none', training: false })
  for (const action of ['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button']) command(action)
  expect(hook.result.current).toMatchObject({ lit: 'CPU', checking: true, screen: 'none', training: false })
  advance(300)
  expect(hook.result.current).toMatchObject({ lit: 'DRAM', training: true, screen: 'none' })
  command('display.toBoard')
  advance(1000)
  hook.unmount()
  hook = mount()
  expect(hook.result.current.lit).toBe('DRAM')
  command('display.toGpu')
  advance(400)
  expect(hook.result.current.lit).toBe('VGA')
  advance(300)
  expect(hook.result.current.lit).toBe('BOOT')
  advance(300)
  expect(hook.result.current).toMatchObject({ checking: false, training: false, lit: undefined, screen: 'fan-error' })
  act(() => store.getState().confirmF1())
  expect(hook.result.current).toMatchObject({ screen: 'bios', f1Confirmed: true })
  command('display.toBoard')
  expect(hook.result.current.screen).toBe('no-signal')
  command('display.toGpu')
  expect(hook.result.current.screen).toBe('bios')
  command('power.button')
  expect(hook.result.current.f1Confirmed).toBe(true)
  expect(store.getState().notice).toContain('短按动作取决于系统设置')
  command('power.switchOff')
  command('power.switchOn')
  command('power.button')
  expect(hook.result.current).toMatchObject({ lit: 'CPU', training: false, f1Confirmed: false })
  advance(1200)
  expect(hook.result.current.screen).toBe('fan-error')
})

it.each([['post.noEps', undefined], ['post.noCpu', undefined], ['post.noRam', 'DRAM']])(
  'restores only the recorded stable light for %s', (id, lit) => {
    vi.useFakeTimers()
    const state = demoState(content, content.postRules.find(rule => rule.id === id)!.demo)
    const store = createAppStore(content, { state }, false)
    const { result } = renderHook(() => usePostTimeline(store))
    expect(result.current).toMatchObject({ lit, checking: false, training: false, screen: 'no-signal' })
    expect(vi.getTimerCount()).toBe(0)
  })

it('returns the same snapshot while the boot, phase, screen and hardware state are unchanged', () => {
  vi.useFakeTimers()
  const store = createAppStore(content, { state: completeState(content) }, false)
  const { result, rerender } = renderHook(() => usePostTimeline(store))
  act(() => {
    for (const action of ['power.acIn', 'power.switchOn', 'power.button']) store.getState().dispatch(doAction(action))
  })
  const cpu = result.current
  expect(cpu.lit).toBe('CPU')
  rerender()
  expect(result.current).toBe(cpu)
  act(() => vi.advanceTimersByTime(300))
  const dram = result.current
  expect(dram.lit).toBe('DRAM')
  expect(dram).not.toBe(cpu)
  rerender()
  expect(result.current).toBe(dram)
})

it('restarts interrupted training, remembers completed training and forgets it after DIMM changes or reset', () => {
  vi.useFakeTimers()
  const state = demoState(content, { base: 's.glassOn', actions: [{ type: 'remove', part: 'pcieGpu' }, doAction('display.toGpu')] })
  const store = createAppStore(content, { state }, false)
  const { result } = renderHook(() => usePostTimeline(store))
  const cmd = (id: string) => act(() => { expect(store.getState().dispatch(doAction(id)).ok, id).toBe(true) })
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  cmd('power.acIn')
  for (const [i, training] of [true, true, false].entries()) {
    cmd('power.switchOn')
    cmd('power.button')
    advance(300)
    expect(result.current.training).toBe(training)
    if (i === 1) advance(1400)
    cmd('power.switchOff')
  }
  cmd('power.acOut')
  cmd('latch.B2.open.eject')
  act(() => { expect(store.getState().dispatch({ type: 'remove', part: 'ram2' }).ok).toBe(true) })
  act(() => { store.getState().dispatch({ type: 'place', part: 'ram2', slot: 'mb.dimm.B2', rotation: 0 }) })
  cmd('dimm.B2.press')
  cmd('power.acIn')
  cmd('power.switchOn')
  cmd('power.button')
  advance(300)
  expect(result.current.training).toBe(true)
  act(() => store.getState().reset())
  expect(store.getState().hasTrained).toBe(false)
})
