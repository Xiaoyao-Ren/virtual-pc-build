import { useCallback, useLayoutEffect, useState } from 'react'
import { useStore, type StoreApi } from 'zustand'
import { currentGuideStep, type AppState } from './app/store'
import { perfEnabled } from './app/url'
import { releaseActions } from './engine/holds'
import { serializeState } from './engine/serialize'
import { About } from './ui/About'
import { Notice } from './ui/Notice'
import { GuidePanel } from './ui/GuidePanel'
import { SoundToggle } from './ui/SoundToggle'
import { Tray } from './ui/Tray'
import { PostTimelineProvider } from './scene/post-timeline'
import { stepGuidance } from './scene/step-guidance'
import { Workbench } from './scene/Workbench'

export default function App({ store }: { store: StoreApi<AppState> }) {
  const [perf] = useState(() => perfEnabled(window.location.search))
  const content = useStore(store, state => state.content)
  const build = useStore(store, state => state.build)
  const guideOn = useStore(store, state => state.guideOn)
  const repairRule = useStore(store, state => state.repairRule)
  const repairRevision = useStore(store, state => state.repairRevision)
  const sceneRevision = useStore(store, state => state.sceneRevision)
  const { dispatch, drag, beforeAcIn } = store.getState()
  const step = currentGuideStep({ content, build, guideOn, repairRule })
  const getBuild = useCallback(() => store.getState().build, [store])
  const getGuidance = useCallback(() => {
    const state = store.getState()
    return stepGuidance(state.content, state.build, currentGuideStep(state), state.drag.getState().active?.part)
  }, [store])
  useLayoutEffect(() => store.subscribe((current, previous) => {
    if (current.build === previous.build && current.repairRule === previous.repairRule && current.guideOn === previous.guideOn) return
    const url = new URL(location.href)
    if (!current.repairRule && !url.searchParams.has('repair')) return
    if (releaseActions(content, current.build).length) return
    url.searchParams.delete('step')
    url.searchParams.set('state', serializeState(current.build))
    if (current.repairRule) url.searchParams.set('repair', current.repairRule.id)
    else url.searchParams.delete('repair')
    if (current.guideOn) url.searchParams.delete('guide')
    else url.searchParams.set('guide', '0')
    history.replaceState(null, '', url)
  }), [content, store])
  return <main className="workbench">
    <header className="top-bar"><SoundToggle /><About /></header>
    <div className="bench-area"><PostTimelineProvider store={store}>
      <div className="scene"><Workbench content={content} build={build} getBuild={getBuild} getGuidance={getGuidance} onAction={dispatch} drag={drag} beforeAcIn={beforeAcIn}
        step={step} guideOn={guideOn} repairRevision={repairRevision} revision={sceneRevision} perf={perf} /></div>
      <GuidePanel store={store} />
    </PostTimelineProvider></div>
    <Notice store={store} />
    <Tray store={store} />
  </main>
}
