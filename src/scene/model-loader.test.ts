import { gzipSync } from 'node:zlib'
import { afterEach, expect, it, vi } from 'vitest'
import { loadModelFile } from './model-loader'

const json = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ name: 'test' }] })
const chunk = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4))
const glb = new Uint8Array(20 + chunk.length)
const header = new DataView(glb.buffer)
for (const [i, v] of [0x46546c67, 2, glb.length, chunk.length, 0x4e4f534a].entries()) header.setUint32(i * 4, v, true)
glb.set(chunk, 20)
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it.each([true, false])('loads a gzip URL after HTTP decoding: %s', async decoded => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(decoded ? glb : gzipSync(glb))))
  expect((await loadModelFile('/models/test.abc.glb.gz')).scene.name).toBe('test')
})

it('retries resets, throttling, server errors and truncated GLBs with fresh requests', async () => {
  vi.useFakeTimers()
  const request = vi.fn().mockRejectedValueOnce(new TypeError('reset'))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(glb.slice(0, -1)))
    .mockResolvedValueOnce(new Response(glb))
  vi.stubGlobal('fetch', request)
  const loaded = loadModelFile('/models/test.glb')
  for (const [i, ms] of [500, 1000, 2000, 4000].entries()) {
    await vi.advanceTimersByTimeAsync(ms - 1)
    expect(request).toHaveBeenCalledTimes(i + 1)
    await vi.advanceTimersByTimeAsync(1)
  }
  expect((await loaded).scene.name).toBe('test')
  expect(request.mock.lastCall?.[1].cache).toBe('reload')
})

it('fails a 404 immediately', async () => {
  const request = vi.fn(async () => new Response(null, { status: 404 }))
  vi.stubGlobal('fetch', request)
  await expect(loadModelFile('/models/missing.glb')).rejects.toThrow('404')
  expect(request).toHaveBeenCalledTimes(1)
})

it('allows a slow response while bytes keep arriving', async () => {
  vi.useFakeTimers()
  let controller: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start(c) { controller = c } })
  const request = vi.fn(async (_url: string, options: RequestInit) => {
    options.signal!.addEventListener('abort', () => controller.error(Error('timeout')))
    return new Response(body)
  })
  vi.stubGlobal('fetch', request)
  const loaded = loadModelFile('/models/test.glb')
  for (const slice of [glb.slice(0, 10), glb.slice(10, 20), glb.slice(20)]) {
    await vi.advanceTimersByTimeAsync(15000)
    controller!.enqueue(slice)
  }
  controller!.close()
  expect((await loaded).scene.name).toBe('test')
  expect(request).toHaveBeenCalledTimes(1)
})

it('aborts a stalled attempt and starts another after backoff', async () => {
  vi.useFakeTimers()
  const request = vi.fn().mockImplementationOnce((_url, options: RequestInit) => new Promise((_resolve, reject) => {
    options.signal!.addEventListener('abort', () => reject(options.signal!.reason))
  })).mockResolvedValueOnce(new Response(glb))
  vi.stubGlobal('fetch', request)
  const loaded = loadModelFile('/models/test.glb')
  await vi.advanceTimersByTimeAsync(20_499)
  expect(request).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect((await loaded).scene.name).toBe('test')
  expect(request).toHaveBeenCalledTimes(2)
})
