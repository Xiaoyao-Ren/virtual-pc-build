import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const parts = join(root, 'blender/parts')
const outputRoot = process.env.MODEL_BUILD_ROOT ?? root
const models = join(outputRoot, 'public/models')
const previews = join(outputRoot, 'previews')
const blender = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'
const scripts = readdirSync(parts, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.py'))
  .map(entry => entry.name.slice(0, -3))
  .sort()
const requested = process.argv.slice(2)
const names = requested.length ? requested : scripts.filter(name => !name.startsWith('_'))

mkdirSync(models, { recursive: true })
mkdirSync(previews, { recursive: true })
for (const name of names) {
  const script = join(parts, name + '.py')
  if (!scripts.includes(name)) {
    console.error(`找不到零件脚本：${script}`)
    process.exitCode = 1
    break
  }
  const result = spawnSync(blender, [
    '-b', '--factory-startup', '--python-exit-code', '1', '-P', script,
    '--', '--out', join(models, name + '.glb'), '--preview', join(previews, name + '.png'),
  ], { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.signal ?? `退出码 ${result.status}`
    console.error(`构建失败：${script}（${reason}）`)
    process.exitCode = result.status || 1
    break
  }
}
