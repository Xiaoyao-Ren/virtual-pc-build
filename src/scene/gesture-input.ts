import { dragThresholdPx } from './drag'
import { createHintMessage } from './gesture-hint'
import { assemblyLockReason, canLift } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { inactiveHandleReason } from '../engine/handles'
import { releaseActions } from '../engine/holds'
import { targetPoses } from '../engine/poses'
import type { GestureStage } from '../engine/types'
import { eligibleStages, type ScreenVector } from '../interaction/gesture'
import { createScrewPull, createTurnTracker, TURN_GUIDE_RADIUS_PX, trackTurn, turnProgress, type TurnTracker } from '../interaction/turn'
import type { PoseNode } from './pose-node'
import { chooseCandidate, createSession, startTracks, type Candidate } from './gesture-session'
import { gripPoint, hitRegion, screenAxis, turnCenter, turnFacing, turnPivot } from './gesture-geometry'
import { playSound, unlockSound } from './sound'
import type { InteractiveSceneProps } from './Workbench'
import type { Camera, Object3D } from 'three'
import type { Grip } from './gesture-context'

const radiusHint = '离螺丝中心远一点再转圈。'

interface TurnStroke {
  pivot: Object3D
  stages: GestureStage[]
  tracker: TurnTracker
  tickTurns: number
  pull?: ReturnType<typeof createScrewPull>
}

type InputProps = Pick<InteractiveSceneProps, 'content' | 'onAction' | 'drag' | 'beforeAcIn' | 'getGuidance' | 'getBuild'>

interface View {
  camera: Camera
  canvas: HTMLCanvasElement
  invalidate(): void
  enableOrbit(on: boolean): void
  getHint(): HTMLOutputElement | null
}

export function createGestureInput({ content, onAction, drag, beforeAcIn, getGuidance, getBuild }: InputProps, { camera, canvas, enableOrbit, getHint, invalidate }: View) {
  const pivots = new Map<string, PoseNode>()
  let grip: Grip | null = null
  let rejectedPress: PointerEvent | undefined
  let committed = false
  let denyOnRelease = false
  let lastTickMs = -Infinity
  let origin: ScreenVector = [0, 0]
  let candidates: Candidate[] = []
  let linear: { candidate: Candidate; session: ReturnType<typeof createSession> } | undefined
  let turn: TurnStroke | undefined
  let activeStage: GestureStage | undefined
  let tracks: ReturnType<typeof startTracks> = []
  let poses: ReturnType<typeof targetPoses> = {}
  let showDirectionHints = true
  let blocked = ''
  let dragAxis: ScreenVector | undefined
  let reverseOnly = false

  const message = createHintMessage(getHint, invalidate)

  function guidedTurn(part: string, stages: GestureStage[]) {
    return stages.some(stage => stage.action) && getGuidance?.().arrows.some(({ stage }) => stage.part === part && stage.turn)
  }

  function prepare(current: Grip, event: PointerEvent, first: boolean) {
    const { handle, local, build, part } = current
    const name = handle.userData.name
    const stages = eligibleStages(content, build, name, hitRegion(handle, local), part.id)
    // Whole-body pickup preserves the contact offset for carrying, while the
    // gesture follows the arrow rendered on the nearest grip in perspective.
    const axisPoint = part.bodyGrip && part.grips?.includes(name) ? gripPoint(handle, undefined, part.gripPoints?.[name]) : local
    turn = stages[0]?.turn ? { pivot: turnPivot(handle), stages, tracker: createTurnTracker(), tickTurns: 0 } : undefined
    candidates = turn ? [] : stages.flatMap(stage => {
      const projected = screenAxis(stage, handle, axisPoint, camera, canvas)
      return projected ? [{ stage, projected }] : []
    })
    const slot = (!part.grips || part.grips.includes(name))
      ? content.slots.find(slot => slot.id === build.placements[part.id]?.slot) : undefined
    const lift = slot && canLift(content, build, part.id)
    let handoff = first && lift?.ok ? stages.find(s => s.dragOff) : undefined
    if (!handoff && first && lift?.ok) {
      // An unlocked module can still be withdrawn after seating, or from outside a press region.
      const insertions = content.gestures.filter(s => s.part === part.id && s.handle === name && s.dragOff && s.withdrawal)
      handoff = insertions.find(s => evalCond(s.when, build)) ?? insertions[0]
    }
    dragAxis = handoff && !turn ? screenAxis(handoff, handle, axisPoint, camera, canvas)?.dir : undefined
    reverseOnly = !!handoff?.withdrawal
    origin = [event.clientX, event.clientY]
    if (turn && handoff?.turn && !guidedTurn(part.id, stages)) {
      turn.pull = createScrewPull(origin, handoff.turnRadiusPx ?? TURN_GUIDE_RADIUS_PX)
    }
    showDirectionHints = first
    blocked = ''
    denyOnRelease = first && stages.length > 0 && stages.every(stage => !stage.action)
    const needsNewView = stages.length > 0 && !turn && !candidates.length
    if (needsNewView) blocked = stages.find(stage => !stage.action)?.wrongHint ?? '转一下视角再拖'
    if (first && !stages.length) {
      if (lift?.ok) blocked = handoff?.withdrawal?.hint ?? ''
      else if (lift) blocked = lift.reason
      else blocked = inactiveHandleReason(content, name)
      denyOnRelease = !!blocked && !lift?.ok
    }
    poses = targetPoses(content, build)
    linear = undefined
    activeStage = undefined
    const tooClose = turn && trackTurn(turn.tracker, turnCenter(turn.pivot, camera, canvas), origin).tooClose
    if (tooClose) denyOnRelease = false
    const firstStage = turn?.stages[0] ?? candidates[0]?.stage
    message(tooClose ? radiusHint : blocked || (firstStage && !firstStage.action ? firstStage.wrongHint : ''), event)
    return !needsNewView || !!dragAxis
  }

  function clearLive(committed = false) {
    for (const track of tracks) {
      const pivot = pivots.get(track.key)
      // React may render the new build on the next frame. Keep the committed endpoint until then.
      if (committed) pivot?.setTarget(track.to, false)
      pivot?.release()
      // Snap back to avoid cutting across the board or spinning on after a partial turn.
      if (!committed && (track.via || activeStage?.turn)) pivot?.setTarget(track.from, true)
    }
    tracks = []
  }

  function end(applyHolds: boolean) {
    const current = grip
    grip = null
    clearLive()
    message('')
    if (!current) return
    invalidate()
    if (applyHolds) {
      for (const action of releaseActions(content, current.build)) onAction({ type: 'do', action }, 'silent')
    }
    enableOrbit(!drag.getState().active)
  }

  function begin(current: Grip) {
    const event = current.down
    if (grip || drag.getState().active || !event.isPrimary || event.button !== 0) return
    committed = false
    const locked = assemblyLockReason(content, current.build)
    if (locked) { reject(locked, event); return }
    if (!prepare(current, event, true)) {
      rejectedPress = event
      return
    }
    grip = current
    enableOrbit(false)
    canvas.setPointerCapture(event.pointerId)
    invalidate()
  }

  function beginDrag(current: Grip) {
    const { part, down, build, root, handle, local } = current
    const grabOffset = root?.worldToLocal(handle.localToWorld(local.clone()))
    if (drag.getState().begin(part, down, build.placements[part.id], undefined, grabOffset)) end(false)
  }

  function moveLinear(event: PointerEvent, current: Grip) {
    const delta: ScreenVector = [event.clientX - origin[0], event.clientY - origin[1]]
    const distance = Math.hypot(...delta)
    if (current.liftBodyOnPull && !candidates.length && distance > 8) {
      beginDrag(current)
      return
    }
    if (dragAxis && distance > 8) {
      const along = delta[0] * dragAxis[0] + delta[1] * dragAxis[1]
      if (reverseOnly ? along <= -distance * Math.SQRT1_2 : along <= distance * Math.SQRT1_2) {
        beginDrag(current)
        return
      }
    }
    if (!candidates.length) { message(blocked, event); return }
    const candidate = linear?.candidate ?? (candidates.length === 1 ? candidates[0] : chooseCandidate(candidates, delta))
    if (!candidate) return
    const { stage, projected } = candidate
    if (!stage.action) {
      denyOnRelease ||= distance > 8
      message(stage.wrongHint, event)
      return
    }
    denyOnRelease = false
    const stroke = linear?.session ?? createSession(stage, projected)
    const result = stroke.update(delta)
    // A continued stroke may overshoot the previous stage in the opposite direction.
    const along = delta[0] * projected.dir[0] + delta[1] * projected.dir[1]
    if (!result.wrongDirection && along > 8) showDirectionHints = true
    message(showDirectionHints && result.wrongDirection ? stage.wrongHint : '', event)
    if (!linear && result.wrongDirection) return
    linear ??= { candidate, session: stroke }
    applyProgress(stage, result.progress, event, current)
  }

  function applyProgress(stage: GestureStage, progress: number, event: PointerEvent, current: Grip) {
    if (activeStage !== stage) {
      clearLive()
      activeStage = stage
      tracks = startTracks(stage, poses)
    }
    for (const track of tracks) pivots.get(track.key)?.overrideTrack(track, progress)
    invalidate()
    if (progress < 1 || !stage.action) return
    const action = { type: 'do' as const, action: stage.action }
    const next = committed ? onAction(action, 'success-only') : onAction(action)
    current.build = next.state
    if (!next.ok) {
      end(true)
      message(next.reason, event)
      return
    }
    committed = true
    clearLive(true)
    prepare(current, event, false)
  }

  function moveTurn(event: PointerEvent, current: Grip, stroke: TurnStroke) {
    const center = turnCenter(stroke.pivot, camera, canvas)
    const point: ScreenVector = [event.clientX, event.clientY]
    const before = stroke.tracker.turns
    const { tooClose } = trackTurn(stroke.tracker, center, point)
    // The pull path includes coalesced samples and movement inside the turn dead zone.
    if (stroke.pull?.(point, stroke.tracker.turns - before)) {
      const build = getBuild?.() ?? current.build
      if (!guidedTurn(current.part.id, stroke.stages) && canLift(content, build, current.part.id).ok) {
        beginDrag(current)
        return
      }
    }
    if (tooClose) {
      denyOnRelease = false
      message(radiusHint, event)
      return
    }
    // A single event may cross a stage boundary. Spend only the turns required by
    // that stage and apply the remaining signed screen motion to the new selection.
    while (true) {
      const turns = stroke.tracker.turns
      const facing = (stage: GestureStage) => turnFacing(stage, current.handle, stroke.pivot, camera)
      const stage = stroke.stages.find(stage => turns * facing(stage) * stage.turn! > 0) ?? stroke.stages[0]
      const side = facing(stage)
      const { progress, wrongDirection } = turnProgress(stage, turns, side)
      message(!stage.action || wrongDirection ? stage.wrongHint : '', event)
      if (!stage.action) {
        denyOnRelease ||= Math.abs(turns) > 1e-10
        stroke.tickTurns = 0
        stroke.tracker.turns = 0 // Motion against an end stop cannot wind up the next reverse stroke.
        clearLive()
        activeStage = undefined
        invalidate()
        return
      }
      // Many small atan2 deltas can leave an exact revolution just below the endpoint.
      const complete = 1 - progress <= 1e-10
      if (progress > 0 || wrongDirection) denyOnRelease = false
      const now = performance.now()
      if (complete) lastTickMs = now // The committed turn has its own endpoint sound.
      else if (progress > 0) {
        const eighths = Math.trunc((turns - stroke.tickTurns) * 8)
        if (eighths) {
          stroke.tickTurns += eighths / 8
          if (now - lastTickMs >= 60) {
            playSound('ratchet', .32, 'live')
            lastTickMs = now
          }
        }
      }
      applyProgress(stage, complete ? 1 : progress, event, current)
      if (!complete || !grip || !turn) return
      const spent = stage.distance * (stage.resistance ?? 1) * side * stage.turn!
      const remainder = turns - spent
      if (remainder * spent <= 0 || remainder === turns) return
      stroke = turn
      stroke.tracker.turns = remainder
      if (stroke.tracker.last === null) return
    }
  }

  function moveSample(event: PointerEvent) {
    if (!grip) return
    if (turn) moveTurn(event, grip, turn)
    else moveLinear(event, grip)
  }

  function trackRejectedPress(event: PointerEvent) {
    if (rejectedPress?.pointerId === event.pointerId &&
        Math.hypot(event.clientX - rejectedPress.clientX, event.clientY - rejectedPress.clientY) >= dragThresholdPx) {
      denyOnRelease = false
    }
  }

  function move(event: PointerEvent) {
    trackRejectedPress(event)
    if (!grip || event.pointerId !== grip.down.pointerId) return
    const path = turn && event.type === 'pointermove' ? event.getCoalescedEvents?.() : undefined
    if (path?.length) {
      for (const sample of path) moveSample(sample)
      const last = path[path.length - 1]
      if (last.clientX === event.clientX && last.clientY === event.clientY) return
    }
    moveSample(event)
  }

  function release(event: PointerEvent) {
    if (event.type === 'pointercancel') unlockSound(event)
    if (!grip) {
      // Only clear hints for a handle that rejected this press before capture.
      // A tray tool owns its release feedback, including the subsequent capture loss.
      if (event.pointerId === rejectedPress?.pointerId && event.type !== 'lostpointercapture') {
        trackRejectedPress(event)
        if (event.type === 'pointerup' && denyOnRelease) playSound('deny')
        rejectedPress = undefined
        denyOnRelease = false
        message('')
      }
      return
    }
    if (event.pointerId !== grip.down.pointerId) return
    // Some devices coalesce the final movement into pointerup.
    if (event.type === 'pointerup') move(event)
    if (grip) {
      if (event.type === 'pointerup' && !committed && denyOnRelease) playSound('deny')
      end(true)
    }
  }
  const blur = () => {
    rejectedPress = undefined
    end(true)
  }
  function press(event: PointerEvent) {
    unlockSound(event)
    if (!grip) message('')
  }
  function listen() {
    const unregister = beforeAcIn?.(() => {
      const pointerId = grip?.down.pointerId
      end(false) // The store releases holds against the latest build before applying AC.
      if (pointerId !== undefined && canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId)
    })
    window.addEventListener('pointerdown', press, { capture: true, passive: true })
    window.addEventListener('keydown', unlockSound, true)
    window.addEventListener('pointerup', unlockSound, { capture: true, passive: true })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('lostpointercapture', release)
    window.addEventListener('blur', blur)
    return () => {
      unregister?.()
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', unlockSound, true)
      window.removeEventListener('pointerup', unlockSound, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('lostpointercapture', release)
      window.removeEventListener('blur', blur)
      rejectedPress = undefined
      end(false)
    }
  }
  function heldAxis(id: string) {
    if (!grip) return
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i]
      if (candidate.stage.id === id) return candidate.projected
    }
  }
  function reject(reason: string, event: MouseEvent, showHint = true) {
    denyOnRelease = true
    rejectedPress = event.type === 'pointerdown' && event instanceof PointerEvent ? event : undefined
    if (event.type === 'click') playSound('deny')
    if (showHint) message(reason, event)
  }
  return { pivots, begin, reject, listen, heldAxis, isActive: () => grip !== null }
}
