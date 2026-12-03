import { configurationProblems, defaultSelection, graphicsCards, platforms, powerSupplies, cpus, chassisOptions, coolers, memories, storageOptions, selectedParts, type BuildSelection } from '../content/catalog'

type BuildRoute = { view: 'picker' | 'bench'; selection: BuildSelection; notice?: string }

export function encodeConfig(selection: BuildSelection): string {
  const p = selectedParts(selection)
  const base = selectedParts({ platform: p.platform, gpu: p.gpu, psu: p.psu })
  if (p.cpu === base.cpu && p.cooler === base.cooler && p.chassis === base.chassis &&
      p.memory === base.memory && p.storage === base.storage && ['dual5060ti','pulse9060xt','rtx5090fe'].includes(p.gpu)) {
    return p.platform === 'am5' && p.gpu !== 'rtx5090fe'
      ? ['v1', p.gpu, p.psu].join('.')
      : ['v2', p.platform, p.gpu, p.psu].join('.')
  }
  return ['v3', p.cpu, p.chassis, p.cooler, p.gpu, p.psu, p.memory, p.storage].join('.')
}

function isKey<T extends object>(table: T, value: string): value is Extract<keyof T, string> {
  return Object.hasOwn(table, value)
}

function decodeConfig(value: string): BuildSelection | null {
  const [version, ...fields] = value.split('.')
  if (version === 'v3') {
    const [cpu, chassis, cooler, gpu, psu, memory, storage] = fields
    if (fields.length !== 7 || !isKey(cpus, cpu) || !isKey(chassisOptions, chassis) || !isKey(coolers, cooler) ||
        !isKey(graphicsCards, gpu) || !isKey(powerSupplies, psu) || !isKey(memories, memory) || !isKey(storageOptions, storage)) return null
    const selection = { cpu, platform: cpus[cpu].platform, chassis, cooler, gpu, psu, memory, storage }
    return encodeConfig(selection) === value ? selection : null
  }
  if (version !== 'v1' && version !== 'v2') return null
  const [platform, gpu, psu] = version === 'v1' ? ['am5', ...fields] : fields
  if (!isKey(platforms, platform) || !isKey(graphicsCards, gpu) || !isKey(powerSupplies, psu)) return null
  const selection = { platform, gpu, psu }
  return encodeConfig(selection) === value ? selection : null
}

export function resolveBuildRoute(search: string): BuildRoute {
  const params = new URLSearchParams(search)
  const editing = params.has('pick')
  const key = editing ? 'pick' : 'config'
  if (params.has(key)) {
    const selection = params.getAll(key).length === 1 && decodeConfig(params.get(key)!)
    if (!selection) return { view: 'picker', selection: defaultSelection,
      notice: '链接里的配置版本或配件型号无法识别，请重新选择配件。' }
    if (!editing && configurationProblems(selection).length) return { view: 'picker', selection,
      notice: '请先调整下方标出的配件，再进入装机台。' }
    return { view: editing ? 'picker' : 'bench', selection }
  }
  const legacy = ['state', 'step', 'repair', 'guide', 'debug', 'perf', 'e2e'].some(key => params.has(key))
  return { view: legacy ? 'bench' : 'picker', selection: defaultSelection }
}

export function configHref(selection: BuildSelection, guide: boolean, view: 'bench' | 'picker' = 'bench'): string {
  const params = new URLSearchParams()
  params.set(view === 'bench' ? 'config' : 'pick', encodeConfig(selection))
  if (!guide) params.set('guide', '0')
  return '?' + params
}
