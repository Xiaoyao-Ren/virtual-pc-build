import { createHash } from 'node:crypto'
import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16)

/** @returns {import('vite').Plugin} */
export function modelAssets() {
  const files = new Map()
  const originals = []
  return {
    name: 'hashed-models',
    apply: 'build',
    async config() {
      const manifest = {}
      for (const file of (await readdir('public/models')).filter(file => file.endsWith('.glb')).sort()) {
        const model = file.slice(0, -4)
        const raw = await readFile(join('public/models', file))
        const gzip = gzipSync(raw, { level: 9 })
        const names = { raw: model + '.' + hash(raw) + '.glb', gzip: model + '.' + hash(gzip) + '.glb.gz' }
        manifest[model] = names
        files.set(names.raw, raw)
        files.set(names.gzip, gzip)
        originals.push(file)
      }
      return { define: { __MODEL_MANIFEST__: JSON.stringify(manifest) } }
    },
    generateBundle() {
      for (const [name, source] of files) this.emitFile({ type: 'asset', fileName: 'models/' + name, source })
    },
    async writeBundle({ dir }) {
      // Vite also copies the development URLs from public/ into the output.
      await Promise.all(originals.map(file => rm(join(dir, 'models', file), { force: true })))
    },
  }
}
