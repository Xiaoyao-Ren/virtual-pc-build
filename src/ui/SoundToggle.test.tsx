// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  vi.resetModules()
})

it('reads a muted preference and saves both toggle states', async () => {
  localStorage.setItem('vpc.sound', 'off')
  const { SoundToggle } = await import('./SoundToggle')
  const { isSoundEnabled } = await import('../scene/sound')
  const user = userEvent.setup()
  render(<SoundToggle />)
  await user.click(screen.getByRole('button', { name: '声音：关', pressed: false }))
  expect(localStorage.getItem('vpc.sound')).toBe('on')
  expect(isSoundEnabled()).toBe(true)
  await user.click(screen.getByRole('button', { name: '声音：开', pressed: true }))
  expect(localStorage.getItem('vpc.sound')).toBe('off')
  expect(isSoundEnabled()).toBe(false)
})

it('defaults to on and still toggles when storage access throws', async () => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError') })
  const { SoundToggle } = await import('./SoundToggle')
  render(<SoundToggle />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: '声音：开' }))
  await user.click(screen.getByRole('button', { name: '声音：关' }))
  expect(screen.getByRole('button', { name: '声音：开', pressed: true })).toBeTruthy()
})
