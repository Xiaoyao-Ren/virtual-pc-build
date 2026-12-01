import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
const glbMagic = 0x46546c67
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
class PermanentHttpError extends Error {}

async function download(url: string, reload: boolean, priority: RequestPriority) {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout>
  function received() {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(), 20_000)
  }
  received()
  try {
    const response = await fetch(url, { signal: controller.signal, cache: reload ? 'reload' : 'default', priority })
    if (!response.ok || !response.body) {
      const message = 'HTTP ' + response.status
      if (response.status !== 429 && response.status < 500) throw new PermanentHttpError(message)
      throw Error(message)
    }
    const reader = response.body.getReader()
    const chunks: BlobPart[] = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.byteLength) {
        received()
        chunks.push(value)
      }
    }
    return new Blob(chunks)
  } finally {
    clearTimeout(timer!)
    controller.abort()
  }
}

async function parse(body: Blob, url: string) {
  let bytes: ArrayBuffer
  const prefix = new Uint8Array(await body.slice(0, 2).arrayBuffer())
  // Fetch may already have decoded Content-Encoding, even for a .gz URL.
  if (prefix[0] === 0x1f && prefix[1] === 0x8b) {
    bytes = await new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  } else bytes = await body.arrayBuffer()
  const header = new DataView(bytes)
  if (bytes.byteLength < 12 || header.getUint32(0, true) !== glbMagic ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== bytes.byteLength) throw Error('Invalid GLB')
  return loader.parseAsync(bytes, url.slice(0, url.lastIndexOf('/') + 1))
}

export async function loadModelFile(url: string, reload = false, priority: RequestPriority = 'auto', onBackoff?: () => void) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await parse(await download(url, reload || attempt > 0, priority), url)
    } catch (error) {
      if (error instanceof PermanentHttpError || attempt === 4) throw error
      onBackoff?.()
      await sleep(500 * 2 ** attempt)
    }
  }
}
