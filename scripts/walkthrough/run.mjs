import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { preview } from 'vite'
import { launch } from './chrome.mjs'
import { checkLayouts, measureReady } from './measurements.mjs'
import { walk } from './driver.mjs'

const output = '.superpowers/sdd/2026-11-30-plan7-镜头/after'
const modes = [{ width: 1440, height: 800, touch: false }, { width: 390, height: 844, touch: true }]
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
try {
  const url = process.env.WALKTHROUGH_URL || 'http://127.0.0.1:' + server.httpServer.address().port
  assert.equal(new URL(url).origin, url, 'WALKTHROUGH_URL 只接受不带路径或参数的站点源')
  const width = process.env.WALKTHROUGH_WIDTH
  assert(!width || modes.some(m => m.width === Number(width)), '宽度须为 390 或 1440')
  const seeds = process.env.WALKTHROUGH_SEED ? [Number(process.env.WALKTHROUGH_SEED)] : [1, 2, 3]
  assert(seeds.every(Number.isSafeInteger), '种子须为整数')
  const runs = await Promise.allSettled(seeds.map(async seed => {
    for (const device of modes) {
      const mode = { ...device, seed }
      if (process.env.WALKTHROUGH_WIDTH && Number(process.env.WALKTHROUGH_WIDTH) !== mode.width) continue
      const folder = join(output, process.env.WALKTHROUGH_URL ? 'development' : '', 'seed-' + seed, String(mode.width))
      await mkdir(folder, { recursive: true })
      await rm(join(folder, 'run.json'), { force: true })
      const client = await launch()
      try {
        const { send, evaluate } = client
        await send('Emulation.setDeviceMetricsOverride', { width: mode.width, height: mode.height, deviceScaleFactor: 1, mobile: mode.touch })
        await send('Emulation.setTouchEmulationEnabled', { enabled: mode.touch, maxTouchPoints: 5 })
        await send('Network.setCacheDisabled', { cacheDisabled: true })
        await send('Page.navigate', { url })
        const ready = await measureReady(client, mode.touch)
        const initialLayouts = await checkLayouts(client)
        await send('Emulation.setDeviceMetricsOverride', { width: mode.width, height: mode.height, deviceScaleFactor: 1, mobile: mode.touch })
        await send('Page.navigate', { url: url + '/?e2e=1' })
        await delay(150)
        const steps = await walk(client, mode, folder)
        const transfer = await evaluate(`performance.getEntriesByType('resource').reduce((totals, e) => {
          const path = new URL(e.name).pathname
          const ext = path.endsWith('.glb.gz') ? 'glb' : path.split('.').pop()
          if (ext === 'js' || ext === 'glb') {
            totals[ext] += e.transferSize
            totals[ext + 'Requests']++
          }
          return totals
        }, { js: 0, glb: 0, jsRequests: 0, glbRequests: 0 })`)
        if (!process.env.WALKTHROUGH_URL) {
          const names = await evaluate("performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(path => path.includes('/models/'))")
          assert(names.length > 0 && names.every(path => path.endsWith('.glb.gz')), '生产走查必须传输压缩模型')
          assert.equal(new Set(names).size, names.length)
        }
        const bytes = transfer.js + transfer.glb
        const layouts = await checkLayouts(client)
        assert.deepEqual(client.errors, [])
        const result = { mode, ...ready, transfer, bytes, initialLayouts, layouts, steps, warnings: client.warnings, errors: client.errors }
        console.log(JSON.stringify({ ...result, steps: steps.length }))
        await writeFile(join(folder, 'run.json'), JSON.stringify(result, null, 2))
        await rm(join(folder, 'failure.png'), { force: true })
      } finally { await client.close() }
    }
  }))
  const failures = runs.filter(run => run.status === 'rejected')
  if (failures.length) throw new AggregateError(failures.map(run => run.reason), '走查失败')
} finally { await server.close() }
