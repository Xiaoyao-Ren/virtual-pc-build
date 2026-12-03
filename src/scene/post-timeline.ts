import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { useStore, type StoreApi } from 'zustand'
import type { AppState } from '../app/store'
import { evalCond } from '../engine/cond'
import { phaseMs, trainingExtraMs } from '../engine/boot-clock'
import { evaluatePost } from '../engine/post'
import type { DebugLed, PostScreen } from '../engine/types'

export const postLeds: DebugLed[] = ['CPU', 'DRAM', 'VGA', 'BOOT']

export function usePostTimeline(store: StoreApi<AppState>) {
  const build = useStore(store, state => state.build)
  const content = useStore(store, state => state.content)
  const attempt = useStore(store, state => state.bootAttempt)
  const f1Confirmed = useStore(store, state => state.f1Confirmed)
  const post = useMemo(() => evaluatePost(content, build), [content, build])
  const trainingBoot = !!attempt?.training

  // Teaching times are measured from the press. A restored link has no local press.
  const ends = useMemo(() => {
    if (!attempt || !build.flags['power.on'] || (post.outcome === 'no-post' && !post.led)) return []
    const visited = post.outcome === 'no-display' ? postLeds.slice(0, 2) : post.led ? postLeds.slice(0, postLeds.indexOf(post.led) + 1) : postLeds
    return visited.map((_, i) => attempt.startedAt + phaseMs * (i + 1) + (trainingBoot && i >= 1 ? trainingExtraMs : 0))
  }, [attempt, trainingBoot, build.flags, post.outcome, post.led])
  const subscribe = useCallback((notify: () => void) => {
    const now = Date.now()
    const timers = ends.filter(end => end > now).map(end => window.setTimeout(notify, end - now))
    return () => timers.forEach(window.clearTimeout)
  }, [ends])
  const phase = useCallback(() => {
    const now = Date.now()
    return ends.findIndex(end => now < end)
  }, [ends])
  const index = useSyncExternalStore(subscribe, phase, phase)
  const checking = index >= 0
  const lit = checking ? postLeds[index] : post.led
  const training = trainingBoot && checking && lit === 'DRAM'
  useEffect(() => {
    if (trainingBoot && (!checking || index > 1)) store.getState().finishTraining()
  }, [trainingBoot, checking, index, store])
  const screen: PostScreen = checking ? 'none' : f1Confirmed && post.screen === 'fan-error' ? 'bios' : post.screen
  const hint = content.postDisplay?.noSignalHint
  const displayHint = hint && evalCond(hint.when, build) ? hint : undefined
  return useMemo(() => ({ store, content, build, post, checking, lit, screen, f1Confirmed, training, displayHint }),
    [store, content, build, post, checking, lit, screen, f1Confirmed, training, displayHint])
}

export type PostTimeline = ReturnType<typeof usePostTimeline>

export const PostTimelineContext = createContext<PostTimeline | null>(null)

type TimelineScope = { store: StoreApi<AppState>; children: ReactNode }

function TimelineOwner({ store, children }: TimelineScope) {
  const timeline = usePostTimeline(store)
  return createElement(PostTimelineContext.Provider, { value: timeline }, children)
}

// A standalone panel also owns a clock. In the workbench it uses the enclosing clock.
export function PostTimelineProvider(props: TimelineScope) {
  const shared = useContext(PostTimelineContext)
  return shared?.store === props.store ? props.children : createElement(TimelineOwner, props)
}

// Fan models may be instanced. A qualified key only drives the named physical fan.
export function fanPivot(key: string, part?: string) {
  const separator = key.indexOf(':')
  if (separator < 0) return key
  return key.slice(0, separator) === part ? key.slice(separator + 1) : undefined
}
