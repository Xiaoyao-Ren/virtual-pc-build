// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { resolveStartState } from './app/start'
import { createAppStore } from './app/store'
import { readUrlParams } from './app/url'
import { am5Content as c } from './content/am5'
import { doAction } from './content/am5/cooler'
import { nextStep } from './engine/guide'
import { completeState, demoState, stateForStep } from './engine/presets'
import { deserializeState, serializeState } from './engine/serialize'
import type { DragStore } from './scene/drag'
import type { SceneProps } from './scene/Workbench'
import type { StepDef } from './engine/types'

const renders = vi.fn()
let drag: DragStore
let getGuidance: NonNullable<SceneProps['getGuidance']>
vi.mock('./scene/Workbench', () => ({
  Workbench(props: SceneProps & { step?: StepDef | null; drag: DragStore }) {
    renders()
    drag = props.drag
    getGuidance = props.getGuidance!
    return <output aria-label="场景引导">{props.step?.id}</output>
  },
}))
vi.mock('./scene/model-cache', () => ({ useModel: () => ({}) }))

afterEach(() => { cleanup(); history.replaceState(null, '', '/') })
const lockReason = '先拔下电源线，再装拆机箱里的零件。'

it('reads turn guidance from the committed store between placement and the next scene render', () => {
  const store = createAppStore(c, { state: stateForStep(c, 's.rearFanScrews') }, true)
  render(<App store={store} />)
  const read = getGuidance
  expect(read().arrows).toHaveLength(0)
  act(() => {
    expect(store.getState().dispatch({ type: 'place', part: 'rearFanScrews', slot: 'case.rearFan.screws', rotation: 0 }).ok).toBe(true)
    expect(read().arrows.map(a => a.stage.part)).toContain('rearFanScrews')
    store.getState().setGuide(false)
    expect(read().arrows).toHaveLength(0)
  })
})

it('keeps the power repair visible after connecting AC until the rocker is switched on', () => {
  const rule = c.postRules.find(rule => rule.id === 'post.noAc')!
  const store = createAppStore(c, { state: demoState(c, rule.demo) }, false)
  render(<App store={store} />)
  act(() => { store.getState().repair(rule.id) })
  act(() => { store.getState().dispatch(doAction('power.acIn')) })
  expect(screen.getByLabelText('场景引导').textContent).toBe(rule.id)
  expect(screen.getByRole('heading', { name: rule.message })).toBeTruthy()
  act(() => { store.getState().dispatch(doAction('power.switchOn')) })
  expect(screen.queryByRole('heading', { name: rule.message })).toBeNull()
})

it('ends a pickup and hold before AC, then rejects both ordinary parts and tools at pointer-down', async () => {
  const state = stateForStep(c, 's.openLever')
  const store = createAppStore(c, { state }, true)
  render(<App store={store} />)
  const { dispatch } = store.getState()
  const buttons = ['cpu', 'pasteTube'].map(id => screen.getByRole('button', { name: c.parts.find(p => p.id === id)!.name }))
  const press = (button: HTMLElement) => fireEvent.pointerDown(button, { isPrimary: true, button: 0, pointerId: 2 })
  for (const button of buttons) button.setPointerCapture = vi.fn()
  buttons[0].hasPointerCapture = vi.fn(() => true)
  buttons[0].releasePointerCapture = vi.fn()
  press(buttons[0])
  expect(drag.getState().active?.part.id).toBe('cpu')
  act(() => { dispatch(doAction('lever.press')) })
  const onPower = vi.fn()
  const stop = store.subscribe(({ build }) => { if (build.flags['power.ac']) onPower(drag.getState().active) })
  const summary = screen.getByText('辅助操作', { selector: 'summary' })
  fireEvent.click(summary)
  const connect = within(summary.closest('details')!).getByRole<HTMLButtonElement>('button', { name: '接上电源线' })
  expect(connect.getAttribute('aria-disabled')).toBe('false')
  fireEvent.click(connect)
  fireEvent.click(summary)
  stop()
  expect(onPower).toHaveBeenCalledWith(null)
  expect(buttons[0].releasePointerCapture).toHaveBeenCalledWith(2)
  const powered = store.getState().build
  expect(deserializeState(c, serializeState(powered))).toEqual(powered)
  expect(screen.getByLabelText('场景引导').textContent).toBe('')
  expect(screen.queryByText(nextStep(c, powered)!.body)).toBeNull()
  expect(within(screen.getByRole('complementary', { name: '装机引导' })).getByText(lockReason)).toBeTruthy()
  const renderCount = renders.mock.calls.length
  for (const button of buttons) {
    vi.mocked(button.setPointerCapture).mockClear()
    press(button)
    expect(drag.getState().active).toBeNull()
    expect(button.setPointerCapture).not.toHaveBeenCalled()
    expect(store.getState().notice).toBe(lockReason)
  }
  expect(renders).toHaveBeenCalledTimes(renderCount)
  await userEvent.click(screen.getByRole('button', { name: /旋转/ }))
  expect(drag.getState().rotation).toBe(0)
  await userEvent.click(screen.getByRole('checkbox', { name: '引导' }))
  const protection = within(screen.getByRole('group', { name: '通电保护' }))
  await userEvent.click(protection.getByRole('button', { name: '拔下电源线' }))
  press(buttons[1])
  expect(drag.getState().active?.part.id).toBe('pasteTube')
})

it('focuses the selected fault on the current build and reloads that repair from a stale shared URL', async () => {
  const state = demoState(c, { base: 's.glassOn', actions: [
    { type: 'remove', part: 'fpUsb3' }, { type: 'remove', part: 'fpHda' },
    ...['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction),
  ] })
  history.replaceState(null, '', '?guide=0&perf=1&step=s.ram&state=' + serializeState(completeState(c)))
  const store = createAppStore(c, { state }, false)
  render(<App store={store} />)
  act(() => { store.getState().repair('post.frontAudio') })
  const build = store.getState().build
  expect(build).toEqual({ ...state, flags: { ...state.flags, 'power.ac': false, 'power.switch': false, 'power.on': false, 'power.attempt': false } })
  expect(store.getState().guideOn).toBe(true)
  expect(screen.getByLabelText('场景引导').textContent).toBe('s.fpHda')
  expect(screen.getByRole('heading', { name: c.steps.find(s => s.id === 's.fpHda')!.title })).toBeTruthy()
  const reload = () => resolveStartState(c, readUrlParams(location.search))
  const params = readUrlParams(location.search)
  expect(params.guide).toBe(true)
  expect(new URLSearchParams(location.search).get('perf')).toBe('1')
  expect(reload().state).toEqual(build)
  cleanup()
  const reopened = createAppStore(c, reload(), params.guide)
  render(<App store={reopened} />)
  expect(screen.getByLabelText('场景引导').textContent).toBe('s.fpHda')
  act(() => { reopened.getState().dispatch({ type: 'place', part: 'fpHda', slot: 'mb.aafp', rotation: 0 }) })
  expect(reload().state).toEqual(reopened.getState().build)
  expect(screen.getByLabelText('场景引导').textContent).toBe('s.fpUsb3')
  const list = screen.getByRole('navigation', { name: '步骤列表' })
  expect(within(list).getByText('步骤列表')).toBeTruthy()
  await userEvent.click(within(list).getByRole('button', { name: /对准豁口和三角/ }))
  expect(reload().state).toEqual(stateForStep(c, 's.placeCpu'))
  expect(reopened.getState().build).toEqual(reload().state)
})

it('opens the native explanation dialog and returns focus to its trigger on close', async () => {
  const store = createAppStore(c, { state: stateForStep(c, 's.openLever') }, true)
  const { container } = render(<App store={store} />)
  const dialog = container.querySelector('dialog')!
  // jsdom does not implement the native dialog methods or modal focus handling.
  dialog.showModal = vi.fn(() => { dialog.open = true })
  dialog.close = vi.fn(() => { dialog.open = false; dialog.dispatchEvent(new Event('close')) })
  const user = userEvent.setup()
  const open = screen.getByRole('button', { name: '说明' })
  await user.click(open)
  expect(screen.getByRole('dialog', { name: '装机台说明' })).toBe(dialog)
  expect(dialog.textContent).toContain('没有经过人工审核')
  await user.click(within(dialog).getByRole('button', { name: '关闭' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(open)
})
