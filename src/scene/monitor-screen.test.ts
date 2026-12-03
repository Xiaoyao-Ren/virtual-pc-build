import { expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { completeState } from '../engine/presets'
import { drawMonitorScreen, monitorImage } from './monitor-screen'

it('paints black, the monitor OSD and the two firmware lines', () => {
  const fillText = vi.fn()
  const ctx = { fillRect: vi.fn(), fillText, canvas: { width: 1280, height: 720 } } as unknown as CanvasRenderingContext2D
  const state = completeState(content)
  const text = () => fillText.mock.calls.map(call => call[0])
  drawMonitorScreen(ctx, monitorImage('none', state, content.bios))
  expect(text()).toEqual([])
  drawMonitorScreen(ctx, monitorImage('no-signal', state, content.bios))
  expect(text()).toEqual(['无信号'])
  fillText.mockClear()
  drawMonitorScreen(ctx, monitorImage('fan-error', state, content.bios))
  expect(text().slice(-2)).toEqual(['CPU Fan speed detection error!', 'Press F1 to Run SETUP'])
})

it('draws EZ Mode using seated DIMMs, connected storage and a single connection row per board header', () => {
  const state = completeState(content)
  delete state.placements.ram2
  state.placements.coolerFanPlug.slot = 'mb.fan.AIO_PUMP'
  const fillText = vi.fn()
  const ctx = { fillRect: vi.fn(), fillText, canvas: { width: 1280, height: 720 } } as unknown as CanvasRenderingContext2D
  drawMonitorScreen(ctx, monitorImage('bios', state, content.bios))
  const lines = fillText.mock.calls.map(([text]) => String(text))
  const result = lines.join('\n')
  for (const field of ['EZ Mode', 'TUF GAMING B650-PLUS WIFI', '7700X', 'DRAM Status', '本次速率 4800 MT/s', 'A2   16 GB', 'B2   N/A',
    'Storage Information', 'Lexar NM790 1 TB', 'Boot Priority', '主板丝印', 'CPU_FAN   未接', 'AIO_PUMP', '教学简图', '—']) expect(result).toContain(field)
  expect(result).toMatch(/Memory.*16 GB/)
  expect(result).not.toContain('32 GB')
  expect(lines.filter(line => line.startsWith('CHA_FAN2'))).toHaveLength(1)
  expect(lines.find(line => line.startsWith('CHA_FAN2'))).toContain('已接')
  expect(result).not.toMatch(/Windows Boot Manager/)
  delete state.placements.m2ssd
  fillText.mockClear()
  drawMonitorScreen(ctx, monitorImage('bios', state, content.bios))
  expect(fillText.mock.calls.flat().join(' ')).not.toContain('NM790')
})

it('reads the selected processor, board, memory capacity and each connected drive from the build definition', () => {
  const state = completeState(content)
  const bios = { ...content.bios!, board: 'Board B', cpu: 'Processor B',
    memory: { ...content.bios!.memory, moduleGB: 32, speedMTs: 5600 },
    storage: [
      ...content.bios!.storage,
      { label: 'SATA_1', model: 'SATA SSD', detected: { all: [{ occupied: 'sata.data' }, { occupied: 'sata.power' }] } },
    ] }
  state.placements.dataCable = { slot: 'sata.data', rotation: 0 }
  const image = () => monitorImage('bios', state, bios)
  expect(image()).toMatchObject({ board: 'Board B', cpu: 'Processor B', memory: '64 GB', speed: 5600,
    storage: [{ model: 'Lexar NM790 1 TB' }, { label: 'SATA_1', model: 'N/A' }] })
  state.placements.powerCable = { slot: 'sata.power', rotation: 0 }
  expect(image()).toMatchObject({ storage: [{ model: 'Lexar NM790 1 TB' }, { model: 'SATA SSD' }] })
})

it.each([['ddr5', 16], ['fury32', 16], ['fury64', 32]] as const)('draws the current speed and both installed %s DIMMs', async (memory, gb) => {
  const { buildContent } = await import('../content/builds')
  const { defaultSelection } = await import('../content/catalog')
  const c = buildContent({ ...defaultSelection, memory })
  const fillText = vi.fn()
  drawMonitorScreen({ fillRect: vi.fn(), fillText } as unknown as CanvasRenderingContext2D, monitorImage('bios', completeState(c), c.bios))
  expect(fillText.mock.calls.map(([value]) => value)).toEqual(expect.arrayContaining(['本次速率 4800 MT/s', 'A2   ' + gb + ' GB', 'B2   ' + gb + ' GB']))
})
