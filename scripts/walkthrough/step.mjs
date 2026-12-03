import assert from 'node:assert/strict'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { launch } from './chrome.mjs'
import { walk } from './driver.mjs'

// Isolate a camera or hardware regression at the beginning of a documented assembly step.
const steps = process.argv.slice(2)
assert(steps.length, '请提供要检查的步骤 ID')
const url = process.env.WALKTHROUGH_URL ?? 'http://127.0.0.1:4173'
const config = process.env.WALKTHROUGH_CONFIG ?? 'v2.z790.rtx5090fe.rm1000x'
const width = Number(process.env.WALKTHROUGH_WIDTH ?? 1440)
assert(width === 390 || width === 1440, '宽度须为 390 或 1440')
const touch = width === 390
const mode = { width, height: touch ? 844 : 800, touch, seed: 2 }
const client = await launch()
let failures = 0
try {
  await client.send('Emulation.setDeviceMetricsOverride', { width, height: mode.height, deviceScaleFactor: 1, mobile: touch })
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 })
  for (const step of steps) {
    const folder = join('.superpowers/sdd/plan10c-steps', config, touch ? '390' : '', step)
    await mkdir(folder, { recursive: true })
    try {
      client.errors.length = 0
      await client.send('Page.navigate', {url: url + '/?e2e=1&config=' + config + '&step=' + step})
      for (let i = 0; i < 200 && !await client.evaluate('!!window.__bench'); i++) await delay(50)
      assert.equal(await client.evaluate('window.__bench.snapshot().step'), step, '指定步骤没有成为当前操作')
      await walk(client, mode, folder, false, true)
      await rm(join(folder, 'failure.png'), { force: true })
      console.log('通过', step)
    } catch (error) {
      failures++
      console.error('未通过', step, error.message)
    }
  }
} finally { await client.close() }
if (failures) process.exitCode = 1
