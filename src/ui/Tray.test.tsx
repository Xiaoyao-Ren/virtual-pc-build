// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createAppStore } from '../app/store'
import { am5Content } from '../content/am5'
import { put, turns } from '../content/am5/cooler'
import { tether } from '../engine/__fixtures__/tether'
import { createInitialState } from '../engine/apply'
import * as audio from '../scene/sound'
import { Tray } from './Tray'

vi.mock('../scene/model-cache', () => ({ useModel: () => ({}) }))

afterEach(cleanup)

it('keeps an unplugged tether on its host throughout install and removal', () => {
  const store = createAppStore(tether, { state: createInitialState(tether) }, true)
  render(<Tray store={store} />)
  expect(screen.getByRole('button', { name: '测试宿主' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: '测试插头' })).toBeNull()
  act(() => {
    const { dispatch } = store.getState()
    dispatch({ type: 'place', part: 'host', slot: 'mount', rotation: 0 })
    dispatch({ type: 'place', part: 'plug', slot: 'h1', rotation: 0 })
    dispatch({ type: 'remove', part: 'plug' })
  })
  expect(screen.queryByRole('button', { name: '测试宿主' })).toBeNull()
  expect(screen.queryByRole('button', { name: '测试插头' })).toBeNull()
})

it('groups identical available posts, dragging the first one in parts order', () => {
  const store = createAppStore(am5Content, { state: createInitialState(am5Content) }, true)
  const { drag } = store.getState()
  render(<Tray store={store} />)
  expect(screen.getByRole('button', { name: '螺丝柱' })).toBeTruthy()
  const { dispatch } = store.getState()
  act(() => {
    store.getState().jumpTo('s.boardIntoCase')
    for (const h of ['F', 'H']) {
      turns('case.hole.' + h, 2, 1, 0).forEach(action => dispatch(action))
      dispatch({ type: 'remove', part: 'standoff.' + h })
    }
  })
  const group = screen.getByRole('button', { name: '螺丝柱 ×2' })
  expect(screen.queryByRole('button', { name: '螺丝柱' })).toBeNull()
  expect(screen.getByRole('button', { name: '中央定位柱 H' })).toBeTruthy()
  group.setPointerCapture = vi.fn()
  fireEvent.pointerDown(group, { isPrimary: true, button: 0, pointerId: 3 })
  expect(drag.getState().active?.part.id).toBe('standoff.F')
  act(() => {
    drag.getState().end()
    dispatch(put('standoff.F', 'case.hole.B'))
  })
  expect(screen.queryByRole('button', { name: '螺丝柱 ×2' })).toBeNull()
  expect(screen.getByRole('button', { name: '螺丝柱' })).toBeTruthy()
})

it('keeps different kinds with the same name in separate buttons', () => {
  const host = tether.parts.find(p => p.id === 'host')!
  const content = { ...tether, parts: [...tether.parts, { ...host, id: 'other', kind: 'other' }] }
  const store = createAppStore(content, { state: createInitialState(content) }, true)
  render(<Tray store={store} />)
  expect(screen.getAllByRole('button', { name: host.name })).toHaveLength(2)
})

it('scrolls to the current part and marks it for assistive technology without adding visible copy', () => {
  const store = createAppStore(am5Content, { state: createInitialState(am5Content) }, true)
  store.getState().jumpTo('s.gpuSeat')
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  try {
    render(<Tray store={store} />)
    const button = screen.getByRole('button', { name: am5Content.parts.find(p => p.id === 'gpu')!.name, current: 'step' })
    expect(button.dataset.part).toBe('gpu')
    expect(screen.queryByText('拿这个')).toBeNull()
    expect(button.getAttribute('aria-current')).toBe('step')
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
    act(() => store.getState().setGuide(false))
    expect(button.hasAttribute('aria-current')).toBe(false)
  } finally { Reflect.deleteProperty(Element.prototype, 'scrollIntoView') }
})

it('ignores a tray press after the screw set was placed but before the tray rerenders', () => {
  const store = createAppStore(am5Content, { state: createInitialState(am5Content) }, true)
  store.getState().jumpTo('s.rearFanScrews')
  render(<Tray store={store} />)
  const button = screen.getByRole('button', { current: 'step' })
  button.setPointerCapture = vi.fn()
  act(() => {
    expect(store.getState().dispatch(put('rearFanScrews', 'case.rearFan.screws')).ok).toBe(true)
    fireEvent.pointerDown(button, { isPrimary: true, button: 0, pointerId: 3 })
    expect(store.getState().drag.getState().active).toBeNull()
    expect(button.setPointerCapture).not.toHaveBeenCalled()
  })
})

it('plays a single refusal for a tray press while AC power locks assembly', () => {
  const store = createAppStore(am5Content, { state: createInitialState(am5Content) }, false)
  store.getState().dispatch({ type: 'do', action: 'power.acIn' })
  render(<Tray store={store} />)
  const cpu = screen.getByRole('button', { name: 'AM5 处理器' })
  const sound = vi.spyOn(audio, 'playSound')
  try {
    fireEvent.pointerDown(cpu, { isPrimary: true, button: 0, pointerId: 3 })
    fireEvent.pointerUp(cpu, { isPrimary: true, button: 0, pointerId: 3 })
    expect(store.getState().notice).toContain('先拔下电源线')
    expect(store.getState().drag.getState().active).toBeNull()
    expect(sound.mock.calls.map(([id]) => id)).toEqual(['deny'])
  } finally { sound.mockRestore() }
})

it('reports the lock once when connecting AC interrupts an active tray drag', () => {
  const store = createAppStore(am5Content, { state: createInitialState(am5Content) }, false)
  const { drag, dispatch } = store.getState()
  const part = am5Content.parts.find(p => p.id === 'cpu')!
  expect(drag.getState().begin(part, new PointerEvent('pointerdown', { isPrimary: true, button: 0 }))).toBe(true)
  const sound = vi.spyOn(audio, 'playSound')
  try {
    expect(dispatch({ type: 'do', action: 'power.acIn' }).ok).toBe(true)
    expect(drag.getState().active).toBeNull()
    expect(store.getState().notice).toContain('先拔下电源线')
    expect(sound.mock.calls.filter(([id]) => id === 'deny')).toHaveLength(1)
  } finally { sound.mockRestore() }
})
