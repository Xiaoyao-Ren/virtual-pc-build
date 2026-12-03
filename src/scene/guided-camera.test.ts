import { MathUtils, Spherical, Vector3 } from 'three'
import { expect, it } from 'vitest'
import exceptions from '../../scripts/walkthrough/camera-exceptions.json'
import { am5Content as content } from '../content/am5'
import { applyAction, createInitialState } from '../engine/apply'
import { demoState } from '../engine/presets'
import { currentGuideStep, createAppStore } from '../app/store'
import { offeredActions } from '../content/__fixtures__/offered-actions'
import { guidedStep } from '../engine/guide'
import type { BuildState, PartDef, StepDef } from '../engine/types'
import { benchCamera, cableDetail, chooseFraming, frameFor, initialOrbitTarget, psuWorkArea, stepShot, viewingRearFanMount } from './bench-camera'
import { stepGuidance } from './step-guidance'

function direction(step: StepDef, build: BuildState, w: number, h: number, draggedPart?: PartDef) {
  const guide = stepGuidance(content, build, step)
  const detail = cableDetail(content, build, guide)
  const input = { step, build, draggedPart, content, detail }
  const shot = stepShot(build, step, draggedPart, content)
  const port = guide.trayPart && (!draggedPart || draggedPart.id === guide.trayPart)
  const frame = frameFor(chooseFraming(input), w, h, {
    detail: detail && [new Vector3(), new Vector3(.1, 0, 0)], detailPart: detail?.part,
    subject: port ? [0, 0, 0] : undefined, shot: shot && { ...shot, target: [0, 0, 0] },
    boardOrigin: [0, 0, 0], towerOut: !!build.placements.cooler, boardInCase: build.placements.motherboard?.slot === 'case.tray',
    glassMounted: build.placements.glassPanel?.slot === 'case.side', rearFanMount: viewingRearFanMount(input), psuArea: psuWorkArea(input), carrying: draggedPart?.id,
  })
  const initial = new Spherical().setFromVector3(new Vector3(...benchCamera.position).sub(new Vector3(...initialOrbitTarget(w, h))))
  return frame.alignment ?? { polar: initial.phi + (frame.polarOffset ?? 0), azimuth: initial.theta + (frame.azimuthOffset ?? 0) }
}

const limits: Record<string, { max: number; reason: string }> = exceptions
function turn(a: ReturnType<typeof direction>, b: ReturnType<typeof direction>) {
  const yaw = b.azimuth - a.azimuth
  return MathUtils.radToDeg(Math.abs(b.polar - a.polar) + Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))))
}

const canvases = [[1103, 674], [390, 267]]

it.each(canvases)('replays all 66 steps, including every pickup and intermediate placement (%i × %i)', (w, h) => {
  let build = createInitialState(content)
  const directions = new Map<string, ReturnType<typeof direction>[]>()
  for (const step of content.steps) {
    const states: ReturnType<typeof direction>[] = []
    directions.set(step.id, states)
    for (const action of step.solution) {
      const guided = guidedStep(step, build)
      const guide = stepGuidance(content, build, guided)
      states.push(direction(guided, build, w, h))
      const part = action.type === 'do' ? content.actions.find(a => a.id === action.action)?.cableHead?.part ?? guide.trayPart : action.part
      if (part) states.push(direction(guided, build, w, h, content.parts.find(p => p.id === part)))
      const next = applyAction(content, build, action)
      if (!next.ok) throw Error(next.reason)
      build = next.state
    }
    const travel = states.slice(1).reduce((sum, view, i) => sum + turn(states[i], view), 0)
    const exception = limits[step.id]
    expect.soft(travel, step.id).toBeLessThanOrEqual(exception?.max ?? 1e-5)
  }
  expect(directions.size).toBe(66)
  // The screw view follows the long side of the board. Keep that same clear
  // approach throughout both turns of all eight heads, including on a phone.
  const screws = directions.get('s.mbScrewsTighten')!
  expect(screws.every(view => Math.sin(view.azimuth) > .9 && view.polar < .4)).toBe(true)
  for (const n of [34, 35]) expect(Math.sin(directions.get(content.steps[n - 1].id)![0].azimuth)).toBeCloseTo(1)
  for (const n of [41, 42, 43, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 61]) {
    expect.soft(Math.cos(directions.get(content.steps[n - 1].id)![0].azimuth), String(n)).toBeCloseTo(-1)
  }
})

const repairViews = content.postRules.flatMap(rule => canvases.map(([w, h]) => ({ rule, w, h })))
it.each(repairViews)('holds direction through pickups and releases in the $rule.id repair ($w × $h)', ({ rule, w, h }) => {
  const store = createAppStore(content, { state: demoState(content, rule.demo) }, false)
  store.getState().repair(rule.id)
  let travel = 0
  let prior: { id: string; pose: ReturnType<typeof direction> } | undefined
  for (let i = 0; i < 256 && store.getState().repairRule; i++) {
    const state = store.getState(), step = currentGuideStep(state)!
    const action = offeredActions(state.build, step).find(a => applyAction(content, state.build, a).ok)
    expect(action, step.id).toBeDefined()
    if (!action) break
    const partId = action.type === 'do' ? content.actions.find(a => a.id === action.action)?.cableHead?.part : action.part
    const part = content.parts.find(p => p.id === partId)
    const idle = direction(step, state.build, w, h)
    const carried = direction(step, state.build, w, h, part)
    if (prior?.id !== step.id) travel = 0
    else travel += turn(prior.pose, idle)
    travel += turn(idle, carried)
    expect(travel, step.id + ' ' + JSON.stringify(action)).toBeLessThanOrEqual((limits[step.id]?.max ?? 15) + 1e-8)
    prior = { id: step.id, pose: carried }
    expect(state.dispatch(action).ok).toBe(true)
  }
  expect(store.getState().repairRule).toBeNull()
})
