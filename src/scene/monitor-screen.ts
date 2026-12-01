import { boardHeaders } from '../content/am5/fans'
import { dimmNames, dimmSlot } from '../content/am5/flags'
import { hasSsd, mouth } from '../content/am5/m2'
import { seated } from '../content/am5/slots'
import { evalCond } from '../engine/cond'
import type { BuildState, PostScreen } from '../engine/types'

export const fanErrorLines = [
  'CPU Fan speed detection error!',
  'Press F1 to Run SETUP',
] as const

export const screenWidth = 1280, screenHeight = 720

export function monitorImage(screen: PostScreen, build: BuildState) {
  if (screen === 'none') return { screen }
  if (screen === 'no-signal') return { screen }
  const dimms = dimmNames.map(name => evalCond({ occupied: dimmSlot(name) }, build) && evalCond(seated(name), build))
  const memory = dimms.filter(Boolean).length * 16 + ' GB'
  if (screen === 'fan-error') return { screen, memory }
  const ssd = evalCond(hasSsd, build) && !evalCond(mouth, build)
  const headers = boardHeaders.map(slot => evalCond({ occupied: slot }, build))
  return { screen, memory, dimms, ssd, headers }
}

export function drawMonitorScreen(ctx: CanvasRenderingContext2D, image: ReturnType<typeof monitorImage>) {
  const { screen } = image
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function text(value: string, x: number, y: number, size: number, color = '#eff3f5', bold = false) {
    ctx.font = (bold ? '600 ' : '') + size + 'px system-ui, sans-serif'
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }
  rect(0, 0, screenWidth, screenHeight, screen === 'bios' ? '#111a20' : '#020304')
  if (screen === 'none') return
  if (screen === 'no-signal') {
    text('无信号', 80, 346, 54)
    return
  }

  const board = 'TUF GAMING B650-PLUS WIFI', cpu = 'AMD Ryzen 7 7700X'
  if (screen === 'fan-error') {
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
  text(board, 44, 176, 34, '#ffffff', true)
  text(cpu + '     /     Memory   ' + image.memory, 44, 223, 30)
  section('CPU Temperature', 864, 90, 392, 160)
  text('—', 884, 195, 44)
  section('DRAM Status', 24, 266, 432, 220)
  text('标称 4800 MT/s', 250, 305, 23, '#c3cdd2')
  dimmNames.forEach((name, i) => text(name + '   ' + (image.dimms[i] ? '16 GB' : 'N/A'), 44, 353 + 38 * i, 27))
  section('Storage Information', 472, 266, 376, 220)
  text('M.2_1', 492, 353, 27)
  text(image.ssd ? 'Lexar NM790 1 TB' : 'N/A', 492, 403, 29)
  section('Boot Priority', 864, 266, 392, 220)
  section('风扇接线 · 主板丝印', 24, 502, 1232, 198)
  boardHeaders.forEach((slot, i) => {
    const label = slot.slice('mb.fan.'.length)
    const value = image.headers[i] ? '已接' : '未接'
    text(label + '   ' + value, 44 + 306 * (i % 4), 604 + 56 * Math.floor(i / 4), 26)
  })
}
