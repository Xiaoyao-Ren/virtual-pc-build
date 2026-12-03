import exceptions from './camera-exceptions.json' with { type: 'json' }
import { startCameraMeter, measureCamera } from './camera.mjs'
import { chooseOffset, continuedArrow, turnRadius, walkthroughRandom } from './aim.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

// This function runs in the page. Measure the currently painted affordances in CSS pixels.
function readView() {
  if (!window.__bench) return null
  const rect = el => el.getBoundingClientRect()
  const center = el => { const r = rect(el); return [r.x + r.width / 2, r.y + r.height / 2] }
  const cue = role => {
    const el = document.querySelector('.step-cue[data-role="' + role + '"]:not([hidden])')
    if (!el) return
    const marker = el.querySelector('.cue-marker')
    const leader = el.querySelector('.cue-leader:not([hidden])')
    const layer = el.closest('.step-cues').getBoundingClientRect()
    const xy = leader ? [layer.left + parseFloat(leader.style.left), layer.top + parseFloat(leader.style.top)] : center(marker)
    return { ...el.dataset, xy, ring: rect(marker).toJSON(), leader: !!leader, edge: marker.classList.contains('edge') }
  }
  const button = document.querySelector('.tray-part[aria-current="step"]')
  const arrows = [...document.querySelectorAll('.gesture-arrow:not([hidden])')].filter(el => el.style.transform).map(el => {
    const base = rect(el.parentElement)
    const angle = parseFloat(el.style.transform.slice(7))
    return { ...el.dataset, xy: [base.left, base.top], dir: [Math.cos(angle), Math.sin(angle)] }
  })
  return { ...window.__bench.snapshot(), title: document.querySelector('.step-number + h2')?.textContent,
    number: Number(document.querySelector('.step-number')?.textContent.match(/\d+/)?.[0]),
    bios: !!document.querySelector('.post-monitor strong') && document.querySelector('.post-monitor strong').textContent === 'BIOS',
    arrows, source: cue('source'), target: cue('target'), tray: button && { part: button.dataset.part, tray: true, xy: center(button) },
    canvas: rect(document.querySelector('canvas')).toJSON(), hint: [...document.querySelectorAll('.gesture-hint:not([hidden]), .notice')].map(el => el.textContent).join(' ') }
}

export async function walk(client, mode, output, original = true, singleStep = false) {
  const { evaluate, send } = client
  const view = () => evaluate('(' + readView.toString() + ')()')
  const measure = (name, ...args) => evaluate('window.__bench.' + name + '(...' + JSON.stringify(args) + ')')
  const { placement: random, turn: randomTurn } = walkthroughRandom(mode.seed ?? 1)
  const rows = []
  let held = false, heldStroke, cursor, lastTurn, lastNumber = 0, interactions = 0
  const turnsMade = new Map()
  const photograph = async name => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(output, name + '.png'), Buffer.from(data, 'base64'))
  }
  async function settled() {
    await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
    let last, since = Date.now()
    for (let i = 0; i < 180; i++) {
      const v = await view()
      if (v) {
        const key = JSON.stringify(v.camera.map(x => +x.toFixed(6)))
        if (key !== last) { last = key; since = Date.now() }
        if (v.cameraReady && Date.now() - since >= 100 && (v.turns.length || v.highlights.length || v.arrows.length || v.target || v.source || v.bios)) return v
      }
      await delay(40)
    }
    const lastView = await view()
    assert(lastView?.cameraReady, "自动取景没有稳定")
    return lastView
  }
  const inside = ([x, y], r, inset = 0) => x >= r.left + inset && x < r.right - inset && y >= r.top + inset && y < r.bottom - inset
  async function event(type, xy = cursor) {
    const [x, y] = xy
    assert(x >= 0 && y >= 0 && x < mode.width && y < mode.height, '指针越出视口 ' + JSON.stringify(xy))
    if (mode.touch) {
      await send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type],
        touchPoints: type === 'up' ? [] : [{ x, y, radiusX: 4, radiusY: 4, id: 1 }] })
    } else {
      await send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[type],
        button: 'left', buttons: type === 'up' ? 0 : 1, clickCount: type === 'move' ? 0 : 1, x, y })
    }
    cursor = xy
    held = type !== 'up'
  }
  async function press(item, body, canvas) {
    let xy = item.xy
    if (body) {
      const visible = await measure('body', item.part)
      assert(visible.length, '没有可见的零件轮廓 ' + item.part)
      xy = visible[Math.floor(random() * visible.length)]
    }
    if (!item.tray) {
      assert(inside(xy, canvas), '提示在画布外 ' + JSON.stringify(item))
      const front = await measure('hit', ...xy)
      assert(front?.part === item.part && (body || item.handle === 'PART_ROOT' || front.names.includes(item.handle)),
        '提示按下点被遮挡 ' + JSON.stringify({ item, xy, front }))
    }
    const element = await evaluate('document.elementFromPoint(' + xy.join(',') + ')?.tagName')
    assert(item.tray ? element === 'BUTTON' : element === 'CANVAS', '按下点被界面覆盖 ' + element)
    if (!mode.touch) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xy[0], y: xy[1], buttons: 0 })
    const previous = !item.tray && (await view()).press?.count
    await event('down', xy)
    if (!item.tray) {
      // CDP can acknowledge a touch before Chrome dispatches its pointerdown.
      let actual = (await view()).press
      for (let i = 0; i < 10 && (!actual || actual.count === previous); i++) {
        await delay(16)
        actual = (await view()).press
      }
      if (body) rows.at(-1).bodyPresses.push({ part: item.part, xy, node: actual?.node })
      assert(actual && actual.count !== previous && actual.part === item.part && (body || item.handle === 'PART_ROOT' || actual.handle === item.handle || actual.node === item.handle),
        '实际按下的实体与可见提示不一致 ' + JSON.stringify({ item, xy, actual }))
    }
  }
  async function moveTo(xy, n = 5) {
    const from = cursor
    for (let i = 1; i <= n; i++) await event('move', from.map((a, k) => a + (xy[k] - a) * i / n))
  }
  async function linear(v, item) {
    const tool = item.tool
    if (!held) {
      if (tool) {
        assert(v.tray, '硅脂工具未标示')
        await press(v.tray, false, v.canvas)
        await moveTo(item.xy)
      } else await press(item, item.body === 'true', v.canvas)
    }
    if (process.env.WALK_TRACE) console.log('stroke', item.arrow, cursor, item.dir, (await view()).press)
    for (let i = 0; i < 100; i++) {
      await event('move', cursor.map((a, k) => a + item.dir[k] * 12))
      let next = await view()
      if (next.step !== v.step || !next.arrows.some(a => a.arrow === item.arrow)) {
        next = await settled()
        heldStroke = continuedArrow(item, next.arrows)
        if (!heldStroke) await event('up')
        else if (tool) await moveTo(heldStroke.xy)
        return
      }
    }
    throw Error('沿可见箭头拖动后没有推进 ' + item.arrow)
  }
  async function turn(v, item) {
    const { visible, blocked } = await measure('turnVisibility', item.part, item.handle, ...item.xy, true)
    assert(visible >= 7, `旋拧处被遮挡 ${item.handle}（可见 ${visible}/9 点，遮挡物 ${[...new Set(blocked)].join('、')}）`)
    await press(item, false, v.canvas)
    const [cx, cy] = item.xy
    const radius = turnRadius(item.xy, v.canvas, randomTurn)
    const towards = cx < (v.canvas.left + v.canvas.right) / 2 ? 0 : Math.PI
    for (let i = 0; i <= 12 * 9; i++) {
      const angle = towards + i * item.direction * Math.PI / 6
      await event('move', [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)])
      if (i > 0 && i % 12 === 0) {
        const next = await view()
        if (process.env.WALK_TRACE) console.log('turn', i, next.turns.map(a => a.id), next.hint)
        if (!next.turns.some(t => t.id === item.id && t.part === item.part)) { await event('up'); return }
      }
    }
    throw Error('按箭头转动后仍未完成 ' + item.handle)
  }
  async function drop(v) {
    const start = v.source ?? v.tray
    assert(start, '目标有提示，拿取处无提示')
    assert(!v.source?.edge, '零件位于画面外')
    const big = v.large
    if (mode.seed === 1 && rows.at(-1).drops.length) {
      await photograph(String(v.number).padStart(2, '0') + '-' + v.step + '-pickup-' + start.part)
    }
    await press(start, big && !start.tray, v.canvas)
    const from = cursor
    // A loose part sharing a gesture handle transfers to the hand after a short pull.
    if (!start.tray && !(await view()).carried) {
      const toward = v.target.xy.map((a, i) => a - from[i])
      await moveTo(from.map((a, i) => a + 18 * toward[i] / Math.hypot(...toward)), 3)
    }
    const carried = await settled()
    assert.equal(carried.carried, start.part, '拿起的零件与提示不一致')
    if (mode.seed === 1 && carried.camera.some((value, i) => Math.abs(value - v.camera[i]) > 1e-5)) {
      await photograph(String(v.number).padStart(2, '0') + '-' + v.step + '-hold-' + start.part)
    }
    const target = carried.target
    assert(target && !target.edge, '拿起后目的地不可见 ' + JSON.stringify(target))
    let end = target.xy
    let offset = 0
    const desk = carried.desk
    if (desk) {
      for (let i = 0; i < 300; i++) {
        const xy = [v.canvas.left + (.05 + .9 * random()) * v.canvas.width, v.canvas.top + (.1 + .85 * random()) * v.canvas.height]
        const front = await measure('hit', ...xy)
        if (!front?.names.includes('work-surface') || Math.hypot(xy[0] - from[0], xy[1] - from[1]) <= 50) continue
        await moveTo(xy)
        await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        if ((await view()).previewSlot === target.slot) { end = xy; break }
      }
      assert(end !== target.xy, '没有找到空桌面')
    } else {
      const distance = target.kind === 'plug' ? 25 : big ? 80 : 0
      offset = distance
      // Offset towards the middle of the visible work area.
      const angle = Math.atan2(v.canvas.top + v.canvas.height / 2 - end[1], v.canvas.left + v.canvas.width / 2 - end[0])
      const offsetAt = theta => target.xy.map((a, i) => a + distance * [Math.cos(theta), Math.sin(theta)][i])
      end = offsetAt(angle)
      if (big) end = await chooseOffset(target.xy, distance, random, carried.canvas, xy => measure('inDropZone', xy))

    }
    if (process.env.WALK_TRACE) console.log('drop', start.part, from, target.xy, end, carried.receiver, await measure('hit', ...end))
    if (!desk) await moveTo(end)
    await event('up')
    rows.at(-1).drops.push({ from, to: end, cue: target.xy, offset: desk ? '空桌面' : offset })
  }
  async function showBiosReadout() {
    // Follow the completion panel's instruction to read the self-test result.
    for (let i = 0; i < 15; i++) {
      const pane = await evaluate(`(() => {
        const panel = document.querySelector('.guide-panel').getBoundingClientRect()
        const readout = document.querySelector('.post-monitor strong').getBoundingClientRect()
        return { seen: readout.top >= panel.top && readout.bottom <= panel.bottom,
          x: panel.left + panel.width * .55, top: panel.top, height: panel.height }
      })()`)
      if (pane.seen) return
      const start = [pane.x, pane.top + pane.height * .85]
      if (mode.touch) {
        await event('down', start)
        await moveTo([pane.x, pane.top + pane.height * .25], 8)
        await event('up')
      } else {
        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: start[0], y: start[1], deltaX: 0, deltaY: 120 })
      }
      await delay(200)
    }
    assert.fail('开机自检面板没有滚动到可见的 BIOS 读数')
  }
  try {
    await evaluate('(' + startCameraMeter.toString() + ')()')
    await delay(900)
    let v = await settled()
    const stepCount = await evaluate("document.querySelectorAll('.step-list li').length")
    if (original) assert.equal(stepCount, 66)
    if (singleStep) lastNumber = v.number - 1
    for (;;) {
      if (client.errors.length) throw Error(client.errors.join('\n'))
      if (singleStep && rows.length && rows[0].step !== v.step) {
        const camera = measureCamera(await evaluate('window.__cameraMeter.samples')).get(rows[0].step)
        if (camera) console.log('步内镜头', rows[0].step, camera.within.toFixed(2))
        return rows
      }
      if (v.bios && !v.step) {
        await showBiosReadout()
        await photograph(String(stepCount + 1) + '-BIOS')
        break
      }
      if (!v.step) {
        for (let i = 0; i < 80 && !v.bios; i++) { await delay(100); v = await view() }
        assert(v.bios, '没有进入 BIOS')
        continue
      }
      if (lastNumber !== v.number) {
        assert.equal(v.number, lastNumber + 1, '步骤顺序')
        await evaluate('window.__cameraMeter.settled(' + JSON.stringify(v.step) + ')')
        lastNumber = v.number
        interactions = 0
        lastTurn = undefined
        turnsMade.clear()
        console.log(mode.width, v.number, v.step, v.title)
        await photograph(String(v.number).padStart(2, '0') + '-' + v.step)
        rows.push({ number: v.number, step: v.step, title: v.title, drops: [], bodyPresses: [] })
      }
      assert(++interactions <= 45, '步骤没有推进 ' + JSON.stringify(v))
      if (v.source && v.target) {
        const { ring: a } = v.source, { ring: b } = v.target
        const separation = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2)
        assert(separation >= (a.width + b.width) / 2, '两个提示环重叠 ' + v.step)
        if (v.target.leader) rows.at(-1).separated = true
      }
      const signature = v => JSON.stringify([v.step, v.arrows.map(a => a.arrow), v.turns.map(t => t.id), v.source?.part, v.target?.slot ?? v.target?.handle, v.tray?.part, v.highlights.map(h => h.handle), v.camera.map(a => +a.toFixed(3))])
      const before = signature(v)
      if (v.arrows.length) await linear(v, held && heldStroke ? continuedArrow(heldStroke, v.arrows) ?? v.arrows[0] : v.arrows[0])
      else if (v.turns.length) {
        const alternatives = v.turns.filter(t => t.handle !== lastTurn?.handle)
        const candidates = alternatives.length ? alternatives : v.turns
        const distance = t => lastTurn ? Math.hypot(t.xy[0] - lastTurn.xy[0], t.xy[1] - lastTurn.xy[1]) : 0
        const screw = [...candidates].sort((a, b) =>
          (turnsMade.get(a.handle) ?? 0) - (turnsMade.get(b.handle) ?? 0) || distance(b) - distance(a))[0]
        await turn(v, screw)
        turnsMade.set(screw.handle, (turnsMade.get(screw.handle) ?? 0) + 1)
        lastTurn = screw
      }
      else if (v.target && (v.tray || v.source)) await drop(v)
      else {
        const item = v.highlights.find(h => !h.handle.startsWith('SLOT_'))
        assert(item, '没有可操作的可见提示 ' + JSON.stringify(v))
        await press(item, false, v.canvas)
        await event('up')
      }
      v = await settled()
      assert(signature(v) !== before, "操作后引导没有推进 " + v.step + " " + v.hint)
    }
    assert.equal(rows.length, stepCount)
    const meter = measureCamera(await evaluate('window.__cameraMeter.samples'))
    const excessMotion = rows.flatMap(row => {
      const camera = meter.get(row.step)
      return camera && camera.within > (exceptions[row.step]?.max ?? 15) ? [[row.step, camera.within.toFixed(2)]] : []
    })
    if (excessMotion.length) console.warn('超过步内镜头预算', JSON.stringify(excessMotion))
    for (const row of rows) {
      row.camera = meter.get(row.step)
      assert(row.camera, '缺少镜头采样 ' + row.step)
      for (const { path, net } of row.camera.transitions) {
        assert(path <= net + 10, row.step + ' 镜头绕远 ' + JSON.stringify({ path, net }))
      }
      assert(row.camera.within <= (exceptions[row.step]?.max ?? 15), row.step + ' 步内转动 ' + row.camera.within)
    }
    return rows
  } catch (error) {
    if (held) await event('up')
    await photograph('failure')
    console.error(JSON.stringify(await view()))
    throw error
  }
}
