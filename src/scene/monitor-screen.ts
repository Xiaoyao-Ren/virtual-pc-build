import { evalCond } from '../engine/cond'
import type { BiosDef, BuildState, PostScreen } from '../engine/types'

export const fanErrorLines = [
  'CPU Fan speed detection error!',
  'Press F1 to Run SETUP',
] as const

export const screenWidth = 1280, screenHeight = 720

export function firmwareDrives(bios: BiosDef | undefined, build: BuildState) {
  return bios?.storage.map(drive => ({
    label: drive.ports?.find(port => evalCond(port.detected, build))?.label ?? drive.label,
    model: drive.model, detected: evalCond(drive.detected, build),
  })) ?? []
}

export function monitorImage(screen: PostScreen, build: BuildState, bios: BiosDef | undefined) {
  if (screen === 'none') return { screen } as const
  if (screen === 'no-signal') return { screen } as const
  const dimms = bios?.memory.slots.map(({ label, detected }) => ({
    label, gb: evalCond(detected, build) ? bios.memory.moduleGB : 0,
  })) ?? []
  const board = bios?.board ?? '—'
  const cpu = bios?.cpu ?? '—'
  const memory = bios ? dimms.reduce((sum, dimm) => sum + dimm.gb, 0) + ' GB' : '—'
  if (screen === 'fan-error') return { screen, board, cpu, memory } as const
  const storage = firmwareDrives(bios, build).map(({ label, model, detected }) => ({
    label, model: detected ? model : 'N/A',
  }))
  const headers = bios?.fanHeaders.map(({ label, slot }) => ({
    label, connected: evalCond({ occupied: slot }, build),
  })) ?? []
  return { screen, board, cpu, memory, dimms, speed: bios?.memory.speedMTs, storage, headers } as const
}

export function drawMonitorScreen(ctx: CanvasRenderingContext2D, image: ReturnType<typeof monitorImage>) {
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function text(value: string, x: number, y: number, size: number, color = '#eff3f5', bold = false, maxWidth?: number) {
    ctx.font = (bold ? '600 ' : '') + size + 'px system-ui, sans-serif'
    ctx.fillStyle = color
    if (maxWidth) ctx.fillText(value, x, y, maxWidth)
    else ctx.fillText(value, x, y)
  }
  rect(0, 0, screenWidth, screenHeight, image.screen === 'bios' ? '#111a20' : '#020304')
  if (image.screen === 'none') return
  if (image.screen === 'no-signal') {
    text('无信号', 80, 346, 54)
    return
  }

  const { board, cpu } = image
  if (image.screen === 'fan-error') {
    text(board, 46, 86, 37)
    text(cpu + '   /   ' + image.memory, 46, 144, 30)
    fanErrorLines.forEach((line, index) => text(line, 46, 434 + 68 * index, 35))
    return
  }

  const accent = '#f3c85e'
  function section(title: string, x: number, y: number, width: number, height: number) {
    rect(x, y, width, height, '#1d2a32')
    text(title, x + 20, y + 39, 27, accent, true)
  }
  rect(0, 0, screenWidth, 72, '#23323b')
  text('UEFI BIOS Utility — EZ Mode', 32, 50, 40, '#ffffff', true)
  text('教学简图', 1000, 49, 30)
  section('Information', 24, 90, 824, 160)
  text(board, 44, 176, 34, '#ffffff', true, 784)
  text(cpu + '     /     Memory   ' + image.memory, 44, 223, 30, '#eff3f5', false, 784)
  section('CPU Temperature', 864, 90, 392, 160)
  text('—', 884, 195, 44)
  section('DRAM Status', 24, 266, 432, 220)
  if (image.speed) text('本次速率 ' + image.speed + ' MT/s', 250, 305, 23, '#c3cdd2', false, 196)
  image.dimms.forEach(({ label, gb }, i) => text(label + '   ' + (gb ? gb + ' GB' : 'N/A'), 44, 353 + 38 * i, 27))
  section('Storage Information', 472, 266, 376, 220)
  image.storage.forEach(({ label, model }, i) => {
    if (image.storage.length > 2) {
      text(label + '   ' + model, 492, 340 + i * (148 / image.storage.length), 24, '#eff3f5', false, 336)
      return
    }
    const y = 345 + i * 78
    text(label, 492, y, 22, '#c3cdd2')
    text(model, 492, y + 33, 26, '#eff3f5', false, 336)
  })
  section('Boot Priority', 864, 266, 392, 220)
  text('无可引导系统', 884, 356, 27)
  section('风扇接线 · 主板丝印', 24, 502, 1232, 198)
  image.headers.forEach(({ label, connected }, i) => {
    const value = connected ? '已接' : '未接'
    text(label + '   ' + value, 44 + 306 * (i % 4), 604 + 56 * Math.floor(i / 4), 26)
  })
}
