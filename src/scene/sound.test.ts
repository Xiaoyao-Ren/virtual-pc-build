// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { createInitialState } from '../engine/apply'
import { deserializeState, serializeState } from '../engine/serialize'
import { stateForStep } from '../engine/presets'
import type { SoundId } from '../engine/types'

const param = () => ({
  value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn<(value: number, time: number) => void>(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
})
const node = () => ({ connect: vi.fn(), disconnect: vi.fn() })
class AudioFixture {
  state = 'running'
  currentTime = 1
  sampleRate = 48000
  destination = node()
  createBuffer = vi.fn((_channels: number, frames: number) => ({ getChannelData: () => new Float32Array(frames) }))
  createBufferSource = vi.fn(() => ({ ...node(), loop: false, start: vi.fn(), stop: vi.fn() }))
  createWaveShaper = vi.fn(() => ({ ...node(), curve: null as Float32Array | null }))
  createBiquadFilter = vi.fn(() => ({ ...node(), frequency: param(), Q: param() }))
  createGain = vi.fn(() => ({ ...node(), gain: param() }))
  resume = vi.fn(async () => { this.state = 'running' })
}

async function setup() {
  const ctx = new AudioFixture()
  const constructor = vi.fn(class { constructor() { return ctx } })
  vi.stubGlobal('AudioContext', constructor)
  const sound = await import('./sound')
  const { createAppStore } = await import('../app/store')
  const store = createAppStore(content, { state: createInitialState(content) }, true)
  return { sound, ctx, constructor, store, dispatch: store.getState().dispatch }
}

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); vi.resetModules() })

it('creates one voice per user dispatch, one quiet denial, and none for restore, jump, reset or automatic hold release', async () => {
  const { sound, ctx, store, dispatch } = await setup()
  sound.unlockSound()
  const { createAppStore } = await import('../app/store')
  const link = serializeState(stateForStep(content, 's.gpuSeat'))
  createAppStore(content, { state: deserializeState(content, link)! }, false)
  store.getState().jumpTo('s.m2Loosen')
  store.getState().reset()
  expect(ctx.createBufferSource).not.toHaveBeenCalled()
  expect(dispatch({ type: 'do', action: 'lever.press' }).ok).toBe(true)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
  expect(dispatch({ type: 'do', action: 'power.acIn' }).ok).toBe(true)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(2)
  expect(dispatch({ type: 'remove', part: 'cpu' }).ok).toBe(false)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(3)
  expect(ctx.createGain.mock.results[2].value.gain.linearRampToValueAtTime.mock.calls[0][0]).toBeLessThanOrEqual(.04)
  expect(store.getState().notice).toContain('先拔下电源线')
})

it('keeps all fourteen transient envelopes under their peak gain limit and lighter removals below placements', async () => {
  const { sound, ctx } = await setup()
  for (const id of ['click', 'snap', 'plug', 'unplug', 'place', 'thud', 'slide', 'ratchet', 'tight', 'peel', 'spread', 'rocker', 'button', 'deny'] satisfies SoundId[]) {
    sound.playSound(id)
    const gain = ctx.createGain.mock.results.at(-1)!.value.gain
    const peak = Math.max(...gain.linearRampToValueAtTime.mock.calls.map(([v]: [number, number]) => v))
    expect(peak, id).toBeGreaterThan(0)
    expect(peak, id).toBeLessThanOrEqual(id === 'deny' ? .04 : .12)
  }
  const { createAppStore } = await import('../app/store')
  const { dispatch } = createAppStore(content, { state: stateForStep(content, 's.placeCpu') }, false).getState()
  expect(dispatch({ type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 }).ok).toBe(true)
  const place = ctx.createGain.mock.results.at(-1)!.value.gain
  expect(dispatch({ type: 'remove', part: 'cpu' }).ok).toBe(true)
  const remove = ctx.createGain.mock.results.at(-1)!.value.gain
  expect(remove.linearRampToValueAtTime.mock.calls[0][0]).toBeLessThan(place.linearRampToValueAtTime.mock.calls[0][0])
})

it('shares one fan loop, fades on power changes and cuts all connected voices immediately when muted', async () => {
  const { sound, ctx, constructor } = await setup()
  const front = {}, rear = {}
  sound.setSoundEnabled(false)
  sound.unlockSound()
  sound.setFanMoving(front, true)
  sound.playSound('button')
  expect(constructor).not.toHaveBeenCalled()
  sound.setSoundEnabled(true)
  sound.unlockSound()
  sound.setFanMoving(rear, true)
  const loop = ctx.createBufferSource.mock.results[0].value
  expect(loop.loop).toBe(true)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
  const gain = ctx.createGain.mock.results[0].value.gain
  expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(expect.any(Number), 1.6)
  expect(gain.linearRampToValueAtTime.mock.calls[0][0]).toBeLessThanOrEqual(.02)
  sound.setFanMoving(front, false)
  expect(loop.stop).not.toHaveBeenCalled()
  ctx.currentTime = 2
  sound.setFanMoving(rear, false)
  expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 2.4)
  expect(loop.stop).not.toHaveBeenCalled() // A restart may reverse this scheduled gain ramp.
  sound.playSound('slide')
  sound.setSoundEnabled(false)
  for (const source of ctx.createBufferSource.mock.results) expect(source.value.disconnect).toHaveBeenCalled()
  const count = ctx.createBufferSource.mock.calls.length
  sound.unlockSound()
  sound.setFanMoving(front, true)
  sound.playSound('click')
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(count)
})

it.each(['interrupted', 'suspended'])('resumes %s audio on user input, and retries on the next gesture', async state => {
  const { sound, ctx } = await setup()
  ctx.state = state
  sound.playSound('snap')
  await vi.waitFor(() => expect(ctx.createBufferSource).toHaveBeenCalledOnce())
  expect(ctx.resume).toHaveBeenCalledOnce()
  ctx.state = state
  sound.unlockSound()
  expect(ctx.resume).toHaveBeenCalledTimes(2)
})

it('disconnects a running fan immediately on hide and stays quiet across a hidden toggle', async () => {
  const { sound, ctx } = await setup()
  sound.unlockSound()
  sound.setFanMoving({}, true)
  const loop = ctx.createBufferSource.mock.results[0].value
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  try {
    document.dispatchEvent(new Event('visibilitychange'))
    expect(loop.disconnect).toHaveBeenCalledTimes(1)
    sound.setSoundEnabled(false)
    sound.setSoundEnabled(true)
    sound.playSound('deny')
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(2)
    expect(ctx.createBufferSource.mock.results[1].value.loop).toBe(true)
  } finally { hidden.mockRestore(); sound.setSoundEnabled(false) }
})

it('discards a pending pre-mute impact even if a later gesture resumes the context', async () => {
  const { sound, ctx } = await setup()
  ctx.state = 'suspended'
  let resumed!: () => void
  ctx.resume.mockImplementationOnce(() => new Promise<void>(resolve => { resumed = resolve }))
  sound.playSound('snap')
  sound.setSoundEnabled(false)
  sound.setSoundEnabled(true)
  resumed()
  await Promise.resolve()
  expect(ctx.createBufferSource).not.toHaveBeenCalled()
  sound.playSound('click')
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
})

it('retries a pending touch activation at pointerup and plays the user action once', async () => {
  const { ctx, store, dispatch } = await setup()
  const { createGestureInput } = await import('./gesture-input')
  const { PerspectiveCamera } = await import('three')
  const input = createGestureInput({ content, drag: store.getState().drag, onAction: dispatch }, {
    camera: new PerspectiveCamera(), canvas: document.createElement('canvas'), enableOrbit: vi.fn(), getHint: () => null, invalidate: vi.fn(),
  })
  const stop = input.listen()
  ctx.state = 'interrupted'
  let firstAttempt!: () => void
  ctx.resume.mockImplementationOnce(() => new Promise<void>(resolve => { firstAttempt = resolve }))
  try {
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', isPrimary: true }))
    expect(ctx.resume).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', isPrimary: true }))
    firstAttempt()
    await Promise.resolve()
    expect(ctx.resume).toHaveBeenCalledTimes(2)
    expect(dispatch({ type: 'do', action: 'lever.press' }).ok).toBe(true)
    expect(ctx.createBufferSource).toHaveBeenCalledOnce()
  } finally { stop() }
})

it.each([
  { state: 'interrupted', age: 150, count: 1 },
  { state: 'suspended', age: 151, count: 0 },
])('keeps only the latest impact through $state and expires it after 150 ms ($age ms)', async ({ state, age, count }) => {
  const { sound, ctx } = await setup()
  let resumed!: () => void
  const gate = new Promise<void>(resolve => { resumed = resolve })
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
  ctx.state = state
  ctx.resume.mockImplementation(() => gate)
  try {
    for (let i = 0; i < 26; i++) sound.playSound('snap')
    clock.mockReturnValue(100)
    sound.playSound('button')
    sound.playSound('ratchet', .32, 'live')
    expect(ctx.createBufferSource).not.toHaveBeenCalled()
    clock.mockReturnValue(100 + age)
    ctx.state = 'running'
    resumed()
    await gate
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(count)
    if (count) {
      expect(ctx.createBiquadFilter.mock.results[0].value.frequency.setValueAtTime).toHaveBeenCalledWith(1400, ctx.currentTime)
      expect(ctx.createGain.mock.results[0].value.gain.linearRampToValueAtTime.mock.calls[0][0]).toBeLessThanOrEqual(.12)
    }
  } finally { clock.mockRestore() }
})

it('drops process ticks while interrupted even when there is no other pending sound', async () => {
  const { sound, ctx } = await setup()
  ctx.state = 'interrupted'
  sound.playSound('ratchet', .32, 'live')
  await Promise.resolve()
  sound.unlockSound()
  await Promise.resolve()
  expect(ctx.createBufferSource).not.toHaveBeenCalled()
})

it('routes concurrent impacts through one sample-bounded limiter', async () => {
  const { sound, ctx } = await setup()
  for (let i = 0; i < 27; i++) sound.playSound('snap')
  expect(ctx.createWaveShaper).toHaveBeenCalledTimes(1)
  const limiter = ctx.createWaveShaper.mock.results[0].value
  expect(limiter.connect).toHaveBeenCalledWith(ctx.destination)
  for (const { value: gain } of ctx.createGain.mock.results) {
    expect(gain.connect.mock.calls).toEqual([[limiter]])
  }
  expect(Math.max(...limiter.curve!)).toBeLessThanOrEqual(.12)
  expect(Math.min(...limiter.curve!)).toBeGreaterThanOrEqual(-.12)
  expect(Math.max(...limiter.curve!)).toBeGreaterThan(.10)
})

it('reverses an in-progress fan fade from its current gain on the same source', async () => {
  vi.useFakeTimers()
  try {
    const { sound, ctx } = await setup()
    sound.unlockSound()
    const owner = {}
    sound.setFanMoving(owner, true)
    const gain = ctx.createGain.mock.results[0].value.gain
    ctx.currentTime = 1.3
    sound.setFanMoving(owner, false)
    ctx.currentTime = 1.5
    sound.setFanMoving(owner, true)
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
    expect(gain.setValueAtTime.mock.lastCall?.[0]).toBeCloseTo(.0045, 8)
    expect(gain.setValueAtTime.mock.lastCall?.[1]).toBe(1.5)
    expect(gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(.018, 2.1)
    ctx.currentTime = 2.1
    vi.advanceTimersByTime(600)
    expect(ctx.createBufferSource.mock.results[0].value.disconnect).not.toHaveBeenCalled()
    sound.setFanMoving(owner, false)
    ctx.currentTime = 2.5
    vi.advanceTimersByTime(410)
    expect(ctx.createBufferSource.mock.results[0].value.disconnect).toHaveBeenCalledOnce()
  } finally { vi.useRealTimers() }
})

it('defers the first touch sound until Chrome grants document activation', async () => {
  const { sound, constructor, ctx } = await setup()
  const activation = { hasBeenActive: false }
  vi.stubGlobal('navigator', { userActivation: activation })
  sound.unlockSound()
  sound.playSound('click')
  expect(constructor).not.toHaveBeenCalled()
  activation.hasBeenActive = true
  sound.unlockSound()
  expect(constructor).toHaveBeenCalledOnce()
  expect(ctx.createBufferSource).toHaveBeenCalledOnce()
})

it.each(['during drag', 'on lift', 'previous press'])('handles a 400 ms first touch action %s across asynchronous activation', async phase => {
  const { ctx, store, dispatch } = await setup()
  const { createGestureInput } = await import('./gesture-input')
  const { PerspectiveCamera } = await import('three')
  const activation = { hasBeenActive: false }
  vi.stubGlobal('navigator', { userActivation: activation })
  const input = createGestureInput({ content, drag: store.getState().drag, onAction: dispatch }, {
    camera: new PerspectiveCamera(), canvas: document.createElement('canvas'), enableOrbit: vi.fn(), getHint: () => null, invalidate: vi.fn(),
  })
  const stop = input.listen()
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
  let resume!: () => void
  const gate = new Promise<void>(resolve => { resume = resolve })
  ctx.state = 'suspended'
  ctx.resume.mockImplementation(() => gate)
  const pointer = (type: string, pointerId: number) => window.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId, isPrimary: true }))
  try {
    pointer('pointerdown', 1)
    if (phase !== 'on lift') expect(dispatch({ type: 'do', action: 'lever.press' }).ok).toBe(true)
    clock.mockReturnValue(400)
    activation.hasBeenActive = true
    pointer(phase === 'previous press' ? 'pointercancel' : 'pointerup', 1)
    if (phase === 'on lift') expect(dispatch({ type: 'do', action: 'lever.press' }).ok).toBe(true)
    if (phase === 'previous press') pointer('pointerdown', 2)
    clock.mockReturnValue(600)
    ctx.state = 'running'
    resume()
    await gate
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(phase === 'previous press' ? 0 : 1)
  } finally { stop(); clock.mockRestore() }
})
