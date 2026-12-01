// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { BoxGeometry, MathUtils, Mesh, Object3D, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { am5Content as content } from '../content/am5'
import { dimmLiftNode, leverHingeNode, leverSwingNode } from '../content/am5/poses'
import { stepGuidance } from './step-guidance'
import { createAppStore, currentGuideStep } from '../app/store'
import { deserializeState, serializeState } from '../engine/serialize'
import { createInitialState } from '../engine/apply'
import { screwContent } from '../engine/__fixtures__/screw'
import { m2Do } from '../content/am5/m2'
import { put, turns } from '../content/am5/cooler'
import { demoState } from '../engine/presets'
import { targetPoses } from '../engine/poses'
import type { Action, BuildState, Content } from '../engine/types'
import { createGestureInput } from './gesture-input'
import * as audio from './sound'
import { bindPose } from './pose-node'

const pressedY = 276 // Start at 50 px, then move past the 150 px projection × 1.5 resistance.

function inputHarness(definitions: Content, initial = createInitialState(definitions), perspective?: PerspectiveCamera, pointerType = 'mouse') {
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 1000 }, clientHeight: { value: 1000 } })
  canvas.setPointerCapture = vi.fn()
  const camera = new OrthographicCamera(-0.1, 0.1, 0.1, -0.1, 0.01, 2)
  camera.position.z = 0.5
  camera.updateMatrixWorld()
  const store = createAppStore(definitions, { state: initial }, true)
  const { dispatch, drag, beforeAcIn } = store.getState()
  const actions: Action[] = []
  const onAction = (action: Action, feedback?: 'silent' | 'success-only') => {
    actions.push(action)
    return dispatch(action, feedback)
  }
  const enableOrbit = vi.fn()
  const invalidate = vi.fn()
  const hint = document.createElement('output')
  const getBuild = () => store.getState().build
  const getGuidance = () => stepGuidance(definitions, getBuild(), currentGuideStep(store.getState()))
  const input = createGestureInput({ content: definitions, onAction, drag, beforeAcIn, getGuidance, getBuild },
    { canvas, camera: perspective ?? camera, enableOrbit, invalidate, getHint: () => hint })
  const pointer = (type: string, clientX: number, clientY: number) => new PointerEvent(type,
    { pointerId: 7, pointerType, isPrimary: true, button: 0, clientX, clientY })
  return { input, store, getGuidance, canvas, hint, actions, drag, enableOrbit, invalidate, pointer, dispatch, getBuild }
}

function screwInput(back = false, initial = createInitialState(screwContent), definitions = screwContent,
  handleName?: string, pointerType?: string) {
  const harness = inputHarness(definitions, initial, undefined, pointerType)
  const { canvas, input, pointer, getBuild } = harness
  const stage = definitions.gestures.find(stage => stage.turn && stage.live.length && (!handleName || stage.handle === handleName))!
  const part = definitions.parts.find(part => part.id === stage.part)!
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(37, 70, 1000, 1000))
  const mount = new Object3D(), screw = new Object3D(), child = new Object3D(), handle = new Object3D()
  mount.position.x = 0.01
  mount.quaternion.setFromUnitVectors(new Vector3(...stage.axis).normalize(), new Vector3(0, 0, back ? -1 : 1))
  mount.add(screw)
  screw.userData.name = stage.live[0].node
  screw.add(child)
  child.add(handle)
  handle.position.x = 0.01
  handle.userData.name = stage.handle
  const pivot = bindPose(screw)
  const key = part.id + ':' + screw.userData.name
  pivot.setTarget(targetPoses(definitions, getBuild())[key], true)
  input.pivots.set(key, pivot)
  // The projected pivot is at (550, 500) in the canvas, away from the handle origin.
  const sample = (type: string, degree: number, radius = 50) => pointer(type,
    587 + Math.round(radius * Math.cos(MathUtils.degToRad(degree))),
    570 + Math.round(radius * Math.sin(MathUtils.degToRad(degree))))
  const begin = (radius = 50) => input.begin({ part, handle, local: new Vector3(),
    down: sample('pointerdown', 0, radius), build: getBuild() })
  const move = (degree: number, radius = 50) => window.dispatchEvent(sample('pointermove', degree, radius))
  return { ...harness, screw, pivot, sample, begin, move, stop: input.listen() }
}

it('carries the angular overshoot into a second live turn and commits twice without releasing', () => {
  const { actions, begin, move, screw, sample, stop, input } = screwInput()
  try {
    expect(input.isActive()).toBe(false)
    begin()
    expect(input.isActive()).toBe(true)
    for (const degree of [90, 180, 270, 405]) move(degree)
    expect(actions).toEqual([{ type: 'do', action: 'turn0-1' }])
    expect(input.isActive()).toBe(true)
    expect(MathUtils.radToDeg(screw.rotation.z)).toBeCloseTo(-45)
    expect(screw.position.z).toBeCloseTo(-0.001125, 7)
    for (const degree of [495, 585, 675]) move(degree)
    window.dispatchEvent(sample('pointerup', 720))
    expect(input.isActive()).toBe(false)
    expect(actions.map(action => action.type === 'do' && action.action)).toEqual(['turn0-1', 'turn1-2'])
  } finally { stop() }
})

it.each([
  { levels: [2, 1], direction: -1, endpoint: 0, hintText: '这颗螺丝已经完全松开。' },
  { levels: [2], direction: 1, endpoint: 3, hintText: '这颗螺丝已经拧紧。' },
])('reports the M.2 stop when a continuous stroke overshoots turn$endpoint', ({ levels, direction, endpoint, hintText }) => {
  const initial = demoState(content, { base: 's.m2Loosen', actions: levels.map(k => m2Do('m2.screwA.to' + k)) })
  const { actions, begin, move, sample, hint, stop } = screwInput(false, initial, content)
  const sound = vi.spyOn(audio, 'playSound')
  try {
    begin()
    for (const angle of [90, 180, 270, 405]) move(direction * angle)
    expect(actions).toEqual([m2Do('m2.screwA.to' + endpoint)])
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe(hintText)
    window.dispatchEvent(sample('pointerup', direction * 415))
    expect(sound.mock.calls.map(([id]) => id)).not.toContain('deny')
  } finally { stop(); sound.mockRestore() }
})

it('retains the direction hint for a one-way stage at an intermediate M.2 position', () => {
  const initial = demoState(content, { base: 's.m2Loosen', actions: [m2Do('m2.screwA.to2')] })
  // Both directions are normally legal here. Exercise a mechanism that only allows loosening.
  const oneWay = { ...content, gestures: content.gestures.filter(stage => stage.turn !== 1) }
  const { actions, begin, move, hint, sample, stop } = screwInput(false, initial, oneWay)
  const sound = vi.spyOn(audio, 'playSound')
  try {
    begin()
    move(90)
    expect(actions).toEqual([])
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe('逆时针转圈拧松。')
    window.dispatchEvent(sample('pointerup', 90))
    expect(sound).not.toHaveBeenCalled()
  } finally { stop(); sound.mockRestore() }
})

it('releases past half a turn at the last whole-turn pose with no follow-on rotation', () => {
  const { actions, begin, move, screw, pivot, sample, stop } = screwInput()
  try {
    begin()
    for (let angle = 90; angle <= 630; angle += 90) move(angle)
    expect(MathUtils.radToDeg(screw.rotation.z)).toBeCloseTo(90)
    expect(screw.position.z).toBeCloseTo(-0.00175, 8)
    window.dispatchEvent(sample('pointerup', 630))
    expect(screw.rotation.z).toBeCloseTo(0)
    expect(screw.position.z).toBeCloseTo(-0.001, 8)
    expect(pivot.advance(1 / 60)).toBe(true)
    expect(screw.rotation.z).toBeCloseTo(0)
    expect(actions).toEqual([{ type: 'do', action: 'turn0-1' }])
  } finally { stop() }
})

it('uses the mounted screw axis for direction and retains the last full turn after releasing', () => {
  const { actions, begin, move, hint, invalidate, screw, pivot, sample, stop } = screwInput(true)
  try {
    begin(10)
    expect(hint.textContent).toBe('离螺丝中心远一点再转圈。')
    expect(hint.hidden).toBe(false)
    move(0)
    expect(hint.hidden).toBe(true)
    move(90)
    expect(hint.textContent).toBe(screwContent.gestures[0].wrongHint)
    move(0)
    for (const degree of [-90, -180, -270, -405]) move(degree)
    expect(actions).toEqual([{ type: 'do', action: 'turn0-1' }])
    expect(MathUtils.radToDeg(screw.rotation.z)).toBeCloseTo(-45)
    invalidate.mockClear()
    move(-450, 10)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe('离螺丝中心远一点再转圈。')
    expect(invalidate).toHaveBeenCalled()
    move(-225)
    expect(hint.hidden).toBe(true)
    expect(MathUtils.radToDeg(screw.rotation.z)).toBeCloseTo(-45)
    window.dispatchEvent(sample('pointerup', -225))
    pivot.advance(1)
    expect(screw.rotation.z).toBeCloseTo(0)
    expect(screw.position.z).toBeCloseTo(-0.001, 7)
    expect(actions).toHaveLength(1)
  } finally { stop() }
})

it('loosens two positions in one counterclockwise stroke', () => {
  const initial = demoState(screwContent, { base: 'complete', actions: [] })
  const { actions, begin, move, getBuild, sample, stop } = screwInput(false, initial)
  try {
    begin()
    for (let degree = -45; degree > -720; degree -= 45) move(degree)
    window.dispatchEvent(sample('pointerup', -720))
    expect(actions.map(action => action.type === 'do' && action.action)).toEqual(['turn2-1', 'turn1-0'])
    expect(getBuild().flags).toEqual(screwContent.initialFlags)
  } finally { stop() }
})

it('counts the path when the browser delivers several turn samples in one move', () => {
  const { actions, begin, sample, stop } = screwInput()
  try {
    begin()
    const delivery = sample('pointermove', 360)
    Object.defineProperty(delivery, 'getCoalescedEvents', {
      value: () => [90, 180, 270, 360].map(degree => sample('pointermove', degree)),
    })
    window.dispatchEvent(delivery)
    expect(actions).toEqual([{ type: 'do', action: 'turn0-1' }])
  } finally { stop() }
})

function leverInput(definitions: Content = content, initial?: BuildState) {
  const harness = inputHarness(definitions, initial)
  const { input, pointer, getBuild } = harness
  const hinge = new Object3D(), swing = new Object3D(), handle = new Object3D()
  swing.add(hinge)
  hinge.add(handle)
  handle.userData.name = 'HANDLE_mb.socket.lever'
  for (const [name, node] of [[leverHingeNode, hinge], [leverSwingNode, swing]] as const) {
    const key = 'motherboard:' + name
    const pivot = bindPose(node)
    pivot.setTarget(targetPoses(definitions, getBuild())[key], true)
    input.pivots.set(key, pivot)
  }
  const begin = (x = 50, y = 50) =>
    input.begin({ part: content.parts[0], handle, local: new Vector3(), down: pointer('pointerdown', x, y), build: getBuild() })
  return { ...harness, hinge, swing, begin, stop: input.listen() }
}

it('shows the seated tower interlock even when the lever axis projects to a point', () => {
  const { begin, hinge, hint, actions, pointer, stop } = leverInput(content, demoState(content, { base: 'complete', actions: [] }))
  try {
    hinge.rotation.x = Math.PI / 2
    begin()
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe('先拆下散热器。')
    window.dispatchEvent(pointer('pointerup', 50, pressedY))
    expect(actions).toEqual([])
  } finally { stop() }
})

it('continues the second stroke with the same pointer and holds the first endpoint until React updates', () => {
  const { input, actions, hinge, swing, enableOrbit, begin, pointer, stop } = leverInput()
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  try {
    begin()
    expect(enableOrbit).toHaveBeenLastCalledWith(false)
    window.dispatchEvent(pointer('pointermove', 50, pressedY))
    for (const pivot of input.pivots.values()) pivot.advance(1 / 60)
    expect(MathUtils.radToDeg(hinge.rotation.x)).toBeCloseTo(-2, 5)
    window.dispatchEvent(pointer('pointermove', 125, pressedY))
    expect(MathUtils.radToDeg(swing.rotation.y)).toBeCloseTo(-2.5, 5)
    window.dispatchEvent(pointer('pointerup', 125, pressedY))
    expect(actions).toEqual([{ type: 'do', action: 'lever.press' }, { type: 'do', action: 'lever.release.toLocked' }])
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['slide'])
  } finally { stop(); sound.mockRestore() }
})

it.each(['pointercancel', 'blur'])('reverts a partial press and restores orbit on %s', event => {
  const { input, actions, hinge, enableOrbit, invalidate, begin, pointer, stop } = leverInput()
  try {
    begin()
    invalidate.mockClear()
    expect(enableOrbit).toHaveBeenLastCalledWith(false)
    window.dispatchEvent(pointer('pointermove', 50, 140))
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(MathUtils.radToDeg(hinge.rotation.x)).toBeCloseTo(-0.8)
    window.dispatchEvent(event === 'blur' ? new Event('blur') : pointer('pointercancel', 50, pressedY))
    expect(invalidate).toHaveBeenCalledTimes(2)
    input.pivots.get('motherboard:' + leverHingeNode)!.advance(1)
    expect(hinge.rotation.x).toBeCloseTo(0)
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    window.dispatchEvent(pointer('pointerup', 50, pressedY))
    expect(actions).toEqual([])
  } finally { stop() }
})

it('reverts a partial unhook on blur and releases the held lever once', () => {
  const { input, actions, swing, enableOrbit, begin, pointer, stop } = leverInput()
  try {
    begin()
    window.dispatchEvent(pointer('pointermove', 50, pressedY))
    window.dispatchEvent(pointer('pointermove', 125, pressedY))
    expect(MathUtils.radToDeg(swing.rotation.y)).toBeCloseTo(-2.5)
    window.dispatchEvent(new Event('blur'))
    input.pivots.get('motherboard:' + leverSwingNode)!.advance(1)
    expect(swing.rotation.y).toBeCloseTo(0)
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    window.dispatchEvent(pointer('pointerup', 220, pressedY))
    expect(actions).toEqual([{ type: 'do', action: 'lever.press' }, { type: 'do', action: 'lever.release.toLocked' }])
  } finally { stop() }
})

it('reverts the pose and displays the returned reason if an action is rejected during a drag', () => {
  const definitions = structuredClone(content)
  const press = definitions.actions.find(action => action.id === 'lever.press')!
  press.requires = { any: [] }
  const { input, actions, hinge, hint, enableOrbit, begin, pointer, stop } = leverInput(definitions)
  try {
    begin()
    window.dispatchEvent(pointer('pointermove', 50, 140))
    expect(MathUtils.radToDeg(hinge.rotation.x)).toBeCloseTo(-0.8)
    window.dispatchEvent(pointer('pointermove', 50, pressedY))
    input.pivots.get('motherboard:' + leverHingeNode)!.advance(1)
    expect(hinge.rotation.x).toBeCloseTo(0)
    expect(actions).toEqual([{ type: 'do', action: 'lever.press' }])
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe(press.blockedReason)
  } finally { stop() }
})

it('composes the ordered local rotations on the GLB rest transform and offsets position in parent space', () => {
  const node = new Object3D()
  node.position.set(0.03, 0.02, -0.01)
  node.rotation.y = 0.4
  const expected = node.clone()
  expected.rotateZ(Math.PI / 2)
  expected.rotateX(Math.PI / 6)
  const pivot = bindPose(node)
  pivot.setTarget({
    rot: [{ axis: 'z', deg: 90 }, { axis: 'x', deg: 30 }],
    pos: [0, 0.004, 0], visible: false,
  }, true)
  expect(node.quaternion.angleTo(expected.quaternion)).toBeLessThan(1e-7)
  expect(node.position.toArray()).toEqual([0.03, 0.024, -0.01])
  expect(node.visible).toBe(false)
  pivot.override({ pos: [0, 0.002, 0] })
  expect(node.position.y).toBeCloseTo(0.022)
  pivot.advance(1)
  expect(node.position.y).toBeCloseTo(0.022)
  pivot.release()
  pivot.advance(0.25)
  expect(node.position.y).toBeCloseTo(0.024, 4)
  expect(node.visible).toBe(false)
})

it('releases the held lever exactly once when a commit is rejected on pointerup', () => {
  const definitions = structuredClone(content)
  const unhook = definitions.actions.find(action => action.id === 'lever.unhook')!
  unhook.requires = { any: [] }
  const sound = vi.spyOn(audio, 'playSound')
  const { actions, hint, enableOrbit, begin, pointer, stop } = leverInput(definitions)
  try {
    begin()
    window.dispatchEvent(pointer('pointermove', 50, pressedY))
    window.dispatchEvent(pointer('pointerup', 220, pressedY))
    window.dispatchEvent(pointer('lostpointercapture', 220, pressedY))
    expect(actions.map(a => a.type === 'do' && a.action))
      .toEqual(['lever.press', 'lever.unhook', 'lever.release.toLocked'])
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe(unhook.blockedReason)
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['slide'])
    begin()
    expect(hint.hidden).toBe(true)
  } finally { stop(); sound.mockRestore() }
})

it('only warns on a chained return stroke after positive travel or a fresh press', () => {
  const { input, hint, actions, begin, pointer, stop } = leverInput()
  let x = 50, y = 50
  function travel(stage: string, distance?: number) {
    const axis = input.heldAxis(stage)!
    const resistance = content.gestures.find(s => s.id === stage)!.resistance ?? 1
    const pixels = distance ?? axis.lengthPx * resistance + 2
    x += axis.dir[0] * pixels
    y += axis.dir[1] * pixels
    window.dispatchEvent(pointer('pointermove', x, y))
  }
  try {
    begin()
    travel('lever.press')
    travel('lever.unhook')
    travel('lever.raise')
    expect(actions.at(-1)).toEqual({ type: 'do', action: 'lever.raise' })
    travel('lever.pushDown', -25)
    expect(hint.hidden).toBe(true)
    travel('lever.pushDown', 30) // Only 5 px beyond the new origin.
    travel('lever.pushDown', -30)
    expect(hint.hidden).toBe(true)
    travel('lever.pushDown', 40)
    travel('lever.pushDown', -40)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toContain('向主板方向压到底')
    window.dispatchEvent(pointer('pointerup', x, y))
    begin(x, y)
    travel('lever.pushDown', -25)
    expect(hint.hidden).toBe(false)
  } finally { stop() }
})

function dimmInput(build: BuildState, definitions: Content = content) {
  const harness = inputHarness(definitions, build)
  const { input, pointer } = harness
  const handle = new Mesh(new BoxGeometry(0.13, 0.03, 0.005))
  handle.userData.name = 'HANDLE_dimm.body'
  const part = definitions.parts.find(part => part.id === 'ram1')!
  const begin = (localX: number) =>
    input.begin({ part, handle, local: new Vector3(localX, 0, 0), down: pointer('pointerdown', 50, 50), build })
  return { ...harness, part, begin, stop: input.listen() }
}

const looseRam = () => demoState(content, { base: 's.ram', actions: [
  { type: 'do', action: 'latch.A2.open' }, { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 },
] })

const ejectedRam = () => demoState(content, { base: 'complete', actions: [{ type: 'do', action: 'latch.A2.open.eject' }] })

it.each([0, 0.06, -0.06])('seats the whole A2 stick when dragged down at local x=%s', localX => {
  const { begin, actions, drag, pointer, getBuild, stop } = dimmInput(looseRam())
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  try {
    begin(localX)
    window.dispatchEvent(pointer('pointermove', 50, 310))
    window.dispatchEvent(pointer('pointerup', 50, 310))
    expect(drag.getState().active).toBeNull()
    expect(actions).toEqual([{ type: 'do', action: 'dimm.A2.press' }])
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['snap'])
    expect(getBuild().flags).toMatchObject({ 'mb.dimm.A2.seatA': true, 'mb.dimm.A2.seatB': true, 'mb.dimm.A2.latchOpen': false })
  } finally { stop(); sound.mockRestore() }
})

it('returns a partially pressed DIMM to its resting height on release', () => {
  const loose = looseRam()
  const { input, begin, pointer, actions, getBuild, stop } = dimmInput(loose)
  const lift = new Object3D()
  const pivot = bindPose(lift)
  const key = 'ram1:' + dimmLiftNode
  pivot.setTarget(targetPoses(content, loose)[key], true)
  input.pivots.set(key, pivot)
  try {
    begin(0)
    window.dispatchEvent(pointer('pointermove', 50, 175))
    expect(lift.position.y).toBeCloseTo(0.002, 6)
    window.dispatchEvent(pointer('pointerup', 50, 175))
    pivot.advance(1)
    expect(lift.position.y).toBeCloseTo(0.004, 6)
    expect(actions).toEqual([])
    expect(getBuild()).toEqual(loose)
  } finally { stop() }
})

it.each(['up', 'down'] as const)('routes a drag %s from the middle of the ejected A2 stick', direction => {
  const build = ejectedRam()
  const { begin, part, pointer, actions, drag, getBuild, stop } = dimmInput(build)
  try {
    begin(0)
    if (direction === 'up') {
      window.dispatchEvent(pointer('pointermove', 50, 25))
      expect(drag.getState().active).toMatchObject({ part, from: build.placements.ram1, pointerId: 7 })
      expect(actions).toEqual([])
    } else {
      window.dispatchEvent(pointer('pointermove', 50, 310))
      expect(drag.getState().active).toBeNull()
      expect(actions).toEqual([{ type: 'do', action: 'dimm.A2.press' }])
      expect(getBuild().flags).toMatchObject({ 'mb.dimm.A2.seatA': true, 'mb.dimm.A2.seatB': true, 'mb.dimm.A2.latchOpen': false })
    }
  } finally { stop() }
})

it('shows the slot removal reason on gripping a locked stick and keeps it in place', () => {
  const build = demoState(content, { base: 'complete', actions: [] })
  const { begin, pointer, hint, drag, actions, stop } = dimmInput(build)
  const reason = content.slots.find(slot => slot.id === build.placements.ram1.slot)!.removeBlockedReason
  try {
    begin(0)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe(reason)
    window.dispatchEvent(pointer('pointermove', 50, 25))
    expect(hint.textContent).toBe(reason)
    expect(drag.getState().active).toBeNull()
    expect(actions).toEqual([])
  } finally { stop() }
})

it('shows the lift hint on an ejected stick when the grip has no eligible press stage', () => {
  const definitions = structuredClone(content)
  for (const stage of definitions.gestures.filter(stage => stage.action === 'dimm.A2.press')) {
    stage.region = 'end-a'
    delete stage.guideRegions
  }
  const { begin, hint, stop } = dimmInput(ejectedRam(), definitions)
  try {
    begin(0)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe('握住两端边缘，垂直主板直直取出。')
  } finally { stop() }
})

it('uses the occupied slot’s press axis for the lift handoff', () => {
  const definitions = structuredClone(content)
  for (const stage of definitions.gestures.filter(stage => stage.action === 'dimm.A2.press')) {
    stage.axis = [1, 0, 0]
  }
  const build = ejectedRam()
  const { begin, pointer, drag, actions, stop } = dimmInput(build, definitions)
  try {
    begin(0)
    window.dispatchEvent(pointer('pointermove', 25, 50))
    expect(drag.getState().active).toMatchObject({ from: build.placements.ram1 })
    expect(actions).toEqual([])
  } finally { stop() }
})

it('aligns an SSD picked up after rotating a previous part and pulls it out along its insertion axis', () => {
  const build = demoState(content, { base: 's.m2Lock', actions: [] })
  const { drag, input, pointer, actions } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'm2ssd')!
  const handle = new Object3D()
  handle.userData.name = 'HANDLE_ssd.body'
  handle.rotation.y = Math.PI / 2 // +Z of the grip points right on screen.
  const down = pointer('pointerdown', 350, 350)
  drag.getState().rotate()
  expect(drag.getState().rotation).toBe(90)
  drag.getState().begin(part, down)
  drag.getState().rotate()
  expect(drag.getState().rotation).toBe(0)
  drag.getState().end()
  expect(drag.getState().rotation).toBe(90)
  const cpu = content.parts.find(p => p.id === 'cpu')!
  expect(drag.getState().begin(cpu, down)).toBe(true)
  expect(drag.getState().rotation).toBe(90)
  drag.getState().end()
  const stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(), down, build })
    window.dispatchEvent(pointer('pointermove', 320, 350))
    expect(drag.getState().active).toMatchObject({ part, from: build.placements.m2ssd })
    expect(actions).toEqual([])
  } finally { stop() }
})

it.each(['sideways', 'partial push', 'push and seat'] as const)('routes a staged board edge stroke: %s', motion => {
  const build = createInitialState(content)
  build.placements.motherboard = { slot: 'case.tray', rotation: 0 }
  build.placements.glassPanel = { slot: 'bench.glassDesk', rotation: 0 }
  const { input, pointer, actions, drag, getBuild } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'motherboard')!
  const carrier = new Object3D(), handle = new Object3D()
  carrier.add(handle)
  handle.userData.name = 'HANDLE_mb.gripW'
  const key = 'case:PIVOT_case.boardCarrier', pivot = bindPose(carrier)
  expect(targetPoses(content, build)[key]).toBeDefined()
  pivot.setTarget(targetPoses(content, build)[key], true)
  input.pivots.set(key, pivot)
  const initial = carrier.position.clone(), stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    const axisFor = (action: string) => {
      const stage = content.gestures.find(s => s.handle === handle.userData.name && s.action === action)!
      return input.heldAxis(stage.id)!
    }
    const { dir: [x, y], lengthPx } = axisFor('case.board.push')
    if (motion === 'sideways') {
      window.dispatchEvent(pointer('pointermove', -y * 40, x * 40))
      expect(drag.getState().active).toMatchObject({ part, from: build.placements.motherboard })
    } else if (motion === 'partial push') {
      window.dispatchEvent(pointer('pointermove', x * lengthPx / 2, y * lengthPx / 2))
      expect(carrier.position.x).toBeCloseTo(0.003, 4)
      window.dispatchEvent(pointer('pointerup', x * lengthPx / 2, y * lengthPx / 2))
      pivot.advance(1)
      expect(carrier.position.distanceTo(initial)).toBeLessThan(1e-7)
      expect(actions).toEqual([])
    } else {
      const endX = x * (lengthPx + 3), endY = y * (lengthPx + 3)
      window.dispatchEvent(pointer('pointermove', endX, endY))
      const seat = axisFor('case.board.seat')
      window.dispatchEvent(pointer('pointerup', endX + seat.dir[0] * (seat.lengthPx + 3), endY + seat.dir[1] * (seat.lengthPx + 3)))
      expect(getBuild().flags['case.board.seated']).toBe(true)
    }
  } finally { stop() }
})

const rearHandle = 'HANDLE_rearFan.screw1'
const rearScrews = () => demoState(content, { base: 's.rearFanScrews', actions: [put('rearFanScrews', 'case.rearFan.screws')] })

it.each([true, false])('finishes two screw turns from the centre or rim with guidance %s', guideOn => {
  for (const [start, radius] of [[0, 40], [0, 60], [0, 90], [0, 150], [25, 25], [60, 60], [120, 120]]) {
    for (const direction of [1, -1]) {
      const build = rearScrews()
      const s = screwInput(direction < 0, build, content, rearHandle, direction < 0 ? 'touch' : 'mouse')
      try {
        s.store.getState().setGuide(guideOn)
        s.begin(start)
        s.move(0, radius)
        for (let angle = 30; angle <= 720; angle += 30) s.move(direction * angle, radius)
        window.dispatchEvent(s.sample('pointerup', 0, radius))
        expect(s.drag.getState().active, JSON.stringify({ start, radius, direction })).toBeNull()
        expect(s.getBuild().placements).toEqual(build.placements)
        expect(s.getBuild().flags['rearFan.screw1.turn2']).toBe(true)
      } finally { s.stop() }
    }
  }
})

it('protects every actionable screw when a different screw on its part has the guided arrow', () => {
  const build = rearScrews()
  const step = content.steps.find(s => s.id === 's.rearFanScrews')!
  const definitions = { ...content, steps: [{ ...step, after: [], guidedSolution: undefined,
    solution: [m2Do('rearFan.screw2.to1')] }] }
  const s = screwInput(false, build, definitions, rearHandle)
  try {
    expect(s.getGuidance().arrows.map(a => a.stage.handle)).toEqual(['HANDLE_rearFan.screw2'])
    s.begin(0)
    for (const radius of [50, 140, 170, 200]) s.move(0, radius)
    expect(s.drag.getState().active).toBeNull()
    for (let angle = 45; angle <= 720; angle += 45) s.move(angle, 200)
    expect(s.getBuild().flags['rearFan.screw1.turn2']).toBe(true)
  } finally { s.stop() }
})

it.each(['curved near centre', 'backtracked', 'angular travel', 'single jump'] as const)(
  'keeps the entire %s path on the screw even when later samples line up', motion => {
    const s = screwInput(false, rearScrews(), content, rearHandle, 'touch')
    try {
      s.store.getState().setGuide(false)
      s.begin(motion === 'angular travel' ? 60 : 0)
      const path = motion === 'curved near centre' ? [[0, 8], [90, 8]]
        : motion === 'backtracked' ? [[0, 70], [0, 35]]
        : motion === 'angular travel' ? [[9, 90], [0, 120], [9, 150]] : []
      const samples = [...path, [0, 220]].map(([angle, radius]) => s.sample('pointermove', angle, radius))
      const delivery = s.sample('pointermove', 0, 220)
      Object.defineProperty(delivery, 'getCoalescedEvents', { value: () => samples })
      window.dispatchEvent(delivery)
      s.move(0, 220)
      if (motion !== 'single jump') for (const radius of [250, 400, 1000]) s.move(0, radius)
      window.dispatchEvent(s.sample('pointerup', 0, motion === 'single jump' ? 220 : 1000))
      expect(s.drag.getState().active).toBeNull()
    } finally { s.stop() }
  })

it('collects a loose set in a removal step only after two distinct straight samples at the minimum distance', () => {
  const build = demoState(content, { base: 's.rearFan', actions: [
    put('rearFan', 'case.rearFan', 180), put('rearFanScrews', 'case.rearFan.screws'),
  ] })
  const s = screwInput(false, build, content, rearHandle)
  try {
    expect(s.getGuidance().cues).toMatchObject([{ role: 'source', node: { part: 'rearFanScrews' } }])
    s.begin(50)
    for (const radius of [168, 169, 170, 170]) {
      s.move(0, radius)
      expect(s.drag.getState().active).toBeNull()
    }
    s.move(0, 171)
    expect(s.drag.getState().active).toMatchObject({ part: { id: 'rearFanScrews' }, from: build.placements.rearFanScrews })
  } finally { s.stop() }
})

it.each(['enable guidance', 'tighten another screw'] as const)('rechecks a pending pull after %s', change => {
  const s = screwInput(false, rearScrews(), content, rearHandle)
  try {
    s.store.getState().setGuide(false)
    s.begin(0)
    s.move(0, 130)
    if (change === 'enable guidance') s.store.getState().setGuide(true)
    else expect(s.dispatch(m2Do('rearFan.screw2.to1')).ok).toBe(true)
    s.move(0, 155)
    expect(s.drag.getState().active).toBeNull()
  } finally { s.stop() }
})

it('uses the larger PSU guide radius for a coalesced straight pickup', () => {
  const build = demoState(content, { base: 's.psuScrews', actions: [put('psuScrews', 'psu.screws')] })
  const s = screwInput(false, build, content, 'HANDLE_psuScrew.1')
  try {
    expect(s.getGuidance().arrows.map(a => a.stage.part)).toContain('psuScrews')
    s.begin(0)
    for (const radius of [140, 160]) s.move(0, radius)
    expect(s.drag.getState().active).toBeNull()
    window.dispatchEvent(s.sample('pointerup', 0, 160))
    s.store.getState().setGuide(false)
    s.begin(0)
    for (const radius of [120, 128, 131]) s.move(0, radius)
    expect(s.drag.getState().active).toBeNull()
    const delivery = s.sample('pointermove', 0, 133)
    Object.defineProperty(delivery, 'getCoalescedEvents', { value: () => [132, 133].map(r => s.sample('pointermove', 0, r)) })
    window.dispatchEvent(delivery)
    expect(s.drag.getState().active?.part.id).toBe('psuScrews')
  } finally { s.stop() }
})

it('can pick up the extra standoff on the remove row of its POST repair', () => {
  const build = demoState(content, { base: 's.boardIntoCase', actions: [put('standoff.spare', 'case.hole.B')] })
  const s = inputHarness(content, build)
  s.store.setState({ repairRule: content.postRules.find(rule => rule.id === 'post.extraStandoff')! })
  const part = content.parts.find(p => p.id === 'standoff.spare')!, handle = new Object3D()
  handle.userData.name = 'HANDLE_standoff.body'
  vi.spyOn(s.canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 1000))
  const stop = s.input.listen()
  try {
    expect(currentGuideStep(s.store.getState())?.solution[0]).toEqual({ type: 'remove', part: part.id })
    s.input.begin({ part, handle, local: new Vector3(), down: s.pointer('pointerdown', 500, 500), build })
    window.dispatchEvent(s.pointer('pointermove', 620, 500))
    expect(s.drag.getState().active).toBeNull()
    window.dispatchEvent(s.pointer('pointermove', 625, 500))
    expect(s.drag.getState().active).toMatchObject({ part, from: build.placements[part.id] })
  } finally { stop() }
})

it('lets a straight pull collect the eight loose screws and keeps a partly tightened set on the board', () => {
  for (const tight of [false, true]) {
    const build = createInitialState(content)
    build.placements.mbScrews = { slot: 'mb.screws', rotation: 0 }
    build.placements.motherboard = { slot: 'case.tray', rotation: 0 }
    build.placements.glassPanel = { slot: 'bench.glassDesk', rotation: 0 }
    Object.assign(build.flags, { 'case.board.staged': false, 'case.board.seated': true,
      'mbScrew.K.turn0': !tight, 'mbScrew.K.turn1': tight })
    const { canvas, input, drag, pointer, store } = inputHarness(content, build)
    store.getState().setGuide(false)
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 1000))
    const handle = new Object3D()
    handle.userData.name = 'HANDLE_mbScrew.F'
    const part = content.parts.find(p => p.id === 'mbScrews')!, stop = input.listen()
    try {
      input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 502, 500), build })
      window.dispatchEvent(pointer('pointermove', 530, 500))
      expect(drag.getState().active).toBeNull()
      window.dispatchEvent(pointer('pointermove', 622, 500))
      expect(drag.getState().active).toBeNull()
      window.dispatchEvent(pointer('pointermove', 630, 500))
      expect(drag.getState().active?.part.id).toBe(tight ? undefined : 'mbScrews')
    } finally { stop() }
  }
})

it('stops at a fixed board screw and starts loosening as soon as the hand reverses', () => {
  const definitions = { ...content, gestures: content.gestures.filter(stage => stage.handle === 'HANDLE_mbScrew.F') }
  const build = createInitialState(content)
  build.placements.mbScrews = { slot: 'mb.screws', rotation: 0 }
  build.placements.motherboard = { slot: 'case.tray', rotation: 0 }
  build.placements.glassPanel = { slot: 'bench.glassDesk', rotation: 0 }
  Object.assign(build.flags, { 'case.board.staged': false, 'case.board.seated': true, 'mbScrew.F.turn0': false, 'mbScrew.F.turn2': true })
  const { begin, move, hint, actions, stop } = screwInput(false, build, definitions)
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  try {
    begin()
    move(90)
    move(180)
    expect(actions).toEqual([])
    expect(hint.textContent).toBe('已固定，停手。继续用力可能压裂主板 PCB。')
    expect(sound).not.toHaveBeenCalled()
    for (const angle of [90, 0, -90, -180]) move(angle)
    expect(actions).toEqual([{ type: 'do', action: 'mbScrew.F.to1' }])
  } finally { stop(); sound.mockRestore() }
})

it.each([
  { post: 'empty', hintText: '空转：下面没有螺丝柱，拧不紧', setup: [] },
  { post: 'locator', hintText: '本演练的定位柱顶端无内牙。请将它移回中央 H 孔。', setup: [
    ...turns('case.hole.H', 2, 1, 0), put('standoff.H', 'case.hole.F'), ...turns('case.hole.F', 1, 2, 3),
    put('standoff.spare', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3),
  ] },
])('shows the $post hint after a whole turn on F and leaves the build unchanged', ({ hintText, setup }) => {
  const build = demoState(content, { base: 's.boardIntoCase', actions: [
    ...turns('case.hole.F', 2, 1, 0), { type: 'remove', part: 'standoff.F' }, ...setup,
    put('motherboard', 'case.tray'), m2Do('case.board.push'), m2Do('case.board.seat'), put('mbScrews', 'mb.screws'),
  ] })
  const { begin, move, sample, drag, getGuidance, hint, actions, getBuild, stop } = screwInput(false, build, content, 'HANDLE_mbScrew.F')
  try {
    expect(getGuidance().cues).toContainEqual(expect.objectContaining({ role: 'source', node: expect.objectContaining({ part: 'mbScrews' }) }))
    begin()
    for (const angle of [90, 180, 270, 360]) move(angle)
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe(hintText)
    expect(actions).toEqual([])
    expect(getBuild()).toBe(build)
    window.dispatchEvent(sample('pointerup', 360))
    begin(0)
    move(0, 120)
    expect(drag.getState().active).toBeNull()
    move(0, 125)
    expect(drag.getState().active?.part.id).toBe('mbScrews')
  } finally { stop() }
})

it('keeps a continuous lift, pull and over-pull on the carrier until release', () => {
  const build = createInitialState(content)
  build.placements.motherboard = { slot: 'case.tray', rotation: 0 }
  build.placements.glassPanel = { slot: 'bench.glassDesk', rotation: 0 }
  Object.assign(build.flags, { 'case.board.staged': false, 'case.board.seated': true })
  const { input, pointer, actions, drag, getBuild } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'motherboard')!
  const handle = new Object3D(), stop = input.listen()
  handle.userData.name = 'HANDLE_mb.gripW'
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    const lift = input.heldAxis('case.board.lift')!
    const y = -lift.lengthPx - 3
    window.dispatchEvent(pointer('pointermove', 0, y))
    const pull = input.heldAxis('case.board.pull')!
    window.dispatchEvent(pointer('pointermove', pull.lengthPx + 3, y))
    window.dispatchEvent(pointer('pointermove', pull.lengthPx + 43, y))
    expect(actions).toEqual([m2Do('case.board.lift'), m2Do('case.board.pull')])
    expect(getBuild().flags['case.board.staged']).toBe(true)
    expect(drag.getState().active).toBeNull()
  } finally { stop() }
})

it.each([[40, 40], [40, 0]])('hands a tilted glass grip to a drag at or beyond 45° (%i, %i)', (x, y) => {
  const build = createInitialState(content)
  Object.assign(build.flags, { 'case.glass.closed': false, 'case.glass.tilted': true })
  const { input, pointer, actions, drag } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'glassPanel')!
  const handle = new Object3D(), stop = input.listen()
  handle.userData.name = 'HANDLE_glass.panel'
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    window.dispatchEvent(pointer('pointermove', x, y))
    expect(drag.getState().active).toMatchObject({ part, from: build.placements.glassPanel })
    expect(actions).toEqual([])
  } finally { stop() }
})

it.each([
  { side: 'N', rotation: 0, motion: 'partial push' }, { side: 'S', rotation: 180, motion: 'sideways' },
] as const)('routes a staged PSU grip $side at $rotation° on a $motion', ({ side, rotation, motion }) => {
  const build = demoState(content, { base: 'initial', actions: [
    ...['T', 'B'].flatMap(end => turns('psuBracket.thumb' + end, 1, 0)), m2Do('psu.bracket.pull'),
    put('psuBracket', 'psu.bracket'), put('psuScrews', 'psu.screws'),
    ...[1, 2, 3, 4].flatMap(i => turns('psuScrew.' + i, 1, 2)), put('psu', 'case.psu', rotation),
  ] })
  const { input, pointer, actions, drag, getBuild } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'psu')!
  const carrier = new Object3D(), socket = new Object3D(), handle = new Object3D()
  carrier.add(socket)
  socket.rotation.z = Math.PI / 2 // The AC normal (+Y) faces the rear (−X).
  socket.add(handle)
  handle.rotation.y = MathUtils.degToRad(rotation)
  handle.userData.name = 'HANDLE_psu.grip' + side
  const key = 'case:PIVOT_case.psuCarrier', pivot = bindPose(carrier)
  pivot.setTarget(targetPoses(content, build)[key], true)
  input.pivots.set(key, pivot)
  const start = carrier.position.x, stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    const stage = content.gestures.find(s => s.handle === handle.userData.name && s.action === 'case.psu.push')!
    const axis = input.heldAxis(stage.id)!
    expect(axis.dir[0]).toBeCloseTo(1)
    if (motion === 'partial push') {
      window.dispatchEvent(pointer('pointermove', axis.lengthPx / 2, 0))
      expect(carrier.position.x).toBeCloseTo(start / 2, 4)
      window.dispatchEvent(pointer('pointerup', axis.lengthPx / 2, 0))
      pivot.advance(1)
      expect(carrier.position.x).toBeCloseTo(start, 7)
      expect(drag.getState().active).toBeNull()
    } else {
      window.dispatchEvent(pointer('pointermove', 20, 40))
      expect(drag.getState().active).toMatchObject({ part, from: build.placements.psu })
    }
    expect(getBuild().flags['case.psu.staged']).toBe(true)
    expect(actions).toEqual([])
  } finally { stop() }
})

it.each(['half press', 'full press', 'sideways', 'closed latch sideways', 'closed latch'] as const)('handles a staged GPU grip on a %s', motion => {
  const build = demoState(content, { base: 's.gpuSeat', actions: [
    ...(motion.startsWith('closed latch') ? [m2Do('pcieLatch.close')] : []), put('gpu', 'mb.pcie16_1'),
  ] })
  const { input, pointer, actions, drag, hint, getBuild } = inputHarness(content, build)
  const part = content.parts.find(p => p.id === 'gpu')!
  const seat = new Object3D(), latch = new Object3D(), handle = new Object3D()
  seat.add(handle)
  handle.userData.name = 'HANDLE_gpu.gripN'
  const poses = targetPoses(content, build)
  for (const [key, node] of [['gpu:PIVOT_gpu.seat', seat], ['motherboard:PIVOT_mb.pcieLatch', latch]] as const) {
    const pivot = bindPose(node)
    pivot.setTarget(poses[key], true)
    input.pivots.set(key, pivot)
  }
  const stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    if (motion.endsWith('sideways')) {
      window.dispatchEvent(pointer('pointermove', 40, 0))
      expect(drag.getState().active).toMatchObject({ part, from: build.placements.gpu })
    } else if (motion === 'closed latch') {
      window.dispatchEvent(pointer('pointermove', 0, 400))
      expect(hint.textContent).toBe('先打开槽尾卡扣')
      expect(seat.position.y).toBeCloseTo(.010)
      expect(latch.rotation.z).toBeCloseTo(0)
      expect(drag.getState().active).toBeNull()
    } else {
      const stage = content.gestures.find(s => s.action === 'gpu.push' && s.handle === handle.userData.name)!
      const travel = input.heldAxis(stage.id)!.lengthPx * (stage.resistance ?? 1)
      window.dispatchEvent(pointer('pointermove', 0, travel / 2))
      expect(seat.position.y).toBeCloseTo(.005, 6)
      expect(MathUtils.radToDeg(latch.rotation.z)).toBeCloseTo(-19)
      if (motion === 'full press') {
        window.dispatchEvent(pointer('pointermove', 0, travel * .825))
        expect(MathUtils.radToDeg(latch.rotation.z)).toBeCloseTo(-9.5, 1)
        const sound = vi.spyOn(audio, 'playSound')
        try {
          window.dispatchEvent(pointer('pointermove', 0, travel + 2))
          window.dispatchEvent(pointer('pointerup', 0, travel + 14))
          expect(sound.mock.calls.map(([id]) => id)).toEqual(['snap'])
        } finally { sound.mockRestore() }
        expect(actions).toEqual([m2Do('gpu.push')])
        expect(getBuild().flags).toMatchObject({ 'gpu.seated': true, 'mb.pcieLatch.closed': true })
        return
      }
      window.dispatchEvent(pointer('pointerup', 0, travel / 2))
      for (const pivot of input.pivots.values()) pivot.advance(1)
      expect(seat.position.y).toBeCloseTo(.010, 6)
    }
    expect(getBuild()).toEqual(build)
    expect(actions).toEqual([])
  } finally { stop() }
})

it('rejects the lever before capture, orbit changes, or live motion while AC is connected', () => {
  const connected = demoState(content, { base: 's.openLever', actions: [m2Do('power.acIn')] })
  const { begin, canvas, enableOrbit, input, hint, actions, pointer, stop } = leverInput(content, connected)
  try {
    begin()
    expect(input.isActive()).toBe(false)
    expect(canvas.setPointerCapture).not.toHaveBeenCalled()
    expect(enableOrbit).not.toHaveBeenCalled()
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toBe('先拔下电源线，再装拆机箱里的零件。')
    window.dispatchEvent(pointer('pointerup', 50, pressedY))
    expect(actions).toEqual([])
  } finally { stop() }
})

it('releases an active lever grip and its hold before connecting, ignoring late pointer samples', () => {
  const { begin, input, pointer, getBuild, dispatch, stop, enableOrbit } = leverInput()
  try {
    begin()
    window.dispatchEvent(pointer('pointermove', 50, pressedY))
    expect(input.isActive()).toBe(true)
    expect(deserializeState(content, serializeState(getBuild()))).toBeNull()
    const result = dispatch(m2Do('power.acIn'))
    expect(result.ok).toBe(true)
    expect(input.isActive()).toBe(false)
    expect(enableOrbit).toHaveBeenLastCalledWith(true)
    expect(deserializeState(content, serializeState(getBuild()))).toEqual(result.state)
    window.dispatchEvent(pointer('pointerup', 180, pressedY))
    expect(getBuild()).toBe(result.state)
  } finally { stop() }
})

it('ticks once per eighth-turn, throttles fast samples and stays silent against an end stop', () => {
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  const clock = vi.spyOn(performance, 'now').mockReturnValue(100)
  const s = screwInput()
  try {
    s.begin()
    s.move(-90) // Only clockwise travel is permitted here.
    s.move(0)
    s.move(30)
    expect(sound).not.toHaveBeenCalled()
    s.move(46)
    s.move(70)
    expect(sound.mock.calls).toEqual([['ratchet', expect.any(Number), 'live']])
    clock.mockReturnValue(159)
    s.move(91)
    expect(sound).toHaveBeenCalledTimes(1)
    clock.mockReturnValue(160)
    s.move(136)
    expect(sound).toHaveBeenCalledTimes(2)
    expect(sound.mock.calls.every(([, level]) => level! > 0 && level! < 1)).toBe(true)
  } finally { s.stop(); sound.mockRestore(); clock.mockRestore() }
})

it('plays denial only on release of a rule-blocked grip and retains the reason', () => {
  const sound = vi.spyOn(audio, 'playSound').mockImplementation(() => {})
  const s = leverInput(content, demoState(content, { base: 'complete', actions: [] }))
  try {
    s.begin()
    window.dispatchEvent(s.pointer('pointermove', 50, pressedY))
    expect(s.hint.textContent).toBe('先拆下散热器。')
    expect(sound).not.toHaveBeenCalled()
    window.dispatchEvent(s.pointer('pointerup', 50, pressedY))
    window.dispatchEvent(s.pointer('lostpointercapture', 50, pressedY))
    expect(sound.mock.calls).toEqual([['deny']])
  } finally { s.stop(); sound.mockRestore() }
})

it('keeps the SSD insertion sound when the release overshoots into a blocked tail press', () => {
  const build = demoState(content, { base: 's.m2Insert', actions: [put('m2ssd', 'mb.m2_1'), m2Do('m2.latch.close')] })
  const { input, pointer, actions } = inputHarness(content, build)
  const handle = new Object3D()
  handle.userData.name = 'HANDLE_ssd.body'
  handle.rotation.y = Math.PI / 2
  const part = content.parts.find(p => p.id === 'm2ssd')!
  const sound = vi.spyOn(audio, 'playSound'), stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(), down: pointer('pointerdown', 0, 0), build })
    const travel = input.heldAxis('m2.ssd.insert')!.lengthPx
    window.dispatchEvent(pointer('pointermove', travel + 1, 0))
    window.dispatchEvent(pointer('pointerup', travel + 13, 0))
    expect(actions).toEqual([m2Do('m2.ssd.insert')])
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['slide'])
  } finally { stop(); sound.mockRestore() }
})

it('denies a fresh turn at a fixed stop, then lets a completed turn overshoot the same stop quietly', () => {
  const definitions = { ...content, gestures: content.gestures.filter(stage => stage.handle === 'HANDLE_mbScrew.F') }
  const build = demoState(content, { base: 's.mbScrewsTighten', actions: turns('mbScrew.F', 1, 2) })
  const s = screwInput(false, build, definitions), sound = vi.spyOn(audio, 'playSound')
  try {
    s.begin()
    s.move(70)
    window.dispatchEvent(s.sample('pointerup', 70))
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['deny'])
    s.begin()
    for (const a of [-90, -180, -270, -360]) s.move(a)
    window.dispatchEvent(s.sample('pointerup', -360))
    sound.mockClear()
    s.begin()
    for (const a of [90, 180, 270, 400]) s.move(a)
    window.dispatchEvent(s.sample('pointerup', 410))
    const sounds = sound.mock.calls.map(([id]) => id)
    expect(sounds).toContain('tight')
    expect(sounds).not.toContain('deny')
  } finally { s.stop(); sound.mockRestore() }
})

it('does not deny an orbit after a rejected press, even when the pointer returns to its origin', () => {
  const s = leverInput(content, demoState(content, { base: 's.openLever', actions: [m2Do('power.acIn')] }))
  const sound = vi.spyOn(audio, 'playSound')
  try {
    s.begin()
    window.dispatchEvent(s.pointer('pointermove', 58, 50))
    window.dispatchEvent(s.pointer('pointerup', 50, 50))
    expect(sound).not.toHaveBeenCalled()
    s.begin()
    window.dispatchEvent(s.pointer('pointerup', 58, 50))
    expect(sound).not.toHaveBeenCalled()
    s.begin()
    window.dispatchEvent(s.pointer('pointerup', 50, 50))
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['deny'])
  } finally { s.stop(); sound.mockRestore() }
})

it('seats a GPU grabbed at its far corner by following the displayed grip arrow in perspective', async () => {
  const { screenAxis, gripPoint } = await import('./gesture-geometry')
  const build = demoState(content, { base: 's.gpuSeat', actions: [put('gpu', 'mb.pcie16_1')] })
  const camera = new PerspectiveCamera(45, 1, .002, 5)
  camera.position.set(0, .8, .11)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const { canvas, input, pointer, actions } = inputHarness(content, build, camera)
  const part = content.parts.find(p => p.id === 'gpu')!
  const handle = new Object3D()
  handle.userData.name = part.grips![0]
  const stage = content.gestures.find(s => s.action === 'gpu.push' && s.handle === handle.userData.name)!
  const guide = screenAxis(stage, handle, gripPoint(handle), camera, canvas)!
  const stop = input.listen()
  try {
    input.begin({ part, handle, local: new Vector3(.13, 0, .05), down: pointer('pointerdown', 500, 400), build })
    const distance = (guide.lengthPx + 4) * (stage.resistance ?? 1)
    window.dispatchEvent(pointer('pointermove', 500 + distance * guide.dir[0], 400 + distance * guide.dir[1]))
    expect(actions).toContainEqual(m2Do('gpu.push'))
  } finally { stop() }
})
