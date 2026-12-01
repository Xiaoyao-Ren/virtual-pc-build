// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { createAppStore } from '../app/store'
import { am5Content } from '../content/am5'
import { doAction } from '../content/am5/cooler'
import { m2Do, turnScrews } from '../content/am5/m2'
import { mini } from '../engine/__fixtures__/mini'
import { createInitialState } from '../engine/apply'
import { nextStep } from '../engine/guide'
import { completeState, demoState, stateForStep } from '../engine/presets'
import { stepGuidance } from '../scene/step-guidance'
import type { Content } from '../engine/types'
import { GuidePanel } from './GuidePanel'
import { StepList } from './StepList'

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})

function makeStore(content: Content = mini, state = createInitialState(content)) {
  return createAppStore(content, { state }, true)
}

it('shows the suggested step and its variant note', () => {
  const first = { ...mini.steps[0], variantNote: '此主板的扣具略有不同。' }
  render(<GuidePanel store={makeStore({ ...mini, steps: [first, ...mini.steps.slice(1)] })} />)
  expect(screen.getByRole('heading', { name: first.title })).toBeTruthy()
  expect(screen.getByText(first.body)).toBeTruthy()
  expect(screen.getByText(first.variantNote)).toBeTruthy()
})

it('updates mistake hints live and hides guidance without changing the build', async () => {
  const store = makeStore()
  const user = userEvent.setup()
  render(<GuidePanel store={store} />)
  expect(screen.queryByText('内存卡扣还没扣上')).toBeNull()
  act(() => { store.getState().dispatch({ type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 }) })
  expect(screen.getByText('内存卡扣还没扣上')).toBeTruthy()
  expect(screen.getByText('内存卡扣还没扣上').compareDocumentPosition(screen.getByText(mini.steps[0].body))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const build = store.getState().build
  await user.click(screen.getByLabelText('引导'))
  expect(screen.queryByText('内存卡扣还没扣上')).toBeNull()
  expect(screen.queryByText(mini.steps[0].body)).toBeNull()
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.getByRole('checkbox', { name: '引导', checked: false })).toBeTruthy()
  expect(screen.getByRole('navigation', { name: '步骤列表' })).toBeTruthy()
  expect(store.getState().build).toBe(build)
  await user.click(screen.getByLabelText('引导'))
  expect(screen.getByText('内存卡扣还没扣上')).toBeTruthy()
  act(() => { store.getState().dispatch({ type: 'do', action: 'mb.dimm.A2.latch' }) })
  expect(screen.queryByText('内存卡扣还没扣上')).toBeNull()
  await user.click(screen.getByLabelText('引导'))
  const steps = screen.getByRole('navigation', { name: '步骤列表' })
  await user.click(within(steps).getByRole('button', { name: /安装内存条/ }))
  expect(store.getState().build).toEqual(stateForStep(mini, 's.ram'))
})

it('qualifies uncertain hints', () => {
  const store = makeStore({ ...mini, mistakes: [{ ...mini.mistakes[0], certainty: 'hint' }] })
  store.getState().dispatch({ type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 })
  render(<GuidePanel store={store} />)
  expect(screen.getByText('内存卡扣还没扣上（具体以你的说明书为准）')).toBeTruthy()
})

it('explains how to reach the film after the cover has been refitted and tightened', () => {
  const build = demoState(am5Content, { base: 's.m2Film', actions: [m2Do('m2.heatsink.return'), ...turnScrews(1)] })
  render(<GuidePanel store={makeStore(am5Content, build)} />)
  expect(screen.getByRole('heading', { name: '揭掉散热片底面的导热垫保护膜' })).toBeTruthy()
  expect(screen.getByText(/如果散热片已经装回主板.*两端的螺丝完全拧松.*提起散热片.*揭膜/)).toBeTruthy()
})

it('keeps both the straight drag and the matching turn in the arrows and labels of a mixed step', () => {
  const id = 's.m2Loosen'
  const step = { ...am5Content.steps.find(step => step.id === id)!,
    solution: ['m2.screwA.to1', 'm2.screwA.to3', 'lever.press'].map(m2Do) }
  const content = { ...am5Content, steps: am5Content.steps.map(original => original.id === id ? step : original) }
  const build = demoState(content, { base: id, actions: [m2Do('m2.screwA.to2')] })
  expect(stepGuidance(content, build, step).arrows.map(({ stage }) => stage.id).sort())
    .toEqual(['lever.press', 'm2.screwA.to1.from2'])
  render(<GuidePanel store={makeStore(content, build)} />)
  const labels = within(screen.getByRole('list', { name: '分段操作' })).getAllByRole('listitem')
  expect(labels.map(item => item.textContent)).toEqual(['逆时针转圈拧松', '先往下压'])
})

it('jumps to the selected preset, marks completed steps, and updates the link', async () => {
  history.replaceState(null, '', '?guide=0&step=s.placeCpu')
  const store = makeStore()
  render(<StepList store={store} />)
  expect(screen.getAllByRole('button')).toHaveLength(mini.steps.length)
  await userEvent.setup().click(screen.getByRole('button', { name: '安装内存条' }))
  expect(store.getState().build).toEqual(stateForStep(mini, 's.ram'))
  expect(location.search).toBe('?guide=0&step=s.ram')
  expect(screen.getAllByRole('button', { name: /已完成/ })).toHaveLength(3)
})

it('shows the completion title instead of another instruction', () => {
  render(<GuidePanel store={makeStore(mini, completeState(mini))} />)
  expect(screen.getByRole('heading', { name: '这一段装完了' })).toBeTruthy()
  expect(screen.queryByText(mini.steps[0].body)).toBeNull()
})

it('lists the three opening gestures in solution order and updates with the guide', async () => {
  const store = makeStore(am5Content)
  render(<GuidePanel store={store} />)
  const labels = () => within(screen.getByRole('list', { name: '分段操作' }))
    .getAllByRole('listitem').map(item => item.textContent)
  expect(labels()).toEqual(['先往下压', '往外拨，脱开挂钩', '往上抬起'])
  await userEvent.setup().click(screen.getByLabelText('引导'))
  expect(screen.queryByRole('list', { name: '分段操作' })).toBeNull()
  await userEvent.setup().click(screen.getByLabelText('引导'))
  act(() => store.getState().jumpTo('s.ram'))
  expect(labels()).toEqual(['把卡扣往外掰开', '两手按住两头，整根往下压到底'])
  act(() => store.getState().jumpTo('s.placeCpu'))
  expect(screen.queryByRole('list', { name: '分段操作' })).toBeNull()
})

it('numbers the current assembly step and scrolls only the step list to its button', () => {
  const step = am5Content.steps[40]
  const store = makeStore(am5Content, stateForStep(am5Content, step.id))
  const bounds = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('.step-list')) return new DOMRect(0, 420, 250, 180)
    if (this.matches('.step-list button[aria-current=step]')) return new DOMRect(0, 1400, 200, 44)
    return new DOMRect()
  })
  try {
    render(<GuidePanel store={store} />)
    expect(screen.getByText('第 41 步 / 共 ' + am5Content.steps.length + ' 步')).toBeTruthy()
    const list = screen.getByRole('navigation', { name: '步骤列表' })
    expect(within(list).getByRole('button', { current: 'step' }).textContent).toContain(step.title)
    expect(within(list).getByRole('list').scrollTop).toBe(844)
    expect(screen.getByLabelText('装机引导').scrollTop).toBe(0)
  } finally { bounds.mockRestore() }
})

it('keeps AC disconnect below an external step and explains the lock on assembly steps', () => {
  const store = makeStore(am5Content, stateForStep(am5Content, 's.psuOn'))
  render(<GuidePanel store={store} />)
  const heading = screen.getByRole('heading', { name: '把电源背面的开关拨到 I' })
  const disconnect = within(screen.getByRole('group', { name: '通电保护' })).getByRole('button', { name: '拔下电源线' })
  expect(heading.compareDocumentPosition(disconnect) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const protection = within(screen.getByRole('group', { name: '通电保护' }))
  expect(protection.getByText(/先拔下电源线，再装拆/)).toBeTruthy()
  act(() => { store.getState().setGuide(false) })
  expect(protection.getByText(/先拔下电源线，再装拆/)).toBeTruthy()
  act(() => { store.getState().setGuide(true) })
  act(() => {
    store.getState().jumpTo('s.fpPwr')
    store.getState().dispatch({ type: 'do', action: 'power.acIn' })
  })
  expect(screen.getByText(/先拔下电源线，再装拆/)).toBeTruthy()
  expect(screen.queryByRole('heading', { name: /装机完成/ })).toBeNull()
})

it('reports completion after POST and the disconnected display after unplugging HDMI', () => {
  const store = makeStore(am5Content, stateForStep(am5Content, 's.pressPower'))
  render(<GuidePanel store={store} />)
  act(() => { store.getState().dispatch({ type: 'do', action: 'power.button' }) })
  expect(screen.getByText(/开机面板/)).toBeTruthy()
  act(() => { store.setState({ bootAttempt: null }) })
  expect(screen.getByRole('heading', { name: '装机完成，已通电' })).toBeTruthy()
  act(() => { store.getState().dispatch({ type: 'do', action: 'display.off' }) })
  expect(screen.getByRole('heading', { name: '已通电，显示器没有画面' })).toBeTruthy()
  expect(screen.getByText('显示线未接。')).toBeTruthy()
})

const boot = ['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction)

function faultBuild(id: string) {
  return demoState(am5Content, am5Content.postRules.find(rule => rule.id === id)!.demo)
}

it('reports a running PC with no image if HDMI was never connected or uses the board output', () => {
  const build = demoState(am5Content, { base: 's.hdmi', actions: boot.slice(1) })
  const store = makeStore(am5Content, build)
  render(<GuidePanel store={store} />)
  expect(screen.getByRole('heading', { name: '已通电，显示器没有画面' })).toBeTruthy()
  expect(screen.getByText('显示线未接。')).toBeTruthy()
  act(() => { store.getState().dispatch(doAction('display.toBoard')) })
  expect(screen.getByRole('heading', { name: '已通电，显示器没有画面' })).toBeTruthy()
  expect(screen.getByText(/固件设置可以改变。把 HDMI 线移到显卡挡板/)).toBeTruthy()
  act(() => { store.getState().dispatch(doAction('display.toGpu')) })
  expect(screen.getByRole('heading', { name: '装机完成，已通电' })).toBeTruthy()
})

it.each(['s.rearFanPlug', 's.glassOn', 'post.m2Absent', 'post.coolerSprings', 'post.cpuFanEmpty'])(
  'names the pending assembly step when reaching BIOS from %s', async id => {
    const build = id.startsWith('post.') ? faultBuild(id) : demoState(am5Content, { base: id, actions: boot })
    render(<GuidePanel store={makeStore(am5Content, build)} />)
    if (id === 'post.cpuFanEmpty') {
      expect(screen.getByRole('heading', { name: '没有正常启动，按下面的诊断排错' })).toBeTruthy()
      await userEvent.click(screen.getByRole('button', { name: '按 F1' }))
    }
    expect(screen.getByRole('heading', { name: '已进入 BIOS' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: '装机完成，已通电' })).toBeNull()
    const pending = nextStep(am5Content, build)!
    expect(screen.getByText(text => text.includes('先拔下电源线') && text.includes(pending.title), { selector: 'p' })).toBeTruthy()
  })

it('points to remaining POST warnings when all the steps are done', () => {
  const build = faultBuild('post.coolerTowerReversed')
  expect(nextStep(am5Content, build)).toBeNull()
  render(<GuidePanel store={makeStore(am5Content, build)} />)
  expect(screen.getByRole('heading', { name: '已进入 BIOS' })).toBeTruthy()
  expect(screen.getByText(/还有提示，见下面的诊断/)).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '装机完成，已通电' })).toBeNull()
})

it('keeps the assembly instruction above diagnostics after an accidental press', () => {
  const build = demoState(am5Content, { base: 's.rearFanPlug', actions: [doAction('power.button')] })
  render(<GuidePanel store={makeStore(am5Content, build)} />)
  expect(screen.getByRole('heading', { name: nextStep(am5Content, build)!.title })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '按开机键没有反应' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '没有正常启动，按下面的诊断排错' })).toBeNull()
})

it('directs a powered PC with a fatal POST result to diagnostics', () => {
  render(<GuidePanel store={makeStore(am5Content, faultBuild('post.noRam'))} />)
  expect(screen.getByRole('heading', { name: '没有正常启动，按下面的诊断排错' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '自检停在内存' })).toBeTruthy()
})

it('reports a failed press when the guide is waiting at the power button', () => {
  const pressPower = am5Content.steps.find(step => step.id === 's.pressPower')!
  const content = { ...am5Content, steps: [pressPower] }
  const build = faultBuild('post.no24')
  expect(build.flags['power.on']).toBe(false)
  render(<GuidePanel store={makeStore(content, build)} />)
  expect(screen.getByRole('heading', { name: '没有正常启动，按下面的诊断排错' })).toBeTruthy()
})

it('skips the rear fan as a group and reports completion after booting the original two-fan case', async () => {
  const store = makeStore(am5Content, stateForStep(am5Content, 's.rearFan'))
  render(<GuidePanel store={store} />)
  await userEvent.setup().click(screen.getByRole('button', { name: '跳过，保留原配后位' }))
  expect(screen.getAllByRole('button', { name: /已跳过/ })).toHaveLength(3)
  act(() => {
    const closing = am5Content.steps.findIndex(s => s.id === 's.glassOn')
    for (const s of am5Content.steps.slice(closing)) {
      for (const action of s.solution) expect(store.getState().dispatch(action).ok).toBe(true)
    }
    store.setState({ bootAttempt: null })
  })
  expect(screen.getByRole('heading', { name: '装机完成，已通电' })).toBeTruthy()
  act(() => { store.getState().jumpTo('s.rearFanScrews') })
  expect(screen.queryByRole('button', { name: /跳过，保留/ })).toBeNull()
})
