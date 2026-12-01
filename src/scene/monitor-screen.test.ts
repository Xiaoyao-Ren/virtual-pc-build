import { expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { completeState } from '../engine/presets'
import { drawMonitorScreen, monitorImage } from './monitor-screen'

it('paints black, the monitor OSD and the two firmware lines', () => {
  const fillText = vi.fn()
  const ctx = { fillRect: vi.fn(), fillText, canvas: { width: 1280, height: 720 } } as unknown as CanvasRenderingContext2D
  const state = completeState(content)
  const text = () => fillText.mock.calls.map(call => call[0])
  drawMonitorScreen(ctx, monitorImage('none', state))
  expect(text()).toEqual([])
  drawMonitorScreen(ctx, monitorImage('no-signal', state))
  expect(text()).toEqual(['无信号'])
  fillText.mockClear()
  drawMonitorScreen(ctx, monitorImage('fan-error', state))
  expect(text().slice(-2)).toEqual(['CPU Fan speed detection error!', 'Press F1 to Run SETUP'])
})

it('draws EZ Mode using seated DIMMs, connected storage and a single connection row per board header', () => {
  const state = completeState(content)
  delete state.placements.ram2
  state.placements.coolerFanPlug.slot = 'mb.fan.AIO_PUMP'
  const fillText = vi.fn()
  const ctx = { fillRect: vi.fn(), fillText, canvas: { width: 1280, height: 720 } } as unknown as CanvasRenderingContext2D
  drawMonitorScreen(ctx, monitorImage('bios', state))
  const lines = fillText.mock.calls.map(([text]) => String(text))
  const result = lines.join('\n')
  for (const field of ['EZ Mode', 'TUF GAMING B650-PLUS WIFI', '7700X', 'DRAM Status', '标称 4800 MT/s', 'A2   16 GB', 'B2   N/A',
    'Storage Information', 'Lexar NM790 1 TB', 'Boot Priority', '主板丝印', 'CPU_FAN   未接', 'AIO_PUMP', '教学简图', '—']) expect(result).toContain(field)
  expect(result).toMatch(/Memory.*16 GB/)
  expect(result).not.toContain('32 GB')
  expect(lines.filter(line => line.startsWith('CHA_FAN2'))).toHaveLength(1)
  expect(lines.find(line => line.startsWith('CHA_FAN2'))).toContain('已接')
  expect(result).not.toMatch(/Windows Boot Manager/)
  delete state.placements.m2ssd
  fillText.mockClear()
  drawMonitorScreen(ctx, monitorImage('bios', state))
  expect(fillText.mock.calls.flat().join(' ')).not.toContain('NM790')
})
