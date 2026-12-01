// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { am5Content } from '../content/am5'
import { mini } from '../engine/__fixtures__/mini'
import { demoState } from '../engine/presets'
import { deserializeState } from '../engine/serialize'
import type { Content } from '../engine/types'
import { DebugPage } from './DebugPage'

afterEach(cleanup)

it('renders each rule in content order with its result and replayable state', () => {
  render(<DebugPage content={mini} />)
  const rows = screen.getAllByRole('row').slice(1)
  const rules = [...mini.mistakes, ...mini.postRules]
  expect(rows).toHaveLength(rules.length)
  for (const [index, rule] of rules.entries()) {
    const row = within(rows[index])
    expect(row.getByText(rule.id)).toBeTruthy()
    expect(row.getByText('通过')).toBeTruthy()
    expect(row.getByText('test').closest('a')).toBeNull()
    const href = row.getByRole('link').getAttribute('href')!
    expect(href).toMatch(/^\?state=/)
    expect(deserializeState(mini, href.slice(7))).toEqual(demoState(mini, rule.demo))
  }
})

it('keeps the remaining rows usable when one demo action is blocked', () => {
  const content: Content = { ...mini, mistakes: [{ ...mini.mistakes[0], demo: {
    base: 'initial', actions: [{ type: 'do', action: 'mb.dimm.A2.latch' }],
  } }] }
  render(<DebugPage content={content} />)
  const row = within(screen.getByRole('row', { name: /ram\.unlatched\.A2/ }))
  expect(row.getByText('未触发')).toBeTruthy()
  expect(row.getByText(/先装入内存条/)).toBeTruthy()
  expect(row.queryByRole('link')).toBeNull()
  expect(screen.getAllByText('通过')).toHaveLength(mini.postRules.length)
})

it('links a known source and reports a lower-priority fatal rule as not triggered', () => {
  const source = { id: 'test', title: '主板说明书', url: 'https://example.org/manual', accessed: '2026-11-24' }
  const content: Content = { ...mini, sources: [source], postRules: mini.postRules.map(rule =>
    rule.id === 'noRam' ? { ...rule, demo: { base: 'initial', actions: [] } } : rule) }
  render(<DebugPage content={content} />)
  const row = within(screen.getByRole('row', { name: /noRam/ }))
  expect(row.getByText('未触发')).toBeTruthy()
  expect(row.getByText('声明结果：no-post')).toBeTruthy()
  expect(row.getByText('声明指示灯：DRAM')).toBeTruthy()
  expect(row.getByText('阶段：CPU')).toBeTruthy()
  expect(row.getByText('指示灯：CPU')).toBeTruthy()
  expect(row.getByRole('link', { name: source.title }).getAttribute('href')).toBe(source.url)
  expect(row.getByRole('link', { name: '打开演示' }).getAttribute('href')).toMatch(/^\?state=/)
})

it('shows the computed result and a shareable attempted boot for every AM5 POST rule', ({ onTestFinished }) => {
  const errors = vi.spyOn(console, 'error')
  onTestFinished(() => errors.mockRestore())
  const { container } = render(<DebugPage content={am5Content} />)
  expect(errors).not.toHaveBeenCalled()
  const rows = Array.from(container.querySelectorAll<HTMLTableRowElement>('tbody tr')).slice(am5Content.mistakes.length)
  expect(rows).toHaveLength(am5Content.postRules.length)
  for (const [i, row] of rows.entries()) {
    expect(within(row).getByText('通过'), am5Content.postRules[i].id).toBeTruthy()
  }
  const noAc = within(rows[am5Content.postRules.findIndex(rule => rule.id === 'post.noAc')])
  expect(noAc.getByText('阶段：power')).toBeTruthy()
  expect(noAc.getByText('指示灯：—')).toBeTruthy()
  expect(noAc.getByText('画面：no-signal')).toBeTruthy()
  expect(noAc.getByText('主机没有获得启动所需的电源。')).toBeTruthy()
  const href = noAc.getByRole('link', { name: '打开演示' }).getAttribute('href')!
  expect(deserializeState(am5Content, href.slice(7))?.flags).toMatchObject({ 'power.attempt': true, 'power.on': false })
})

it('leaves an undeclared fatal stage and lamp unspecified', () => {
  const rule = { ...mini.postRules[0], led: undefined }
  render(<DebugPage content={{ ...mini, postRules: [rule] }} />)
  const row = within(screen.getByRole('row', { name: /noCpu/ }))
  expect(row.getByText('阶段：未注明')).toBeTruthy()
  expect(row.getByText('指示灯：—')).toBeTruthy()
})
