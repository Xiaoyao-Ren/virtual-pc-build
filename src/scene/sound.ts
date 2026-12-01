import type { SoundId } from '../engine/types'

const storageKey = 'vpc.sound'
let enabled = true
try { enabled = localStorage.getItem(storageKey) !== 'off' } catch { /* Storage may be unavailable. */ }

interface Impact {
  filter: BiquadFilterType
  hz: number
  endHz: number
  attack: number
  duration: number
  peak: number
}

const impacts: Record<SoundId, Impact> = {
  click:   { filter: 'bandpass', hz: 2400, endHz: 1350, attack: .002, duration: .036, peak: .065 },
  snap:    { filter: 'highpass', hz: 2600, endHz: 1100, attack: .002, duration: .050, peak: .055 },
  plug:    { filter: 'lowpass',  hz: 2000, endHz: 580,  attack: .007, duration: .077, peak: .085 },
  unplug:  { filter: 'bandpass', hz: 800,  endHz: 1800, attack: .012, duration: .070, peak: .065 },
  place:   { filter: 'lowpass',  hz: 1500, endHz: 420,  attack: .004, duration: .080, peak: .085 },
  thud:    { filter: 'lowpass',  hz: 700,  endHz: 170,  attack: .006, duration: .110, peak: .100 },
  slide:   { filter: 'bandpass', hz: 1100, endHz: 680,  attack: .020, duration: .135, peak: .045 },
  ratchet: { filter: 'bandpass', hz: 3000, endHz: 1700, attack: .002, duration: .027, peak: .055 },
  tight:   { filter: 'bandpass', hz: 1750, endHz: 650,  attack: .003, duration: .055, peak: .080 },
  peel:    { filter: 'highpass', hz: 1700, endHz: 3700, attack: .028, duration: .180, peak: .038 },
  spread:  { filter: 'lowpass',  hz: 1800, endHz: 950,  attack: .035, duration: .160, peak: .045 },
  rocker:  { filter: 'lowpass',  hz: 2600, endHz: 530,  attack: .003, duration: .067, peak: .090 },
  button:  { filter: 'bandpass', hz: 1400, endHz: 850,  attack: .003, duration: .043, peak: .068 },
  deny:    { filter: 'lowpass',  hz: 980,  endHz: 430,  attack: .010, duration: .065, peak: .036 },
}

let context: AudioContext | undefined
let noise: AudioBuffer | undefined
let limiter: WaveShaperNode | undefined
let firstTouch: PointerEvent | undefined
let pending: { id: SoundId; level: number; requestedAt: number; touch?: PointerEvent } | undefined
let resuming: Promise<void> | undefined
const movingFans = new Set<object>()
interface Voice { source: AudioBufferSourceNode; gain: GainNode; disconnect(): void }
const voices = new Set<Voice>()
const fanPeak = .018, fadeIn = .6, fadeOut = .4
interface FanRamp {
  voice: Voice
  from: number
  to: number
  start: number
  end: number
  retire?: ReturnType<typeof setTimeout>
}
let fan: FanRamp | undefined

// Bound the mixed PCM samples. The central, linear part preserves quiet envelopes.
function output(ctx: AudioContext) {
  if (!limiter) {
    limiter = ctx.createWaveShaper()
    limiter.curve = Float32Array.from({ length: 1001 }, (_, i) => Math.max(-.12, Math.min(.12, (i - 500) / 500)))
    limiter.connect(ctx.destination)
  }
  return limiter
}

function createVoice(ctx: AudioContext, filterType: BiquadFilterType, hz: number) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
  source.buffer = noise
  filter.type = filterType
  filter.Q.value = .5
  filter.frequency.setValueAtTime(hz, ctx.currentTime)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(output(ctx))
  const result = { source, filter, gain, disconnect() {
    source.onended = null
    source.disconnect()
    filter.disconnect()
    gain.disconnect()
    voices.delete(result)
  } }
  source.onended = result.disconnect
  voices.add(result)
  return result
}

function stopNow(voice: Voice) {
  voice.source.stop()
  voice.disconnect()
}

function silence() {
  firstTouch = undefined
  pending = undefined
  clearTimeout(fan?.retire)
  for (const voice of voices) stopNow(voice)
  fan = undefined
}

function syncFan() {
  const ctx = context
  if (!ctx || !enabled || document.hidden) return
  const now = ctx.currentTime
  const target = movingFans.size ? fanPeak : 0
  if ((fan?.to ?? 0) === target) return
  if (!fan) {
    if (ctx.state !== 'running') return
    const voice = createVoice(ctx, 'lowpass', 900)
    voice.gain.gain.value = 0
    voice.source.loop = true
    voice.source.start(now)
    fan = { voice, from: 0, to: 0, start: now, end: now }
  }

  clearTimeout(fan.retire)
  const elapsed = fan.end === fan.start ? 1 : Math.min(1, (now - fan.start) / (fan.end - fan.start))
  const level = fan.from + (fan.to - fan.from) * elapsed
  const duration = target ? fadeIn : fadeOut
  const gain = fan.voice.gain.gain
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(level, now)
  gain.linearRampToValueAtTime(target, now + duration)
  const ramp: FanRamp = { voice: fan.voice, from: level, to: target, start: now, end: now + duration }
  fan = ramp
  if (!target) {
    // Leave the same source running through the fade, so a restart can reverse it in phase.
    const retire = () => {
      if (fan !== ramp) return
      if (ctx.state === 'running' && ctx.currentTime < ramp.end) {
        ramp.retire = setTimeout(retire, (ramp.end - ctx.currentTime) * 1000)
        return
      }
      stopNow(ramp.voice)
      fan = undefined
    }
    ramp.retire = setTimeout(retire, duration * 1000)
  }
}

// Each mounted PostEffects instance reports whether its own rotors moved this frame.
export function setFanMoving(owner: object, moving: boolean) {
  if (moving === movingFans.has(owner)) return
  if (moving) movingFans.add(owner)
  else movingFans.delete(owner)
  syncFan()
}

export const isSoundEnabled = () => enabled
export function setSoundEnabled(on: boolean) {
  enabled = on
  if (!on) silence()
  else unlockSound()
  try { localStorage.setItem(storageKey, on ? 'on' : 'off') } catch { /* Keep the in-memory preference. */ }
}

function onVisibilityChange() {
  if (document.hidden) silence()
  else syncFan()
}

function playImpact(ctx: AudioContext, id: SoundId, level: number) {
  const { filter, hz, endHz, attack, duration, peak } = impacts[id]
  const impact = createVoice(ctx, filter, hz)
  const now = ctx.currentTime, end = now + duration
  impact.filter.frequency.exponentialRampToValueAtTime(endHz, end)
  impact.gain.gain.setValueAtTime(0, now)
  impact.gain.gain.linearRampToValueAtTime(peak * Math.min(1, level), now + attack)
  impact.gain.gain.exponentialRampToValueAtTime(.0001, end)
  impact.source.start(now)
  impact.source.stop(end)
}

function flush() {
  if (!enabled || document.hidden || context?.state !== 'running') return
  syncFan()
  const request = pending
  pending = undefined
  if (request && ((firstTouch && request.touch === firstTouch) || performance.now() - request.requestedAt <= 150)) {
    playImpact(context, request.id, request.level)
  }
  firstTouch = undefined
}

function activate(retry: boolean) {
  if (!enabled || typeof AudioContext === 'undefined' || document.hidden) return
  // A touch drag can start before the first activation-triggering pointerup.
  // Keep the recent impact queued for that event, including on a cold mobile page.
  if (navigator.userActivation?.hasBeenActive === false && context?.state !== 'running') return
  try {
    if (!context) {
      context = new AudioContext()
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    if (context.state === 'running') flush()
    else if ((context.state === 'suspended' || context.state === 'interrupted') && (retry || !resuming)) {
      const attempt = context.resume()
      resuming = attempt
      void attempt.then(flush).catch(() => {}).finally(() => { if (resuming === attempt) resuming = undefined })
    }
  } catch { /* Input still works when Web Audio is unavailable. */ }
}

// Touch browsers can grant audio activation on lift while pointerdown's request is still pending.
export function unlockSound(event?: KeyboardEvent | PointerEvent) {
  if (event?.type === 'pointerdown' || event?.type === 'keydown') {
    firstTouch = 'pointerType' in event && event.pointerType === 'touch' &&
      navigator.userActivation?.hasBeenActive === false ? event : undefined
  }
  if (event?.type === 'pointercancel' && 'pointerId' in event) {
    if (event.pointerId === firstTouch?.pointerId) firstTouch = undefined
    return
  }
  activate(true)
}

export function playSound(id: SoundId, level = 1, timing: 'latest' | 'live' = 'latest') {
  if (!enabled || typeof AudioContext === 'undefined' || document.hidden) return
  if (timing === 'live') {
    if (context?.state === 'running') playImpact(context, id, level)
    return
  }
  pending = { id, level, requestedAt: performance.now(), touch: firstTouch }
  activate(false)
}
