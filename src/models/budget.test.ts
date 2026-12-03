import { readdirSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { legacySelections } from '../content/catalog'
import { MODEL_BUDGETS, SCENE_BUDGET } from './budgets'
import { glbStats } from './glbStats'

const names = readdirSync('public/models').filter(file => file.endsWith('.glb')).map(file => file.slice(0, -4))
type Stats = Awaited<ReturnType<typeof glbStats>>
const models = new Map<string, Stats>()

beforeAll(async () => {
  await Promise.all(names.map(async name => {
    models.set(name, await glbStats(`public/models/${name}.glb`))
  }))
})

function withinBudget(name: string, actual: Stats, limit: Stats) {
  for (const key of ['draws', 'triangles', 'bytes'] as const) {
    expect.soft(actual[key], `${name} ${key}`).toBeLessThanOrEqual(limit[key])
  }
}

it.each(names)('%s.glb 有预算且所有实测值均在上限内', name => {
  expect(MODEL_BUDGETS).toHaveProperty([name])
  withinBudget(name, models.get(name)!, MODEL_BUDGETS[name])
})

it('adds no draw calls or triangles for the desk mounting frames', () => {
  expect(models.get('bench')).toMatchObject({ draws: 0, triangles: 0 })
})

const selections = legacySelections

it.each(selections)('按 $gpu + $psu 配置中实际加载的零件计入整机预算', selection => {
  const scene = { draws: 0, triangles: 0, bytes: 0 }
  for (const { model } of buildContent(selection).parts) {
    const stats = models.get(model)
    expect(stats, `缺少 ${model}.glb`).toBeDefined()
    scene.draws += stats!.draws
    scene.triangles += stats!.triangles
    scene.bytes += stats!.bytes
  }
  withinBudget('整机', scene, SCENE_BUDGET)
})
