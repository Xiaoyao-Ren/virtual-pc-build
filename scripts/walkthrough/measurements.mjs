import assert from 'node:assert/strict'

// Cold launch of the production page, with no instrumentation query parameter.
// Confirm readiness by executing the first visible lever stroke with the real input device.
export async function measureReady({ evaluate, send }, touch) {
  const first = await evaluate(`new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('初始交互提示未出现')), 60000)
    let cueMs, previous, stableSince
    function check() {
      const el = document.querySelector('.gesture-arrow:not([hidden])')
      if (el?.style.transform && el.getBoundingClientRect().width) {
        cueMs ??= Math.round(performance.now())
        const { left: x, top: y } = el.parentElement.getBoundingClientRect()
        const state = [x.toFixed(2), y.toFixed(2), el.style.transform].join(',')
        if (previous !== state) { previous = state; stableSince = performance.now() }
        if (performance.now() - stableSince >= 150 && document.elementFromPoint(x, y)?.tagName === 'CANVAS') {
          clearTimeout(timeout)
          resolve({ x, y, angle: parseFloat(el.style.transform.slice(7)), arrow: el.dataset.arrow,
            cueMs, probeExposed: '__bench' in window })
          return
        }
      }
      requestAnimationFrame(check)
    }
    check()
  })`)
  assert.equal(first.probeExposed, false)
  for (let i = 0; i < 25; i++) {
    const x = first.x + i * 8 * Math.cos(first.angle), y = first.y + i * 8 * Math.sin(first.angle)
    if (touch) {
      await send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y, id: 1 }] })
    } else {
      await send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed', button: 'left', buttons: 1, clickCount: i ? 0 : 1, x, y })
    }
    const accepted = await evaluate(`document.querySelector('.gesture-arrow:not([hidden])')?.dataset.arrow`)
    if (accepted && accepted !== first.arrow) {
      const interactiveMs = await evaluate('Math.round(performance.now())')
      if (touch) await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 })
      return { cueMs: first.cueMs, interactiveMs, probeExposed: false }
    }
  }
  assert.fail('普通生产地址出现引导，但首个真实输入没有推进')
}

export async function checkLayouts({ evaluate, send }) {
  const sizes = [[900, 700], [1136, 760], [1500, 900], [390, 844], [375, 667], [320, 300]]
  const results = []
  for (const [width, height] of sizes) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 390 })
    const result = await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      const controls = [...document.querySelectorAll('button,select,label,summary,.post-panel a')]
        .filter(el => el.checkVisibility() && el.getClientRects().length)
      const small = controls.filter(el => {
        const r = el.getBoundingClientRect()
        return r.width < 44 || r.height < 44
      }).map(el => el.textContent.trim().slice(0, 30))
      const covered = controls.filter(el => el.closest('.top-bar, .framing-toggle')).filter(el => {
        const r = el.getBoundingClientRect()
        return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }).map(el => el.getAttribute('aria-label') || el.textContent.trim())
      resolve({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, small, covered })
    })))`)
    results.push({ width, height, ...result })
    assert.deepEqual(result.covered, [], '工具栏控件被遮挡 @' + width)
    assert.equal(result.scroll, width, '页面横向溢出 ' + JSON.stringify(result))
    assert.deepEqual(result.small, [], 'HTML 控件小于 44 CSS px @' + width)
  }
  return results
}
