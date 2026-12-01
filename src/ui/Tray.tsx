import { useLayoutEffect, useRef, type Ref } from 'react'
import { modelUrl } from '../scene/model-url'
import { useModel } from '../scene/model-cache'
import { stepGuidance } from '../scene/step-guidance'
import { useStore, type StoreApi } from 'zustand'
import { currentGuideStep, type AppState } from '../app/store'
import { assemblyLockReason } from '../engine/apply'
import type { PartDef } from '../engine/types'

export function Tray({ store }: { store: StoreApi<AppState> }) {
  const drag = useStore(store, state => state.drag)
  const parts = useStore(store, state => state.content.parts)
  const trayPart = useStore(store, state => stepGuidance(state.content, state.build, currentGuideStep(state)).trayPart)
  const suggested = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { suggested.current?.scrollIntoView?.({ block: 'nearest' }) }, [trayPart])
  const placements = useStore(store, state => state.build.placements)
  const locked = useStore(store, state => assemblyLockReason(state.content, state.build))
  const rotation = useStore(drag, state => state.rotation)
  const autoAlign = useStore(drag, state => state.active?.part.autoAlign)
  const groups: { part: PartDef; count: number }[] = []
  for (const part of parts) {
    if (part.fixed || part.anchored || part.tether || placements[part.id]) continue
    const group = groups.find(g => g.part.kind === part.kind && g.part.name === part.name)
    if (group) {
      group.count++
      if (part.id === trayPart) group.part = part
    } else groups.push({ part, count: 1 })
  }
  return <section className="tray" aria-label="零件托盘">
    <div><strong>零件托盘</strong>{!locked && <small>按住拖到安装位</small>}</div>
    {groups.map(({ part, count }) => <TrayPart key={part.id} part={part} count={count} store={store}
      current={part.id === trayPart} ref={part.id === trayPart ? suggested : undefined} />)}
    {!groups.length && <span>托盘已空</span>}
    <button disabled={autoAlign} className="rotate" onClick={() => drag.getState().rotate()}>旋转 {rotation}°（R）</button>
  </section>
}

function TrayPart({ part, count, store, current, ref }: {
  part: PartDef; count: number; store: StoreApi<AppState>; current: boolean; ref?: Ref<HTMLButtonElement>
}) {
  const model = useModel(modelUrl(part.model))
  const drag = store.getState().drag
  return <button className="tray-part" data-part={part.id} ref={ref} disabled={!model}
    aria-current={model && current ? 'step' : undefined}
    onPointerDown={event => {
      if (!model || store.getState().build.placements[part.id]) return
      if (drag.getState().begin(part, event.nativeEvent)) event.currentTarget.setPointerCapture(event.pointerId)
    }} onLostPointerCapture={event => {
      if (drag.getState().active?.pointerId === event.pointerId) drag.getState().end()
    }}>{part.name}{count > 1 && ' ×' + count}</button>
}
