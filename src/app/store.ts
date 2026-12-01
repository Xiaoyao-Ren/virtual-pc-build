import { createStore, type StoreApi } from 'zustand/vanilla'
import { applyAction, assemblyLockReason, cableHeadAction, createInitialState } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { accessibleStep, nextStep } from '../engine/guide'
import { releaseActions } from '../engine/holds'
import { trainingEndMs } from '../engine/boot-clock'
import { evaluatePost } from '../engine/post'
import { stateForStep } from '../engine/presets'
import type { Action, ApplyResult, BuildState, Content, PostRuleDef, StepDef, StepId } from '../engine/types'
import { createDragStore, type DragStore } from '../scene/drag'
import { soundForAction } from '../scene/sound-map'
import { playSound } from '../scene/sound'

export interface AppState {
  content: Content
  build: BuildState
  drag: DragStore
  repairRevision: number
  sceneRevision: number
  guideOn: boolean
  hasTrained: boolean
  bootAttempt: { startedAt: number; training: boolean } | null
  f1Confirmed: boolean
  finishTraining(): void
  confirmF1(): void
  repairRule: PostRuleDef | null
  notice: string | null
  dispatch(a: Action, feedback?: 'silent' | 'success-only'): ApplyResult
  beforeAcIn(cancel: () => void): () => void
  repair(ruleId: string): void
  setGuide(on: boolean): void
  skipOptional(): void
  jumpTo(id: StepId): void
  reset(): void
  clearNotice(): void
}

function needsRepair(rule: PostRuleDef, build: BuildState) {
  return evalCond(rule.rework?.while ?? rule.when, build)
}

export function currentGuideStep({ content, build, guideOn, repairRule }: Pick<AppState, 'content' | 'build' | 'guideOn' | 'repairRule'>): StepDef | null {
  if (!guideOn) return null
  const allowed = (step: StepDef | null) => assemblyLockReason(content, build, step?.solution[0]) ? null : step
  if (!repairRule) return allowed(nextStep(content, build))
  const target = repairRule.repairStep
  const id = typeof target === 'string' ? target : target?.find(row => evalCond(row.when, build))?.step
  const step = content.steps.find(step => step.id === id)
  if (step) return allowed(accessibleStep(content, build, step))
  const next = repairRule.rework?.actions.find(row => evalCond(row.when, build))
  const action = next?.action
  const turn = action?.type === 'do'
    ? content.gestures.find(stage => stage.action === action.action && evalCond(stage.when, build))?.turn
    : undefined
  return allowed(accessibleStep(content, build, { id: repairRule.id, title: repairRule.message, body: next?.body ?? repairRule.rework?.body ?? repairRule.explanation, after: [],
    solution: action ? [action] : [], framing: next?.framing, shot: next?.shot, turn,
    done: { not: repairRule.rework?.while ?? repairRule.when }, sources: repairRule.sources }))
}

// AC connection first releases any assembly hold. Preview the same sequence for the panel.
function releaseHeldParts(content: Content, build: BuildState, run: (state: BuildState, action: Action) => ApplyResult): ApplyResult {
  for (const id of releaseActions(content, build)) {
    const result = run(build, { type: 'do', action: id })
    if (!result.ok) return result
    build = result.state
  }
  return { ok: true, state: build }
}

export function canDispatchPowerCommand(content: Content, build: BuildState, id: string) {
  if (id === 'power.acIn') {
    const ready = releaseHeldParts(content, build, (state, action) => applyAction(content, state, action))
    if (!ready.ok) return false
    build = ready.state
  }
  return applyAction(content, build, { type: 'do', action: id }).ok
}

export function createAppStore(content: Content, start: { state: BuildState; notice?: string; repair?: string }, guideOn: boolean): StoreApi<AppState> {
  const cancellations = new Set<() => void>()
  return createStore<AppState>((set, get) => ({
    content, build: start.state, sceneRevision: 0, repairRevision: 0, guideOn, notice: start.notice ?? null,
    hasTrained: false, bootAttempt: null, f1Confirmed: false,
    repairRule: content.postRules.find(rule => rule.id === start.repair && needsRepair(rule, start.state)) ?? null,
    drag: createDragStore(part => {
      const operation = part && cableHeadAction(content, part.id, null)
      const reason = assemblyLockReason(content, get().build, operation ?? undefined)
      if (reason) {
        set({ notice: reason })
        playSound('deny')
      }
      return !reason
    }),
    beforeAcIn(cancel) {
      cancellations.add(cancel)
      return () => { cancellations.delete(cancel) }
    },
    dispatch(action, feedback) {
      const connecting = content.power && action.type === 'do' && action.action === 'power.acIn'
      const cancelledDrag = connecting ? get().drag.getState().active : null
      if (connecting) {
        get().drag.getState().end()
        for (const cancel of cancellations) cancel()
        const ready = releaseHeldParts(content, get().build, (_, release) => get().dispatch(release, 'silent'))
        if (!ready.ok) {
          if (!feedback) playSound('deny')
          return ready
        }
      }
      const { build, repairRule } = get()
      const result = applyAction(content, build, action)
      if (!result.ok) set({ notice: result.reason })
      else {
        const next = result.state
        const { hasTrained, bootAttempt, f1Confirmed } = get()
        const changedDimm = action.type !== 'do' && content.parts.some(part => part.id === action.part && part.kind === 'dimm')
        const trained = !changedDimm && (hasTrained || !!bootAttempt?.training && Date.now() >= bootAttempt.startedAt + trainingEndMs)
        const press = action.type === 'do' && action.action === 'power.button'
        const shortPress = press && build.flags['power.on']
        let attempt = next.flags['power.attempt'] ? bootAttempt : null
        if (press && !shortPress && next.flags['power.on']) {
          const outcome = evaluatePost(content, next).outcome
          const training = !trained && (outcome === 'ok' || outcome === 'no-display')
          attempt = { startedAt: Date.now(), training }
        }
        const cancelledReason = cancelledDrag && assemblyLockReason(content, next, cableHeadAction(content, cancelledDrag.part.id, null) ?? undefined)
        set({ build: next, notice: shortPress ? '短按动作取决于系统设置；本演练断电请拨 O。' : cancelledReason ?? null, bootAttempt: attempt, hasTrained: trained,
          f1Confirmed: f1Confirmed && next.flags['power.on'] && attempt === bootAttempt,
          repairRule: repairRule && needsRepair(repairRule, next) ? repairRule : null })
        if (cancelledReason && !cancelledDrag?.committedToolStroke && !feedback) playSound('deny')
      }
      if (feedback !== 'silent' && (result.ok || !feedback)) {
        const sound = result.ok ? soundForAction(content, build, action) : 'deny'
        if (sound) playSound(sound, sound === 'place' && action.type === 'remove' ? .55 : 1)
      }
      return result
    },
    finishTraining() {
      const { bootAttempt, hasTrained } = get()
      if (!hasTrained && bootAttempt?.training && Date.now() >= bootAttempt.startedAt + trainingEndMs) set({ hasTrained: true })
    },
    confirmF1() {
      if (evaluatePost(content, get().build).screen === 'fan-error') set({ f1Confirmed: true })
    },
    repair(ruleId) {
      const rule = content.postRules.find(rule => rule.id === ruleId)
      if (!rule || !evalCond(rule.when, get().build)) return
      const { dispatch } = get()
      if (!dispatch({ type: 'do', action: 'power.switchOff' }, 'silent').ok || !dispatch({ type: 'do', action: 'power.acOut' }, 'silent').ok) return
      set(state => ({ repairRule: rule, guideOn: true, repairRevision: state.repairRevision + 1 }))
    },
    setGuide: on => set({ guideOn: on }),
    skipOptional() {
      const state = get()
      const optional = currentGuideStep(state)?.optional
      if (!optional || !evalCond(optional.when, state.build)) return
      set({ build: { ...state.build, flags: { ...state.build.flags, [optional.flag]: true } }, notice: null })
      playSound('click')
    },
    jumpTo: id => set(state => ({ build: stateForStep(content, id), repairRule: null, bootAttempt: null, hasTrained: false, f1Confirmed: false, sceneRevision: state.sceneRevision + 1, notice: null })),
    reset: () => set(state => ({ build: createInitialState(content), repairRule: null, bootAttempt: null, hasTrained: false, f1Confirmed: false, sceneRevision: state.sceneRevision + 1, notice: null })),
    clearNotice: () => set({ notice: null }),
  }))
}
