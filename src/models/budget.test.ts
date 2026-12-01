import { readdirSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { am5Content } from '../content/am5'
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

it('按内容中的实际零件数量累计整机预算', () => {
  const scene = { draws: 0, triangles: 0, bytes: 0 }
  const inventory = am5Content.parts.map(part => part.model)
  // Count the complete case, cables and GPU hardware before each lesson registers its parts.
  // Once registered, each real instance already occupies its place in this count.
  const assembly = {
    case_north: 1, case_glass_panel: 1, standoff: 8, standoff_locator: 1, mb_screws: 1,
    psu_rm850x: 1, psu_bracket: 1, psu_screws: 1,
    eps_psu_8pin: 1, eps_cpu_4p4: 1,
    atx24_psu_18: 1, atx24_psu_10: 1, atx24_mb: 1,
    gpu_dual5060ti: 1, pci_cover: 2, pcie_psu_8pin: 1, pcie_gpu_6p2: 1,
    fp_2pin: 2, fp_usb3: 1, fp_usbc: 1, fp_hda: 1,
    fan_aspect12: 1, rear_fan_screws: 1,
    ac_outlet: 1, ac_plug_c13: 1, hdmi_plug: 1, monitor: 1,
    fan_plug_4pin: 4, // tower fan, both supplied front fans and the optional rear fan
  }
  for (const [model, required] of Object.entries(assembly)) {
    const registered = inventory.filter(name => name === model).length
    for (let i = registered; i < required; i++) inventory.push(model)
  }
  for (const model of inventory) {
    const stats = models.get(model)
    expect(stats, `缺少 ${model}.glb`).toBeDefined()
    scene.draws += stats!.draws
    scene.triangles += stats!.triangles
    scene.bytes += stats!.bytes
  }
  withinBudget('整机', scene, SCENE_BUDGET)
})
