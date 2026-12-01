import { useLayoutEffect, useRef } from 'react'
import { useStore, type StoreApi } from 'zustand'
import { currentGuideStep, type AppState } from '../app/store'
import { isStepDone, isStepSkipped } from '../engine/guide'

export function StepList({ store }: { store: StoreApi<AppState> }) {
  const state = useStore(store)
  const { content, build, jumpTo } = state
  const current = !state.repairRule && currentGuideStep({ ...state, guideOn: true })?.id
  const list = useRef<HTMLOListElement>(null)
  const active = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!list.current || !active.current) return
    const viewport = list.current.getBoundingClientRect(), item = active.current.getBoundingClientRect()
    if (item.top < viewport.top) list.current.scrollTop += item.top - viewport.top
    else if (item.bottom > viewport.bottom) list.current.scrollTop += item.bottom - viewport.bottom
  }, [current])
  return <nav aria-label="步骤列表">
    <strong>步骤列表</strong>
    <ol className="step-list" ref={list}>{content.steps.map(step => <li key={step.id}>
      <button ref={step.id === current ? active : undefined} aria-current={step.id === current ? 'step' : undefined} onClick={() => {
        jumpTo(step.id)
        const params = new URLSearchParams(location.search)
        params.delete('state')
        params.delete('repair')
        params.set('step', step.id)
        history.replaceState(null, '', `?${params}${location.hash}`)
      }}>{step.title}{isStepDone(step, build) && <small>{isStepSkipped(step, build) ? ' · 已跳过' : ' · 已完成'}</small>}</button>
    </li>)}</ol>
  </nav>
}
