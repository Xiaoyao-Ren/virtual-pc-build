import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer, preview } from 'vite'
import { launch } from './chrome.mjs'

const config = process.env.WALKTHROUGH_CONFIG ?? 'v2.z790.rtx5090fe.rm1000x'
const width = Number(process.env.WALKTHROUGH_WIDTH ?? 1440)
assert(width === 1440 || width === 390, '宽度须为 390 或 1440')
const touch = width === 390, height = touch ? 844 : 800
const modules = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { buildContent } = await modules.ssrLoadModule('/src/content/builds.ts')
const { resolveBuildRoute } = await modules.ssrLoadModule('/src/app/config-route.ts')
const { applyAction, createInitialState } = await modules.ssrLoadModule('/src/engine/apply.ts')
const { releaseActions } = await modules.ssrLoadModule('/src/engine/holds.ts')
await modules.close()
const route = resolveBuildRoute('?config=' + config)
assert.equal(route.view, 'bench')
const content = buildContent(route.selection)
const steps = [...content.steps]
// The NVMe drive and its cover can be assembled on the loose board before handling the CPU.
const m2 = steps.filter(s => s.id.startsWith('s.m2'))
const sequence = [...m2, ...steps.filter(step => !m2.includes(step))]
const faults = {
  gpu: { step: 's.pcieGpu', part: 'pcieGpu', rule: 'post.gpuNoPower', screen: '无信号' },
  gpu2: { step: 's.pcieGpu2', part: 'pcieGpu2', rule: 'post.gpuSecondPower', screen: '无信号' },
  'gpu-partial': { step: 's.pcieGpu', rule: 'post.nativeGpuPartial', screen: '无信号' },
  'board-hdmi': { step: 's.hdmi', rule: 'post.displayOnBoard', screen: '无信号' },
  'sata-power': { step: 's.sataPower', part: 'sataDiskPower', rule: 'post.sataPower', screen: 'BIOS' },
  'sata-data': { step: 's.sataData', part: 'sataDiskData', rule: 'post.sataData', screen: 'BIOS' },
}
const fault = faults[process.env.WALKTHROUGH_FAULT]
assert(!process.env.WALKTHROUGH_FAULT || fault, '未知漏接类型')
if (fault) assert(steps.some(step => step.id === fault.step), '该配置没有所选故障的安装步骤')
const sataFault = fault?.rule.startsWith('post.sata')
const partialGpu = fault === faults['gpu-partial']
const displayPort = content.slots.some(s => s.id === 'mb.dp')
const boardHdmi = fault === faults['board-hdmi']
if (partialGpu) assert(content.actions.some(a => a.id === 'native.seatGpu'), '此显卡没有原生 16 针供电')
if (boardHdmi) assert.equal(content.bios.integratedGraphics, false, '此故障用例需要没有核显的 CPU')
const from = process.env.WALKTHROUGH_FROM
const first = from ? sequence.findIndex(step => step.id === from) : 0
assert(first >= 0, '未知起始步骤')
let expected = createInitialState(content)
for (const step of sequence) for (const action of step.solution) {
  const result = applyAction(content, expected, action)
  assert(result.ok, step.id + ' ' + JSON.stringify(action) + ' ' + result.reason)
  expected = result.state
}
expected = createInitialState(content)
for (const step of sequence.slice(0, first)) for (const action of step.solution) {
  expected = applyAction(content, expected, action).state
}

const server = await preview({ build: { outDir: process.env.WALKTHROUGH_DIST || 'dist' }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const url = process.env.WALKTHROUGH_URL ?? 'http://127.0.0.1:' + server.httpServer.address().port
const client = await launch()
const { send, evaluate } = client
const call = (fn, ...args) => evaluate('window.__bench.' + fn + '(...' + JSON.stringify(args) + ')')
const state = async () => JSON.parse(await call('state'))
let cursor, heldHandle
const labels = { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }
async function pointer(kind, xy = cursor) {
  const [x, y] = xy ?? []
  assert(x >= 0 && x < width && y >= 0 && y < height, '指针越界 ' + JSON.stringify(xy))
  if (touch) await send('Input.dispatchTouchEvent', {
    type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind],
    touchPoints: kind === 'up' ? [] : [{ x, y, radiusX: 4, radiusY: 4, id: 1 }],
  })
  else await send('Input.dispatchMouseEvent', { type: labels[kind], x: xy[0], y: xy[1], button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: kind === 'move' ? 0 : 1 })
  cursor = xy
}
async function move(to, steps = 6) {
  const start = cursor
  for (let n = 1; n <= steps; n++) await pointer('move', start.map((x, i) => x + (to[i] - x) * n / steps))
}
async function stable() {
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
  let previous, since = Date.now()
  for (let i = 0; i < 180; i++) {
    await delay(30)
    const snapshot = await call('snapshot')
    const view = snapshot.camera.map(v => v.toFixed(6)).join(',')
    if (!snapshot.cameraReady || view !== previous) { previous = view; since = Date.now() }
    if (snapshot.cameraReady && Date.now() - since > 100) return
  }
  assert.fail('所选安装位置的镜头未稳定')
}
async function visible(grips) {
  for (const grip of grips) {
    if (!grip.xy) continue
    const h = await call('hit', ...grip.xy)
    if (h?.part === grip.part && (grip.handle === 'PART_ROOT' || h.names.includes(grip.handle))) return grip
  }
}
async function selectPowerView(label) {
  await evaluate(`(() => {
    const menu = [...document.querySelectorAll('select[aria-label="开机取景"], select[aria-label="场景取景"]')].find(el => el.checkVisibility())
    const option = Array.from(menu.options).find(row => row.textContent === ${JSON.stringify(label)})
    menu.value = option.value
    menu.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await stable()
}
async function tray(part) {
  return evaluate(`(() => {
    const button = document.querySelector('.tray-part[data-part="' + ${JSON.stringify(part)} + '"]')
    if (!button || button.disabled) return null
    button.scrollIntoView({block:'nearest'})
    const r = button.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })()`)
}
async function place(action, m) {
  const definition = content.parts.find(part => part.id === m.part)
  const origin = await tray(m.part) ?? (await visible(m.grips))?.xy ??
    (definition.bodyGrip && (await call('body', m.part, true)).at(0))
  if (!origin) {
    const blockers = await Promise.all(m.grips.map(g => g.xy && call('hit', ...g.xy)))
    throw Error('没有露出的抓取面 ' + JSON.stringify({ ...m, blockers }))
  }
  await pointer('down', origin)
  let snapshot = await call('snapshot')
  if (!snapshot.carried) {
    const to = m.target ?? [origin[0] + 50, origin[1]]
    const distance = Math.hypot(to[0] - origin[0], to[1] - origin[1])
    await move(origin.map((x, i) => x + (to[i] - x) * 22 / (distance || 1)), 3)
  }
  await stable()
  snapshot = await call('snapshot')
  assert.equal(snapshot.carried, m.part, '实际拾取零件与清单不同')
  const target = (await call('manual', action)).target
  if (m.desk) {
    const r = await evaluate("document.querySelector('canvas').getBoundingClientRect().toJSON()")
    let found = false
    for (let y = .25; !found && y < .96; y += .10) for (let x = .05; !found && x < .97; x += .07) {
      const xy = [r.x + x * r.width, r.y + y * r.height]
      if (Math.hypot(xy[0] - origin[0], xy[1] - origin[1]) < 50 || !(await call('hit', ...xy))?.names.includes('work-surface')) continue
      await move(xy, 2)
      await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
      found = (await call('snapshot')).previewSlot === m.slot
    }
    assert(found, '找不到可暂放的空桌面')
  } else {
    assert(target, '找不到安装位 ' + m.slot)
    await move(target)
    // The mouse may hold a frame at its edge. Find the real snap preview before releasing it.
    const preview = async () => {
      await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
      return (await call('snapshot')).previewSlot
    }
    let seat = await preview()
    if (seat !== m.slot) {
      for (const distance of [18, 42, 70, 98, 128]) {
        for (let i = 0; i < 8 && seat !== m.slot; i++) {
          const xy = target.map((x, k) => x + distance * [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)][k])
          if (!await evaluate("document.elementFromPoint(" + xy.join(',') + ")?.tagName === 'CANVAS'")) continue
          await move(xy, 2)
          seat = await preview()
        }
        if (seat === m.slot) break
      }
    }
    assert.equal(seat, m.slot, '悬停预览与安装位不同 ' + JSON.stringify({ action, origin, target }))

  }
  await pointer('up')
}
async function operate(action, step) {
  const result = applyAction(content, expected, action)
  assert(result.ok, result.reason)
  const changedFlags = Object.entries(result.state.flags).filter(([key, value]) => expected.flags[key] !== value)
  const done = async () => {
    const actual = await state()
    if (action.type === 'place') return actual.placements[action.part]?.slot === action.slot
    if (action.type === 'remove') return !actual.placements[action.part]
    return changedFlags.every(([key, value]) => actual.flags[key] === value)
  }
  const m = await call('manual', action, step.turn)
  if (m.kind === 'place') await place(action, m)
  else {
    let grip = heldHandle ? m.grips.find(g => g.part + ':' + g.handle === heldHandle) : await visible(m.grips)
    if (!grip && !heldHandle && m.kind === 'stroke') {
      const surface = m.grips.find(g => content.parts.find(p => p.id === g.part)?.grips?.includes(g.handle) &&
        content.parts.find(p => p.id === g.part)?.bodyGrip && g.dir)
      const xy = surface && (await call('body', surface.part, true)).at(0)
      if (xy) grip = { ...surface, xy }
    }
    if (!grip) {
      const blockers = await Promise.all(m.grips.map(g => g.xy && call('hit', ...g.xy)))
      throw Error('操作面被遮挡 ' + JSON.stringify({ action, m, heldHandle, blockers }))
    }
    if (!heldHandle) await pointer('down', grip.xy)
    if (m.kind === 'click') await pointer('up')
    if (m.kind === 'turn') {
      const radius = 28, center = grip.xy
      for (let i = 0; i <= 12 * Math.ceil(grip.revolutions + 2); i++) {
        const angle = i * Math.PI / 6 * grip.clockwise
        await pointer('move', [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)])
        if (i > 0 && await done()) break
      }
    }
    if (m.kind === 'stroke') {
      assert(grip.dir, '有效行程不足 ' + JSON.stringify(action))
      const start = cursor
      for (let i = 1; i < 65 && !(await done()); i++) {
        const sign = grip.roundTrip && i > 18 ? -1 : 1
        await pointer('move', cursor.map((v, k) => v + sign * grip.dir[k] * 9))
        if (grip.roundTrip && i === 35) await move(start)
      }
    }
    const keep = releaseActions(content, result.state).length > 0
    heldHandle = keep ? grip.part + ':' + grip.handle : undefined
    if (!keep && m.kind !== 'click') await pointer('up')
  }
  if (!(await done())) {
    const snap = await call('snapshot')
    throw Error('真实输入未完成 ' + JSON.stringify({ action, m, press: snap.press, carried: snap.carried,
      flags: Object.fromEntries(changedFlags.map(([key]) => [key, expected.flags[key]])),
      hint: await evaluate("document.querySelector('.gesture-hint')?.textContent") }))
  }
  expected = result.state
}
try {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch })
  await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 })
  await send('Page.navigate', { url: url + '/?e2e=1&guide=0&config=' + config + (from ? '&step=' + from : '') })
  for (let i = 0; i < 300 && !await evaluate('!!window.__bench'); i++) await delay(50)
  let completedSteps = 0
  async function workStep(step, actions = step.solution) {
    console.log('自由装机', step.id)
    await evaluate(`(() => {
      const select = [...document.querySelectorAll('select[aria-label="查看安装位置"], select[aria-label="场景取景"]')].find(el => el.checkVisibility())
      select.value = ${JSON.stringify(step.id)}
      select.dispatchEvent(new Event('change', {bubbles:true}))
    })()`)
    if (!heldHandle) await stable()
    for (const action of actions) {
      if (boardHdmi && step.id === 's.hdmi') {
        const fixing = action.action === 'display.toGpu'
        await selectPowerView(fixing ? (displayPort ? '显卡 DP 1' : '显卡 HDMI') : (displayPort ? '主板 DP' : '主板 HDMI'))
        await selectPowerView(displayPort ? 'DP 线头' : 'HDMI 线头')
      }
      assert(!await evaluate("!!document.querySelector('.gesture-arrow:not([hidden]), .step-cue:not([hidden]), .step-number')"), '自由装机出现了步骤引导')
      await operate(action, step)
      if (!heldHandle) await stable()
    }
    completedSteps++
  }

  for (const step of sequence.slice(first)) {
    if (step.id !== fault?.step) await workStep(step)
    else if (partialGpu) await workStep(step, step.solution.filter(action => action.type === 'place'))
    else if (boardHdmi) await workStep(step, [{ type: 'do', action: 'display.toBoard' }])
  }

  if (fault) {
    // Use the user's configuration menu to resume the faulty powered build.
    await evaluate("Array.from(document.querySelectorAll('button')).find(b => b.textContent === '配置').click()")
    const progress = await evaluate("document.querySelector('#current-progress').value")
    assert.equal(new URL(progress).searchParams.get('config'), config)
    await send('Page.navigate', {url: progress})
    const fixButton = '.post-readout [data-rule="' + fault.rule + '"] button'
    const ready = "!!window.__bench && !!document.querySelector(" + JSON.stringify(fixButton) +
      ") && document.querySelector('.post-monitor')?.textContent.includes(" + JSON.stringify(fault.screen) + ")"
    for (let i = 0; i < 300 && !await evaluate(ready); i++) await delay(50)
    assert(await evaluate(ready), '故障进度没有恢复到 ' + fault.screen)
    const restored = await state()
    if (fault.part) assert.equal(restored.placements[fault.part], undefined)
    if (partialGpu) {
      assert.equal(restored.placements.pcieGpu.slot, 'gpu.12v2x6')
      assert.equal(restored.flags['native.gpuSeated'], false)
      assert.equal(restored.flags['power.on'], false)
    }
    if (boardHdmi) {
      assert.equal(restored.flags['display.board'], true)
      assert((await evaluate("document.querySelector('.post-readout').textContent")).includes('没有集成显卡'))
    }
    if (sataFault) {
      const disks = await evaluate("Array.from(document.querySelectorAll('[aria-label=固件存储识别] li'), el => el.textContent)")
      assert.equal(disks.length, content.bios.storage.length - 1, '漏线的硬盘仍被列为可识别')
      if (disks.length) assert(disks[0].includes('NM790'))
    }
    assert(await evaluate(`!!document.querySelector(${JSON.stringify(fixButton)})`), '未显示 ' + fault.rule)
    await evaluate(`document.querySelector(${JSON.stringify(fixButton)}).click()`)
    const off = await state()
    assert.equal(off.flags['power.ac'], false)
    assert.equal(off.flags['power.switch'], false)
    assert.equal(off.flags['power.on'], false)
    expected = off
    await evaluate("document.querySelector('.guide-panel input[type=checkbox]').click()")
    if (sataFault) {
      await evaluate("document.querySelector('.post-assist').open = true")
      await evaluate(`Array.from(document.querySelectorAll('.post-actions button')).find(b => b.textContent === ${JSON.stringify(content.actions.find(a => a.id === 'display.off').label)}).click()`)
      expected = await state()
      assert.equal(expected.flags['display.gpu'], false)
    }
    const stepsToFix = sataFault
      ? ['s.sataStand', 's.sataSteelLoose', 's.sataSteelOff', fault.step, 's.sataSteelOn', 's.sataSteelTight', 's.sataLower', 's.hdmi']
      : boardHdmi ? ['s.hdmi'] : ['s.casePanelScrews', 's.casePanelOff', fault.step, 's.glassOn']
    for (const id of [...stepsToFix, 's.acIn', 's.psuOn', 's.pressPower']) {
      const step = content.steps.find(step => step.id === id)
      await workStep(step, partialGpu && id === fault.step ? step.solution.filter(action => action.type === 'do') : step.solution)
    }
  }
  for (let i = 0; i < 100 && !await evaluate("document.querySelector('.post-monitor strong')?.textContent === 'BIOS'"); i++) await delay(50)
  assert.equal(await evaluate("document.querySelector('.post-monitor strong')?.textContent"), 'BIOS')
  assert.deepEqual(client.errors, [])
  const disks = await evaluate("Array.from(document.querySelectorAll('[aria-label=固件存储识别] li'), el => el.textContent)")
  assert.equal(disks.length, content.bios.storage.length, '完成装机后的 BIOS 设备数不符')
  console.log(fault ? '排错后进入 BIOS' : '自由装机到 BIOS', config, { fault: fault?.rule, from: from ?? '空桌', completedSteps, disks })
} finally {
  await client.close()
  await server.close()
}
