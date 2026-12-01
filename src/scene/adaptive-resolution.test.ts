// @vitest-environment jsdom
import { createElement } from 'react'
import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AdaptiveResolution } from './AdaptiveResolution'

interface FrameView {
  gl: { render: () => void }
  scene: object
  camera: object
}
let frame: (view: FrameView) => void
vi.mock('@react-three/fiber', () => ({
  useFrame: (callback: typeof frame, priority: number) => {
    expect(priority).toBe(1)
    frame = callback
  },
}))
afterEach(() => vi.restoreAllMocks())

function workbench() {
  let now = 0
  let cost = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const drawScene = vi.fn(() => { now += cost })
  const view = { gl: { render: drawScene }, scene: {}, camera: {} }
  const setLow = vi.fn()
  const monitor = (low: boolean) => createElement(AdaptiveResolution, { low, setLow })
  const { rerender } = render(monitor(false))
  function draw(costMs: number, gapMs: number) {
    now += gapMs
    cost = costMs
    frame(view)
  }
  return { draw, drawScene, setLow, applyLowDpr: () => rerender(monitor(true)) }
}

it.each([25, 50, 100])('keeps full DPR for cheap input-driven frames spaced %i ms apart', interval => {
  const { draw, drawScene, setLow } = workbench()
  for (let i = 0; i < 240; i++) draw(2, interval - 2)
  expect(drawScene).toHaveBeenCalledTimes(240)
  expect(setLow).not.toHaveBeenCalled()
})

it('lowers DPR for sustained expensive draws and restores it with sustained headroom', () => {
  const { draw, setLow, applyLowDpr } = workbench()
  for (let i = 0; i < 60; i++) draw(22, 3)
  expect(setLow.mock.calls).toEqual([[true]])
  applyLowDpr()
  for (let i = 0; i < 60; i++) draw(14, 3)
  expect(setLow.mock.calls).toEqual([[true]])
  for (let i = 0; i < 60; i++) draw(4, 21)
  expect(setLow.mock.calls).toEqual([[true], [false]])
})

it('ignores isolated stalls and discards partial samples across an idle period', () => {
  const { draw, setLow } = workbench()
  for (let i = 0; i < 60; i++) draw(i % 10 === 0 ? 50 : 3, 2)
  for (let i = 0; i < 30; i++) draw(22, 2)
  draw(22, 1200)
  for (let i = 0; i < 29; i++) draw(22, 2)
  expect(setLow).not.toHaveBeenCalled()
})
