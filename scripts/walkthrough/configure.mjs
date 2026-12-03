import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

async function clickVisible(client, selector, touch) {
  const point = await client.evaluate(`(async () => {
    const element = document.querySelector(${JSON.stringify(selector)})
    if (!element) throw Error('找不到选项 ' + ${JSON.stringify(selector)})
    const target = element.closest('label') ?? element
    target.scrollIntoView({ block: 'center' })
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const r = target.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })()`)
  if (touch) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', buttons: 1, clickCount: 1 })
    await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', buttons: 0, clickCount: 1 })
  }
}

export async function pickConfiguration(client, touch, config) {
  const [version, ...parts] = config.split('.')
  const [cpu, chassis, cooler, gpu, psu, memory, storage] = version === 'v3' ? parts :
    version === 'v2' && parts[0] === 'z790' ? ['i714700k', 'northxl', 'nautilus360', ...parts.slice(1), 'ddr5', 'nm790'] :
    ['r7700x', 'north', 'ba120', ...parts.slice(-2), 'ddr5', 'nm790']
  const until = async expression => {
    for (let attempt = 0; attempt < 450; attempt++) {
      if (await client.evaluate(expression)) return
      await delay(100)
    }
    throw Error('等待配置页超时 ' + expression)
  }
  await until("!!document.querySelector('.start-build')")
  // Headless Chrome does not expose macOS's native popup menu over CDP.
  // Select on the HTML control and deliver the same input/change events as a committed option.
  for (const [name, value] of Object.entries({ cpu, cooler, memory, storage })) {
    const selected = await client.evaluate(`(() => {
      const control = document.querySelector('select[name="${name}"]')
      control.value = ${JSON.stringify(value)}
      control.dispatchEvent(new Event('input', {bubbles:true}))
      control.dispatchEvent(new Event('change', {bubbles:true}))
      return control.value
    })()`)
    assert.equal(selected, value)
  }
  for (const [name, value] of Object.entries({ chassis, gpu, psu })) {
    await clickVisible(client, `input[name="${name}"][value="${value}"]`, touch)
  }
  const entered = await client.evaluate("document.querySelector('.start-build').href")
  assert.equal(new URL(entered).searchParams.get('config'), config)
  const paths = await client.evaluate("performance.getEntriesByType('resource').map(e => new URL(e.name).pathname)")
  assert.deepEqual(paths.filter(path => path.includes('/models/') || /\/(three-core|three-renderer|react-three-fiber)-/.test(path)), [])
  assert(await client.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'), '选配页出现横向溢出')
  assert(await client.evaluate("Promise.all([...document.querySelectorAll('.build-picker img')].map(image => image.decode())).then(() => true)"), '配件缩略图加载失败')
  await clickVisible(client, '.start-build', touch)
  await until("!!document.querySelector('.workbench')")
}
