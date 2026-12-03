// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { createAppStore } from '../app/store'
import { am5Content as c } from '../content/am5'
import { doAction } from '../content/am5/cooler'
import { loosenPciScrews } from '../content/am5/gpu'
import { completeState, demoState } from '../engine/presets'
import { GuidePanel } from './GuidePanel'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'

const css = readFileSync('src/index.css', 'utf8')

const training = '首次或更换内存配置后可能较久无画面，请先等待。'
const press = '按开机键'
const assist = () => screen.getByText('辅助操作', { selector: 'summary' }).closest('details')!
function openAssist() {
  if (!assist().open) fireEvent.click(assist().querySelector('summary')!)
  return within(assist())
}
const command = (name: string) => fireEvent.click(openAssist().getByRole('button', { name }))
function boot() {
  command('接上电源线')
  command('拨到 I')
  command(press)
}
function reboot() {
  command('拨到 O')
  command('拨到 I')
  command(press)
}
const demo = (id: string) => demoState(c, c.postRules.find(rule => rule.id === id)!.demo)
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const monitor = () => within(screen.getByRole('region', { name: '显示器画面' }))
const lit = () => screen.getByLabelText('Q-LED 指示灯').querySelector('[aria-current="step"]')?.textContent
const finish = () => act(() => vi.advanceTimersByTime(10000))
function setup(state = completeState(c)) {
  vi.useFakeTimers()
  const store = createAppStore(c, { state }, false)
  render(<GuidePanel store={store} />)
  return store
}
afterEach(() => { cleanup(); vi.useRealTimers() })

it('boots the complete build on the GPU, trains at DRAM once and runs the four LEDs in order', () => {
  const store = setup()
  command('HDMI 接显卡')
  boot()
  const seen: string[] = []
  const ticks: Record<string, number> = {}
  let trained = false
  for (let ms = 0; ms < 6500; ms += 50) {
    const led = lit()
    if (led) {
      if (seen.at(-1) !== led) seen.push(led)
      ticks[led] = (ticks[led] ?? 0) + 1
    }
    if (led === 'DRAM' && screen.queryByText(training)) {
      trained = true
      expect(monitor().getByText('黑屏')).toBeTruthy()
      expect(screen.getByText('内存训练依据')).toBeTruthy()
    }
    act(() => vi.advanceTimersByTime(50))
  }
  expect(trained).toBe(true)
  expect(screen.queryByText(training)).toBeNull()
  fireEvent.click(screen.getByText('Q-LED 顺序、颜色与 BIOS 简图的出处'))
  for (const id of ['asus.qledOrder', 'asus.boardSpec', 'asus.ezMode']) {
    expect(screen.getByRole('link', { name: c.sources.find(source => source.id === id)!.title })).toBeTruthy()
  }
  expect(seen).toEqual(['CPU', 'DRAM', 'VGA', 'BOOT'])
  expect(ticks.DRAM).toBeGreaterThan(ticks.CPU)
  expect(lit()).toBeUndefined()
  expect(screen.getByRole('heading', { name: '进入 BIOS' })).toBeTruthy()
  expect(monitor().getByText('BIOS')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '排错' })).toBeNull()
  command('HDMI 接主板')
  expect(monitor().getByText('无信号')).toBeTruthy()
  expect(screen.queryByText(training)).toBeNull()
  command('HDMI 接显卡')
  expect(monitor().getByText('BIOS')).toBeTruthy()
  reboot()
  expect(store.getState().build.flags['power.on']).toBe(true)
  for (let ms = 0; ms < 3500; ms += 100) {
    expect(screen.queryByText(training)).toBeNull()
    act(() => vi.advanceTimersByTime(100))
  }
  expect(monitor().getByText('BIOS')).toBeTruthy()
})

it('diagnoses the motherboard HDMI connection for a processor that requires a discrete card', () => {
  const selected = { ...c, bios: { ...c.bios!, cpu: 'Intel Core i5-14400F', integratedGraphics: false } }
  const state = demoState(selected, { base: 'complete', actions: ['display.toBoard', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction) })
  const store = createAppStore(selected, { state }, false)
  render(<GuidePanel store={store} />)
  expect(monitor().getByText('无信号')).toBeTruthy()
  expect(screen.getByText(/i5-14400F 需要独立显卡输出/)).toBeTruthy()
})

it('keeps failed presses, retry and unplug available on an unfinished build with guidance off', () => {
  const store = setup(demoState(c, { base: 'initial', actions: [] }))
  command(press)
  expect(screen.getByRole('heading', { name: '模拟在通电前停下' })).toBeTruthy()
  for (const point of ['交流电源线未接。', '电源翘板在 O。', '主板 24 针未接。', '电源端 18 针未接。', '电源端 10 针未接。', '开机键线未接到 PWR 两针。']) {
    expect(screen.getByText(point)).toBeTruthy()
  }
  expect(lit()).toBeUndefined()
  expect(monitor().getByText('无信号')).toBeTruthy()
  boot()
  expect(screen.getByText(c.postRules.find(r => r.id === 'post.no24')!.message)).toBeTruthy()
  command('拨到 O')
  expect(store.getState().build.flags['power.ac']).toBe(true)
  expect(screen.queryByText('启动供电链的断点')).toBeNull()
  command('拔下电源线')
  expect(store.getState().build.flags['power.ac']).toBe(false)
})

it('offers eight individual commands by keyboard even with an unfinished build and the guide off', async () => {
  const store = setup(demoState(c, { base: 'initial', actions: [] }))
  vi.useRealTimers()
  const user = userEvent.setup()
  expect(screen.queryAllByRole('button', { name: /接电源线并开机|重试|只按开机键/ })).toHaveLength(0)
  expect(screen.queryByRole('group', { name: '显示线位置' })).toBeNull()
  expect(assist().open).toBe(false)
  await user.tab()
  await user.tab()
  expect(document.activeElement).toBe(assist().querySelector('summary'))
  await user.click(assist().querySelector('summary')!)
  const buttons = within(assist()).getAllByRole<HTMLButtonElement>('button')
  expect(buttons.map(b => b.textContent)).toEqual([
    '接上电源线', '拔下电源线', '拨到 I', '拨到 O', press, 'HDMI 接显卡', 'HDMI 接主板', '拔下 HDMI',
  ])
  const unavailable = () => buttons.filter(b => b.getAttribute('aria-disabled') === 'true').map(b => b.textContent)
  expect(unavailable()).toEqual(['拔下电源线', '拨到 O', 'HDMI 接显卡', 'HDMI 接主板', '拔下 HDMI'])
  for (const [button, flag, value, reverse] of [
    [buttons[0], 'power.ac', true, buttons[1]], [buttons[1], 'power.ac', false, buttons[0]],
    [buttons[2], 'power.switch', true, buttons[3]], [buttons[3], 'power.switch', false, buttons[2]],
  ] as const) {
    await user.tab()
    expect(document.activeElement).toBe(button)
    expect(unavailable()).not.toContain(button.textContent)
    await user.keyboard('{Enter}')
    expect(store.getState().build.flags[flag]).toBe(value)
    expect(document.activeElement).toBe(button)
    expect(button.disabled).toBe(false)
    expect(unavailable()).toContain(button.textContent)
    expect(unavailable()).not.toContain(reverse.textContent)
    const state = store.getState()
    await user.keyboard(' ')
    await user.click(button)
    expect(store.getState()).toBe(state)
  }
})

it('keeps keyboard focus on each HDMI command after changing the connected port', async () => {
  const store = setup()
  vi.useRealTimers()
  const user = userEvent.setup()
  const panel = openAssist()
  const buttons = ['HDMI 接显卡', 'HDMI 接主板', '拔下 HDMI'].map(name => panel.getByRole<HTMLButtonElement>('button', { name }))
  buttons[0].focus()
  for (const [index, button] of buttons.entries()) {
    if (index) await user.tab()
    expect(document.activeElement).toBe(button)
    await user.keyboard('{Enter}')
    expect(store.getState().build.flags).toMatchObject({ 'display.gpu': index === 0, 'display.board': index === 1 })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.disabled).toBe(false)
    expect(document.activeElement).toBe(button)
    const state = store.getState()
    await user.keyboard('{Enter}')
    expect(store.getState()).toBe(state)
  }
})

it('handles physical F1 only on the visible fan error and releases the shortcut on unmount', () => {
  const store = setup(demo('post.cpuFanEmpty'))
  const f1 = () => fireEvent.keyDown(window, { key: 'F1', cancelable: true })
  expect(monitor().getByText('Press F1 to Run SETUP')).toBeTruthy()
  expect(f1()).toBe(false)
  expect(monitor().getByText('CPU_FAN 未检测到转速')).toBeTruthy()
  reboot()
  command('拔下 HDMI')
  finish()
  expect(f1()).toBe(true)
  expect(store.getState().f1Confirmed).toBe(false)
  command('HDMI 接显卡')
  reboot()
  expect(monitor().getByText('黑屏')).toBeTruthy()
  expect(f1()).toBe(true)
  expect(store.getState().f1Confirmed).toBe(false)
  finish()
  expect(monitor().getByText('Press F1 to Run SETUP')).toBeTruthy()
  const build = store.getState().build
  expect(f1()).toBe(false)
  expect(store.getState().build).toBe(build)
  expect(monitor().getByText('CPU_FAN 未检测到转速')).toBeTruthy()
  expect(f1()).toBe(true)
  reboot()
  finish()
  cleanup()
  expect(f1()).toBe(true)
  expect(store.getState().f1Confirmed).toBe(false)
})

it.each([['post.noAc', '接上电源线'], ['post.displayOnBoard', 'HDMI 接显卡']])(
  'opens auxiliary controls at the current repair command for %s', (rule, first) => {
    const store = setup(demo(rule))
    const placements = store.getState().build.placements
    click('排错')
    expect(assist().open).toBe(true)
    const highlighted = () => assist().querySelector('[aria-current="step"]')
    expect(highlighted()?.textContent).toBe(first)
    command(first)
    if (rule === 'post.noAc') {
      expect(highlighted()?.textContent).toBe('拨到 I')
      command('拨到 I')
    }
    expect(highlighted()).toBeNull()
    expect(store.getState().repairRule).toBeNull()
    expect(store.getState().build.placements).toBe(placements)
  })

it('restores a stable fan error, accepts F1 for one boot and keeps it through display changes', () => {
  const store = setup(demo('post.cpuFanEmpty'))
  expect(lit()).toBeUndefined()
  const lines = ['CPU Fan speed detection error!', 'Press F1 to Run SETUP']
  expect(Array.from(monitor().getByText(lines[0]).parentElement!.querySelectorAll('p'), el => el.textContent)).toEqual(lines)
  const build = store.getState().build
  click('按 F1')
  expect(store.getState().build).toBe(build)
  expect(monitor().getByText('CPU_FAN 未检测到转速')).toBeTruthy()
  command('拔下 HDMI')
  expect(monitor().getByText('无信号')).toBeTruthy()
  command('HDMI 接主板')
  expect(monitor().getByText('无信号')).toBeTruthy()
  command('HDMI 接显卡')
  expect(monitor().getByText('BIOS')).toBeTruthy()
  reboot()
  finish()
  expect(monitor().getByText(lines[0])).toBeTruthy()
  const fault = c.postRules.find(r => r.id === 'post.cpuFanEmpty')!
  const item = within(screen.getByText(fault.message).closest('li')!)
  expect(item.getByText(fault.explanation)).toBeTruthy()
  fireEvent.click(item.getByText('资料出处'))
  expect(item.getAllByRole('link')).toHaveLength(fault.sources.length)
  fireEvent.click(item.getByRole('button', { name: '排错' }))
  expect(store.getState().repairRule).toBe(fault)
  expect(store.getState().build.flags['power.ac']).toBe(false)
})

it('reports a miswired case switch without diagnosing a loss of mains power', () => {
  setup(demo('post.powerSwitch'))
  expect(screen.getByRole('heading', { name: '按开机键没有反应' })).toBeTruthy()
  expect(screen.getByText('开机键线没有接在 PANEL 的 PWR 两针上。')).toBeTruthy()
  expect(screen.queryByText('主机没有获得启动所需的电源。')).toBeNull()
})

it('repairs a missing board-side 24-pin connector in place and boots the same assembly into BIOS', () => {
  const store = setup(demo('post.no24'))
  expect(screen.getByRole('heading', { name: '按开机键没有反应' })).toBeTruthy()
  const original = store.getState().build.placements
  click('排错')
  expect(store.getState().repairRule?.id).toBe('post.no24')
  expect(store.getState().build.placements).toEqual(original)
  act(() => {
    for (const id of ['s.casePanelScrews', 's.casePanelOff']) {
      for (const action of c.steps.find(step => step.id === id)!.solution) expect(store.getState().dispatch(action).ok).toBe(true)
    }
  })
  act(() => { expect(store.getState().dispatch({ type: 'place', part: 'atx24Mb', slot: 'mb.atxPwr', rotation: 0 }).ok).toBe(true) })
  boot()
  finish()
  expect(monitor().getByText('BIOS')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '排错' })).toBeNull()
})

it.each([['post.noRam', 'DRAM'], ['post.noCpu', undefined], ['post.noEps', undefined]])(
  'uses only a sourced steady light for %s and preserves first training for a later successful boot', (id, led) => {
    const store = setup(demo(id!))
    expect(lit()).toBe(led)
    reboot()
    if (!led) expect(lit()).toBeUndefined()
    finish()
    expect(lit()).toBe(led)
    expect(screen.queryByText(training)).toBeNull()
    act(() => store.getState().jumpTo(c.steps.at(-1)!.id))
    boot()
    for (let i = 0; i < 40 && !screen.queryByText(training); i++) act(() => vi.advanceTimersByTime(50))
    expect(screen.getByText(training)).toBeTruthy()
  })

it('restores an already running shared build with the integrated GPU driving the board port and no new training', () => {
  setup(demoState(c, { base: 's.glassOn', actions: [{ type: 'remove', part: 'pcieGpu' }, ...loosenPciScrews,
    doAction('pcieLatch.open'), doAction('gpu.lift'), { type: 'remove', part: 'gpu' },
    ...['display.toBoard', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction)] }))
  expect(screen.getByRole('heading', { name: '进入 BIOS' })).toBeTruthy()
  expect(monitor().getByText('BIOS')).toBeTruthy()
  expect(screen.getByText(/主板 HDMI 使用 AMD Ryzen 7 7700X 核显输出/)).toBeTruthy()
  expect(screen.queryByText(training)).toBeNull()
  expect(lit()).toBeUndefined()
})

function expectBoardHint() {
  expect(monitor().queryByText(/取决于固件探测/)).toBeNull()
  expect(screen.getByText(/取决于固件探测，可能有画面/)).toBeTruthy()
  const summary = screen.getByText('主板显示输出依据')
  fireEvent.click(summary)
  expect(within(summary.parentElement!).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(
    ['asus.bios3281', 'asus.biosList', 'amd.7700x', 'asus.multiDisplay'].map(id => c.sources.find(source => source.id === id)!.url))
}

it.each(['post.gpuNoPower', 'post.gpuUnseated'])(
  'shows the firmware caveat on the board output for %s', id => {
    setup(demo(id))
    command('HDMI 接主板')
    expect(monitor().getByText('无信号')).toBeTruthy()
    expectBoardHint()
    command('HDMI 接显卡')
    expect(screen.queryByText('主板显示输出依据')).toBeNull()
  })

it.each(['post.noAc', 'post.noCpu', 'post.noRam'])('keeps the monitor OSD free of a board-port firmware diagnosis for %s', id => {
  setup(demo(id))
  command('HDMI 接主板')
  expect(monitor().getByText('无信号')).toBeTruthy()
  expect(screen.queryByText(/取决于固件探测/)).toBeNull()
  expect(monitor().queryByText('主板显示输出依据')).toBeNull()
  if (id === 'post.noRam') expect(screen.getByText('本次故障的风扇转动状态未模拟。')).toBeTruthy()
})

it('shows the board-port caveat only when checking ends with no signal', () => {
  setup()
  command('HDMI 接主板')
  boot()
  act(() => vi.advanceTimersByTime(300))
  expect(lit()).toBe('DRAM')
  expect(monitor().getByText('黑屏')).toBeTruthy()
  expect(monitor().queryByText(/取决于固件探测/)).toBeNull()
  finish()
  expect(monitor().getByText('无信号')).toBeTruthy()
  expect(screen.getByText(/本演练按 3281 固件默认优先独显/)).toBeTruthy()
  expect(monitor().queryByText(/3281/)).toBeNull()
})

// Use the browser's media queries, scrolling and hit testing. jsdom has no layout boxes.
const chrome = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
it.skipIf(!existsSync(chrome))('measures the panel and hit targets at the six bench sizes', async ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'post-layout-'))
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  vi.stubGlobal('ResizeObserver', class {}) // Canvas only needs a layout placeholder in the static fixture.
  onTestFinished(() => { vi.unstubAllGlobals() })
  const { default: App } = await import('../App')
  for (const [name, state] of Object.entries({ fan: demo('post.cpuFanEmpty'), board: demo('post.displayOnBoard'), empty: demoState(c, { base: 'initial', actions: [] }) })) {
    for (const guide of [true, false]) {
      const markup = renderToStaticMarkup(<App store={createAppStore(c, { state }, guide)} />)
      writeFileSync(join(dir, name + guide + '.html'), '<!doctype html><meta charset="utf-8"><style>' + css +
        '</style><div id="root">' + markup + '</div>')
    }
  }
  const page = join(dir, 'measure.html')
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><output>pending</output><iframe style="border:0"></iframe><script>
    const frame = document.querySelector('iframe')
    window.onload = async () => {
      const failures = []
      for (const [w,h] of [[900,700],[1136,760],[1500,900],[390,844],[375,667],[320,300]]) {
        frame.width = w
        frame.height = h
        for (const page of ['emptytrue','emptyfalse','fantrue','fanfalse','boardtrue','boardfalse']) {
          await new Promise(done => { frame.onload = done; frame.src = page + '.html?' + w })
          const doc = frame.contentDocument
          const guide = doc.querySelector('.guide-panel')
          const panelFits = () => {
            const r = guide.getBoundingClientRect()
            const scene = doc.querySelector('.scene').getBoundingClientRect()
            if (r.left < 0 || r.top < 0 || r.right > w || r.bottom > h || !r.width || !r.height ||
              !scene.width || !scene.height || guide.scrollWidth > guide.clientWidth || doc.documentElement.scrollWidth > w) {
              failures.push([w,h,page,'场景或面板溢出'])
            }
          }
          panelFits()
          const assist = [...guide.querySelectorAll('summary')].find(el => el.textContent === '辅助操作')
          const actions = assist?.parentElement
          if (!assist || actions.open || actions.querySelectorAll('button').length !== 8) {
            failures.push([w,h,page,'缺少八项折叠辅助操作'])
            continue
          }
          const hitTarget = el => {
            el.scrollIntoView({block:'center', inline:'nearest'})
            const r = el.getBoundingClientRect()
            const hit = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            if (r.width < 44 || r.height < 44 || !el.contains(hit)) failures.push([w,h,page,el.textContent,r.width,r.height])
          }
          hitTarget(assist)
          if (!page.startsWith('empty')) {
            const unplug = [...guide.querySelectorAll('button')].find(el => el.textContent === '拔下电源线' && !actions.contains(el))
            if (unplug) hitTarget(unplug)
            else failures.push([w,h,page,'缺少断电入口'])
          }
          assist.click()
          if (!actions.open) failures.push([w,h,page,'辅助操作未展开'])
          panelFits()
          for (const el of guide.querySelectorAll('button, summary, a')) {
            if (el.closest('details')) el.closest('details').open = true
            hitTarget(el)
          }
        }
      }
      document.querySelector('output').textContent = JSON.stringify(failures)
    }
  </script>`)
  const html = execFileSync(chrome, ['--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
    '--user-data-dir=' + join(dir, 'profile'), '--allow-file-access-from-files', '--virtual-time-budget=20000',
    '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 })
  const result = new DOMParser().parseFromString(html, 'text/html').querySelector('output')!.textContent
  expect(result).toBe('[]')
}, 25000)

it('clears a pre-power pause from the panel as soon as repair starts', () => {
  const store = setup(demo('post.noCooler'))
  expect(screen.getByRole('heading', { name: '模拟在通电前停下' })).toBeTruthy()
  expect(lit()).toBeUndefined()
  click('排错')
  expect(store.getState().build.flags['power.attempt']).toBe(false)
  expect(screen.queryByRole('heading', { name: '模拟在通电前停下' })).toBeNull()
})

it.each(['gpuScrews', 'psuFrame', 'rearFanLoose', 'coolerClips'])(
  'offers a fastening check before voltage for %s', id => {
    const rule = c.postRules.find(r => r.id === 'post.' + id)!
    const store = setup(demoState(c, { ...rule.demo, actions: rule.demo.actions.slice(0, -1) }))
    const list = within(screen.getByRole('region', { name: '箱内固定检查' }))
    expect(list.getByText(rule.message)).toBeTruthy()
    fireEvent.click(within(list.getByText(rule.message).closest('li')!).getByRole('button', { name: '排错' }))
    expect(store.getState().build.flags['power.ac']).toBe(false)
    expect(store.getState().repairRule).toBe(rule)
  })

it.each(['coolerFilmOn', 'coolerNoPaste', 'coolerSprings', 'coolerFanAbsent'])(
  'keeps the %s warning and repair visible in the teaching BIOS', id => {
    const rule = c.postRules.find(r => r.id === 'post.' + id)!
    setup(demo('post.' + id))
    if (id === 'coolerFanAbsent') click('按 F1')
    expect(monitor().getByText('BIOS')).toBeTruthy()
    const row = within(screen.getByText(rule.message).closest('li')!)
    expect(row.getByText(rule.explanation)).toBeTruthy()
    expect(row.getByRole('button', { name: '排错' })).toBeTruthy()
  })
