import { sataDrives } from './storage/drives'

const thumbnail = (model: string) => import.meta.env.BASE_URL + 'thumbnails/' + model + '.webp'

export const chassisOptions = {
  north: { id: 'north', name: 'Fractal Design North', finish: 'Charcoal Black TG Dark', detail: '黑色胡桃木 · 深色玻璃 · 两把前扇', image: thumbnail('case_north') },
  northxl: { id: 'northxl', name: 'Fractal Design North XL', finish: 'Chalk White TG Clear', detail: '白色橡木 · 透明玻璃 · 三把前扇', image: thumbnail('case_north_xl') },
} as const

export const platforms = {
  am5: { id: 'am5', board: 'ASUS TUF GAMING B650-PLUS WIFI' },
  z790: { id: 'z790', board: 'ASUS TUF GAMING Z790-PLUS WIFI' },
} as const

export const cpus = {
  r7700x: { name: 'AMD Ryzen 7 7700X', platform: 'am5', model: 'cpu_am5' },
  r9600x: { name: 'AMD Ryzen 5 9600X', platform: 'am5', model: 'cpu_ryzen_9600x' },
  r9800x3d: { name: 'AMD Ryzen 7 9800X3D', platform: 'am5', model: 'cpu_ryzen_9800x3d' },
  i514400f: { name: 'Intel Core i5-14400F', platform: 'z790', model: 'cpu_i5_14400f' },
  i714700k: { name: 'Intel Core i7-14700K', platform: 'z790', model: 'cpu_i7_14700k' },
} as const

export const coolers = {
  ba120: { name: 'Thermalright BA120 SE', detail: '单塔风冷' },
  nautilus240: { name: 'CORSAIR NAUTILUS 240 RS', detail: '顶置 240 mm 水冷 · CW-9060088-WW' },
  nautilus360: { name: 'CORSAIR NAUTILUS 360 RS', detail: '顶置 360 mm 水冷 · CW-9060089-WW' },
} as const

export const memories = {
  ddr5: { name: '标准 DDR5 · 2 × 16 GB', moduleGB: 16, model: 'dimm_ddr5' },
  fury32: { name: 'Kingston FURY Beast · 2 × 16 GB', moduleGB: 16, model: 'dimm_fury_16' },
  fury64: { name: 'Kingston FURY Beast · 2 × 32 GB', moduleGB: 32, model: 'dimm_fury_32' },
} as const

const nvme = 'Lexar NM790 1 TB'
const ssd = sataDrives.evo870.name
const hdd25 = sataDrives.lm048.name
const hdd35 = sataDrives.dm008.name
export const storageOptions = {
  nm790: { name: nvme, detail: 'M.2 NVMe' },
  evo870: { name: ssd, detail: '2.5 英寸 SATA 固态' },
  lm048: { name: hdd25, detail: '2.5 英寸 SATA 机械' },
  dm008: { name: hdd35, detail: '3.5 英寸 SATA 机械' },
  'nm790-evo870': { name: nvme + ' + ' + ssd, detail: 'M.2 与 2.5 英寸固态' },
  'nm790-lm048': { name: nvme + ' + ' + hdd25, detail: 'M.2 与 2.5 英寸机械' },
  'nm790-dm008': { name: nvme + ' + ' + hdd35, detail: 'M.2 与 3.5 英寸机械' },
} as const

export const graphicsCards = {
  dual5060ti: {
    id: 'dual5060ti', name: 'ASUS Dual GeForce RTX 5060 Ti OC', detail: '16 GB GDDR7 · 229 mm · PCIe 8 针 ×1',
    model: 'gpu_dual5060ti', coolerSlots: 2.5, recommendedWatts: 550, image: thumbnail('gpu_dual5060ti'),
  },
  pulse9060xt: {
    id: 'pulse9060xt', name: 'SAPPHIRE PULSE Radeon RX 9060 XT OC', detail: '16 GB GDDR6 · 240 mm · PCIe 8 针 ×1',
    model: 'gpu_pulse9060xt', coolerSlots: 2.3, recommendedWatts: 450, image: thumbnail('gpu_pulse9060xt'),
  },
  rtx5070fe: {
    id: 'rtx5070fe', name: 'NVIDIA GeForce RTX 5070 Founders Edition', detail: '12 GB GDDR7 · 242 mm · 16 针',
    model: 'gpu_rtx5070_fe', coolerSlots: 2, recommendedWatts: 650, image: thumbnail('gpu_rtx5070_fe'),
  },
  pulse9070xt: {
    id: 'pulse9070xt', name: 'SAPPHIRE PULSE Radeon RX 9070 XT', detail: '16 GB GDDR6 · 320 mm · 8 针 ×2',
    model: 'gpu_pulse9070xt', coolerSlots: 3, recommendedWatts: 750, image: thumbnail('gpu_pulse9070xt'),
  },
  rtxpro6000: {
    id: 'rtxpro6000', name: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', detail: '96 GB GDDR7 ECC · 305 mm · 600 W · 4 × DP 2.1b',
    model: 'gpu_rtx_pro6000', coolerSlots: 2, recommendedWatts: 1000, image: thumbnail('gpu_rtx_pro6000'),
  },
  rtx5090fe: {
    id: 'rtx5090fe', name: 'NVIDIA GeForce RTX 5090 Founders Edition', detail: '32 GB GDDR7 · 304 mm · 575 W · 原生 16 针',
    model: 'gpu_rtx5090_fe', coolerSlots: 2, recommendedWatts: 1000, image: thumbnail('gpu_rtx5090_fe'),
  },
} as const

export const powerSupplies = {
  rm850x: {
    id: 'rm850x', name: 'CORSAIR RM850x', detail: '850 W · ATX 3.1 · 2024 款',
    model: 'psu_rm850x', watts: 850, image: thumbnail('psu_rm850x'),
  },
  rm1000x: {
    id: 'rm1000x', name: 'CORSAIR RM1000x', detail: '1000 W · ATX 3.1 · 2024 款',
    model: 'psu_rm1000x', watts: 1000, image: thumbnail('psu_rm1000x'),
  },
} as const

export interface BuildSelection {
  platform?: keyof typeof platforms
  cpu?: keyof typeof cpus
  chassis?: keyof typeof chassisOptions
  cooler?: keyof typeof coolers
  memory?: keyof typeof memories
  storage?: keyof typeof storageOptions
  gpu: keyof typeof graphicsCards
  psu: keyof typeof powerSupplies
}

export const defaultSelection: BuildSelection = { platform: 'am5', gpu: 'dual5060ti', psu: 'rm850x' }
export const flagshipSelection: BuildSelection = { platform: 'z790', gpu: 'rtx5090fe', psu: 'rm1000x' }

export const gamingSelection: BuildSelection = {
  platform: 'am5', cpu: 'r9800x3d', chassis: 'north', cooler: 'nautilus240',
  gpu: 'pulse9070xt', psu: 'rm850x', memory: 'fury32', storage: 'nm790-dm008',
}

export function selectedParts(selection: BuildSelection): Required<BuildSelection> {
  const platform = selection.cpu ? cpus[selection.cpu].platform : selection.platform ?? 'am5'
  const intel = platform === 'z790'
  return {
    ...selection, platform, cpu: selection.cpu ?? (intel ? 'i714700k' : 'r7700x'),
    chassis: selection.chassis ?? (intel ? 'northxl' : 'north'), cooler: selection.cooler ?? (intel ? 'nautilus360' : 'ba120'),
    memory: selection.memory ?? 'ddr5', storage: selection.storage ?? 'nm790',
  }
}

export const selectorGroups = [
  { key: 'chassis', label: '机箱', options: Object.values(chassisOptions) },
  { key: 'gpu', label: '显卡', options: Object.values(graphicsCards) },
  { key: 'psu', label: '电源', options: Object.values(powerSupplies) },
] as const

export function systemPower(selection: BuildSelection) {
  return { rated: powerSupplies[selection.psu].watts, recommended: graphicsCards[selection.gpu].recommendedWatts }
}

export function configurationProblems(selection: BuildSelection) {
  const { chassis, cooler, gpu, psu } = selectedParts(selection)
  const problems: { reason: string; label: string; change: Partial<BuildSelection>; alternative?: { label: string; change: Partial<BuildSelection> } }[] = []
  if (selection.cpu && selection.platform && cpus[selection.cpu].platform !== selection.platform) {
    const matching = cpus[selection.cpu].platform
    problems.push({ reason: cpus[selection.cpu].name + ' 与所选主板的处理器插座不匹配。', label: '使用配套主板', change: { platform: matching } })
  }
  if (chassis === 'north' && cooler === 'nautilus360') problems.push({
    reason: '标准 North 顶置最大 240 mm，排宽上限 122 mm，相关主板元件限高 35 mm。North XL 顶置 360 mm 时排宽上限 137 mm。',
    label: '改用 240 mm 水冷', change: { cooler: 'nautilus240' }, alternative: { label: '换用 North XL', change: { chassis: 'northxl' } },
  })
  if (gpu === 'rtx5090fe') {
    if (chassis !== 'northxl') problems.push({
      reason: '本轮 5090 FE 的侧板间隙与 16 针出线路径按 North XL 布置。',
      label: '选择 North XL 机箱', change: { chassis: 'northxl' },
    })
  }
  if ((gpu === 'rtx5090fe' || gpu === 'rtxpro6000') && psu !== 'rm1000x') {
    problems.push({
      reason: gpu === 'rtxpro6000' ? '本演练为 600 W 工作站卡配用 RM1000x 及随附的 600 W 原生线。' : 'NVIDIA 建议整机电源为 1000 W。本次装机使用 RM1000x 随附的 600 W 原生线。',
      label: '换用 RM1000x', change: { psu: 'rm1000x' },
    })
  }
  return problems
}

export function buildList(selection: BuildSelection) {
  const p = selectedParts(selection)
  return [
    ['处理器', cpus[p.cpu].name], ['主板', platforms[p.platform].board],
    ['内存', memories[p.memory].name], ['存储', storageOptions[p.storage].name],
    ['散热', coolers[p.cooler].name], ['机箱风扇', p.chassis === 'northxl' ? '前置 140 mm ×3 · PWM 集线器 · 后扇选装' : '前置 140 mm ×2 · 后扇选装'],
    ['显卡', graphicsCards[p.gpu].name], ['电源', powerSupplies[p.psu].name],
  ]
}

// The original nine configurations have versioned links and individual mechanical regression fixtures.
export const legacySelections: BuildSelection[] = Object.values(platforms).flatMap(platform =>
  (['dual5060ti', 'pulse9060xt', 'rtx5090fe'] as const).flatMap(gpu => Object.values(powerSupplies)
    .map(psu => ({ platform: platform.id, gpu, psu: psu.id }))))
  .filter(selection => !configurationProblems(selection).length)

export function* allSelections(): Generator<Required<BuildSelection>> {
  for (const cpu of Object.keys(cpus) as (keyof typeof cpus)[])
    for (const { id: chassis } of Object.values(chassisOptions))
      for (const cooler of Object.keys(coolers) as (keyof typeof coolers)[])
        for (const { id: gpu } of Object.values(graphicsCards))
          for (const { id: psu } of Object.values(powerSupplies)) {
            const machine = { cpu, platform: cpus[cpu].platform, chassis, cooler, gpu, psu }
            if (configurationProblems(machine).length) continue
            for (const memory of Object.keys(memories) as (keyof typeof memories)[])
              for (const storage of Object.keys(storageOptions) as (keyof typeof storageOptions)[])
                yield { ...machine, memory, storage }
          }
}
