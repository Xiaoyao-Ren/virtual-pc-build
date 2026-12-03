import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { gzipSync, gunzipSync } from 'node:zlib'
import { launch } from './chrome.mjs'
import { checkLayouts, measureReady } from './measurements.mjs'
import { pickConfiguration } from './configure.mjs'

const files = new Map()
for (const file of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue
  const path = join(file.parentPath, file.name)
  files.set('/' + path.slice(path.lastIndexOf('dist/') + 5), await readFile(path))
}
const gz = [...files.keys()].filter(p => p.endsWith('.glb.gz'))
assert(gz.length, '先执行 npm run build')
for (const p of gz) {
  const name = p.split('/').pop().split('.')[0]
  const raw = await readFile('public/models/' + name + '.glb')
  const fallback = [...files.keys()].find(k => k.startsWith('/models/' + name + '.') && k.endsWith('.glb'))
  assert.deepEqual(gunzipSync(files.get(p)), raw)
  assert.deepEqual(files.get(fallback), raw)
}
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }
const online = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
// The original 66-step machine requests exactly these 39 distinct models.
const originalModelCount = 39
const selectedFailures = {
  gpu404: { config: 'v1.pulse9060xt.rm1000x', part: 'gpu', model: 'gpu_pulse9060xt', label: '9060 XT',
    gpu: 'gpu_pulse9060xt', psu: 'psu_rm1000x', count: originalModelCount },
  sata404: { config: 'v3.r9800x3d.north.nautilus240.pulse9070xt.rm850x.fury32.nm790-evo870', part: 'sataDisk',
    model: 'sata_870_evo', label: '870 EVO', gpu: 'gpu_pulse9070xt', psu: 'psu_rm850x', count: 48 },
}
const selected = process.argv.slice(2)
const cases = ['reset', 'truncated', '404', 'board404', 'gpu404', 'sata404', '503', 'encoded', 'raw', 'offline', 'slow']
assert(selected.every(c => cases.includes(c)))

async function until(client, expression, timeout = 30000) {
  const end = Date.now() + timeout
  do {
    const value = await client.evaluate('Boolean(' + expression + ')')
    if (value) return value
    await delay(80)
  } while (Date.now() < end)
  throw Error('等待超时 ' + expression + ' ' + JSON.stringify(client.errors))
}

async function verify(kind) {
  const requests = new Map()
  const selection = selectedFailures[kind]
  const count = selection?.count ?? originalModelCount
  const target = selection?.model ?? (kind === 'board404' ? 'motherboard_am5_atx' : 'cpu_am5')
  let recovered = false, cutConnection
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    let bytes = files.get(path === '/' ? '/index.html' : path)
    if (!bytes) { res.writeHead(404).end(); return }
    if (path.startsWith('/models/')) {
      const n = 1 + (requests.get(path) ?? 0)
      requests.set(path, n)
      if (path.startsWith('/models/' + target + '.') && !recovered) {
        if (['404', 'board404', 'gpu404', 'sata404', '503'].includes(kind)) { res.writeHead(kind === '503' ? 503 : 404).end(); return }
        if (n === 1 && (kind === 'reset' || kind === 'offline')) {
          res.writeHead(200, { 'Content-Length': bytes.length })
          res.write(bytes.subarray(0, 128))
          cutConnection = () => res.socket?.resetAndDestroy()
          if (kind === 'reset') setTimeout(cutConnection, 40)
          return
        }
        if (n === 1 && kind === 'truncated') bytes = bytes.subarray(0, bytes.length >> 1)
      }
      if (kind === 'encoded' && path.endsWith('.gz')) res.setHeader('Content-Encoding', 'gzip')
    } else if (['.js', '.css'].includes(extname(path))) {
      res.setHeader('Content-Encoding', 'gzip')
      bytes = gzipSync(bytes)
    }
    res.writeHead(200, { 'Content-Type': types[path === '/' ? '.html' : extname(path)] ?? 'application/octet-stream',
      'Content-Length': bytes.length }).end(bytes)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  const client = await launch()
  try {
    const { send, evaluate } = client
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await send('Network.setCacheDisabled', { cacheDisabled: true })
    if (kind === 'raw') await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.DecompressionStream = undefined' })
    if (kind === 'slow') await send('Network.emulateNetworkConditions', { ...online, latency: 300, downloadThroughput: 125000, uploadThroughput: 125000 })
    await send('Page.navigate', { url: selection ? url : url + '/?guide=1' })
    if (selection) await pickConfiguration(client, true, selection.config)
    await until(client, "document.querySelector('canvas')")
    await evaluate("window.firstCanvas = document.querySelector('canvas'); true")
    const attemptsSoFar = () => [...requests].find(([p]) => p.startsWith('/models/' + target + '.'))?.[1]
    if (kind === 'board404') {
      await until(client, "document.querySelector('.model-loading progress')?.value === " + (originalModelCount - 1))
      assert.equal(attemptsSoFar(), 1)
      assert(await evaluate("!document.querySelector('.gesture-arrow') && !!document.querySelector('.tray-part[data-part=cpu]:enabled')"))
      recovered = true
      await evaluate("document.querySelector('.model-failure button').click()")
    }
    const first = await measureReady(client, true)
    const step = "document.querySelector('.gesture-arrow:not([hidden])')?.dataset.arrow"
    await until(client, step)
    const afterStroke = await evaluate(step)
    const progress = "document.querySelector('.model-loading progress')"
    const complete = "!document.querySelector('.model-loading')"
    if (kind === 'slow') {
      assert(await evaluate("document.querySelector('.model-loading.compact progress')?.value > 0"))
    }
    if (selection) {
      const part = '.tray-part[data-part="' + selection.part + '"]'
      await until(client, `document.querySelector('.model-failure button') && document.querySelector('${part}:disabled')`)
      assert.equal(attemptsSoFar(), 1)
      recovered = true
      await evaluate("document.querySelector('.model-failure button').click()")
      await until(client, `document.querySelector('${part}:enabled')?.textContent.includes(${JSON.stringify(selection.label)})`)
      assert.equal(await evaluate(step), afterStroke)
      assert.equal(await evaluate("new URL(location.href).searchParams.get('config')"), selection.config)
    }
    if (kind === 'offline') {
      await until(client, progress + '?.value === ' + (originalModelCount - 1))
      await send('Network.emulateNetworkConditions', { ...online, offline: true })
      cutConnection()
      await until(client, "document.querySelector('.model-failure button')")
      assert(client.errors.some(error => error.includes('ERR_INTERNET_DISCONNECTED')), '未触发浏览器离线错误')
      await send('Network.emulateNetworkConditions', online)
    }
    if (['404', '503', 'offline'].includes(kind)) {
      await until(client, "document.querySelector('.model-failure')?.textContent.includes('有 1 个模型没加载出来')")
      assert.equal(attemptsSoFar(), kind === '503' ? 5 : 1)
      assert.equal(await evaluate(step), afterStroke)
      await evaluate("document.querySelector('.step-list li:nth-child(3) button').click()")
      await until(client, "document.querySelector('.step-number')?.textContent.startsWith('第 3 步')")
      assert(await evaluate("document.querySelector('.tray-part[data-part=cpu]').disabled && !document.querySelector('.step-cue:not([hidden])')"))
      assert(await evaluate(`(() => {
        const r = document.querySelector('.model-failure button').getBoundingClientRect()
        const f = document.querySelector('.framing-toggle').getBoundingClientRect()
        return r.height >= 44 && r.width >= 44 && r.top >= f.bottom &&
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.textContent === '重试'
      })()`))
      // Keep the layout check on the actual failure UI and restore the device before retry.
      if (kind === '404') {
        await checkLayouts(client)
        await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
      }
      recovered = true
      await evaluate("document.querySelector('.model-failure button').click()")
      await until(client, "document.querySelector('.tray-part[data-part=cpu]:enabled[aria-current=step]') && document.querySelector('.step-cue:not([hidden])')")
      assert(await evaluate("document.querySelector('.step-number').textContent.startsWith('第 3 步')"))
    }
    await until(client, complete, 90000)
    assert(await evaluate("window.firstCanvas === document.querySelector('canvas')"))
    assert.deepEqual([...requests.keys()].slice(0, 2).map(p => p.split('/').at(-1).split('.')[0]).sort(),
      ['bench', 'motherboard_am5_atx'])
    assert.equal(requests.size, count)
    const selectedModels = [...requests.keys()].map(path => path.split('/').at(-1).split('.')[0])
    const gpuModels = [selection?.gpu ?? 'gpu_dual5060ti']
    if (kind === 'sata404') gpuModels.push('gpu_support_pulse')
    assert.deepEqual(selectedModels.filter(name => name.startsWith('gpu_')).sort(), gpuModels.sort())
    assert.deepEqual(selectedModels.filter(name => name.startsWith('psu_rm')), [selection?.psu ?? 'psu_rm850x'])
    if (kind === 'sata404') {
      for (const name of ['cpu_ryzen_9800x3d', 'nautilus_240_radiator', 'nautilus_am5_pump', 'dimm_fury_16',
        'gpu_support_pulse', 'ssd_m2_2280', 'sata_870_evo', 'sata_tray25', 'sata_data', 'sata_psu6', 'sata_power15']) {
        assert(selectedModels.includes(name), '缺少所选型号 ' + name)
      }
      assert(!selectedModels.includes('sata_tray35') && !selectedModels.includes('nautilus_360_radiator'))
    }
    assert([...requests.keys()].every(p => kind === 'raw' ? p.endsWith('.glb') : p.endsWith('.glb.gz')))
    const attempts = ['reset', 'truncated', '404', 'board404', 'gpu404', 'sata404', 'offline'].includes(kind) ? 2 : kind === '503' ? 6 : 1
    assert.equal(attemptsSoFar(), attempts)
    assert.equal([...requests.values()].reduce((a, b) => a + b), count - 1 + attempts)
    if (kind === 'encoded') {
      await evaluate("document.querySelector('button[aria-haspopup=dialog]').click()")
      assert(await evaluate("document.activeElement === document.querySelector('dialog button')"))
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await until(client, "!document.querySelector('dialog').open && document.activeElement.matches('button[aria-haspopup=dialog]')")
    }
    const expectedErrors = {
      reset: /ERR_CONNECTION_RESET|ERR_CONTENT_LENGTH_MISMATCH/, '404': /\b404\b/, board404: /\b404\b/, gpu404: /\b404\b/, sata404: /\b404\b/, '503': /\b503\b/,
      offline: /ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|ERR_CONTENT_LENGTH_MISMATCH|ERR_NETWORK_CHANGED/,
    }
    assert.deepEqual(client.errors.filter(message => !expectedErrors[kind]?.test(message)), [])
    console.log(JSON.stringify({ kind, files: requests.size, target, targetRequests: attemptsSoFar(), ...first, expectedNetworkErrors: client.errors.length }))
  } finally {
    await client.close()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

for (const kind of selected.length ? selected : cases) await verify(kind)
