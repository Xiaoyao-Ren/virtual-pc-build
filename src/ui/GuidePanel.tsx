import { useContext } from 'react'
import { PostTimelineContext, PostTimelineProvider, type PostTimeline } from '../scene/post-timeline'
import { useStore, type StoreApi } from 'zustand'
import { currentGuideStep, type AppState } from '../app/store'
import { assemblyLockReason } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { matchesStepTurn, nextStep } from '../engine/guide'
import { activeMistakes } from '../engine/mistakes'
import type { StepDef } from '../engine/types'
import { PostPanel } from './PostPanel'
import { StepList } from './StepList'

export function GuidePanel({ store }: { store: StoreApi<AppState> }) {
  return <PostTimelineProvider store={store}><GuideContents store={store} /></PostTimelineProvider>
}

function bootMessage(state: AppState, timeline: PostTimeline, step: StepDef | null) {
  const { build, content, guideOn, repairRule } = state
  const powered = build.flags['power.on']
  if (!guideOn || !content.power || repairRule || (!powered && !build.flags['power.attempt'])) return
  if (timeline.post.outcome === 'paused') return { title: '请先完成通电前检查', body: '在开机面板查看原因，选择「排错」。' }
  // An AC lock hides the assembly instruction, but it still counts as unfinished work.
  const pending = step ?? nextStep(content, build)
  if (!powered && pending?.id !== 's.pressPower') return

  const body = '请查看开机面板的自检结果。'
  if (timeline.checking) return { title: '正在开机自检', body }
  if (timeline.screen === 'bios') {
    if (pending) {
      const instruction = assemblyLockReason(content, build, pending.solution[0]) ? '先拔下电源线，再完成' : '接下来完成'
      return { title: '已进入 BIOS', body: instruction + '「' + pending.title + '」。' }
    }
    if (timeline.post.warnings.length) return { title: '已进入 BIOS', body: '还有提示，见下面的诊断。' }
    return { title: '装机完成，已通电', body }
  }
  if (timeline.post.outcome === 'ok' && (timeline.screen === 'none' || timeline.screen === 'no-signal')) {
    return { title: '已通电，显示器没有画面', body: '请查看下面的显示连接提示。' }
  }
  if (timeline.post.outcome === 'no-display') return { title: '请检查独显和显示连接', body }
  return { title: '没有正常启动，按下面的诊断排错', body }
}

function GuideContents({ store }: { store: StoreApi<AppState> }) {
  const timeline = useContext(PostTimelineContext)!
  const state = useStore(store)
  const { content, build, guideOn, setGuide } = state
  const locked = assemblyLockReason(content, build)
  const step = currentGuideStep(state)
  const result = bootMessage(state, timeline, step)
  const number = !state.repairRule && step ? content.steps.findIndex(row => row.id === step.id) + 1 : 0
  const repairAction = state.repairRule && step?.solution[0]
  const stages = step?.solution.flatMap(action => {
    if (action.type !== 'do') return []
    const stage = content.gestures.find(stage => stage.action === action.action && matchesStepTurn(stage, step.turn) && stage.label)
    return stage ? [stage] : []
  }).filter((stage, index, stages) => !step.turn || !stage.turn ||
    stage.turn !== stages[index - 1]?.turn || stage.label !== stages[index - 1]?.label)
  return <aside className="guide-panel" aria-label="装机引导">
    <label><input type="checkbox" checked={guideOn} onChange={event => setGuide(event.target.checked)} /> 引导</label>
    {result && <>
      <h2>{result.title}</h2>
      <p>{result.body}</p>
    </>}
    {guideOn && (step || (!result && !locked)) && <>
      {number > 0 && <small className="step-number">第 {number} 步 / 共 {content.steps.length} 步</small>}
      <h2>{step?.title ?? '这一段装完了'}</h2>
      {!locked && <div aria-live="polite">{activeMistakes(content, build).map(mistake =>
        <p className="mistake-hint" key={mistake.id}>{mistake.hint}{mistake.certainty === 'hint' && '（具体以你的说明书为准）'}</p>
      )}</div>}
      {step && <p>{step.body}</p>}
      {step?.optional && evalCond(step.optional.when, build) &&
        <button className="skip-optional" onClick={state.skipOptional}>{step.optional.label}</button>}
      {!!stages?.length && <ol className="gesture-stages" aria-label="分段操作">
        {stages.map((stage, index) => <li key={index}>{stage.label}</li>)}
      </ol>}
      {step?.variantNote && <p className="variant-note">{step.variantNote}</p>}
    </>}
    {locked && <div role="group" aria-label="通电保护">
      <p>{locked}</p>
      <button onClick={() => state.dispatch({ type: 'do', action: 'power.acOut' })}>拔下电源线</button>
    </div>}
    {content.power && <PostPanel store={store} repairAction={repairAction?.type === 'do' ? repairAction.action : undefined} />}
    <StepList store={store} />
  </aside>
}
