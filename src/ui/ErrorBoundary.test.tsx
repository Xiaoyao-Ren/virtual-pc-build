// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function BrokenPage(): never {
  throw new Error('render failed')
}

it('replaces a failed page with an alert and restarts at the current pathname', async () => {
  const assign = vi.fn()
  vi.stubGlobal('location', Object.assign(new URL('https://example.org/bench/?debug=1#socket'), { assign }))
  const page = render(<ErrorBoundary><p>装机台</p></ErrorBoundary>, { onCaughtError: () => {} })
  expect(screen.getByText('装机台')).toBeTruthy()

  page.rerender(<ErrorBoundary><BrokenPage /></ErrorBoundary>)
  const alert = within(screen.getByRole('alert'))
  expect(alert.getByText('页面出错了，当前进度无法继续显示。')).toBeTruthy()
  await userEvent.setup().click(alert.getByRole('button', { name: '从头开始' }))
  expect(assign).toHaveBeenCalledExactlyOnceWith('/bench/')
})
