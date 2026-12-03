import type { SourceDef } from '../../engine/types'

export const sataDrives = {
  evo870: { name: 'Samsung 870 EVO 1 TB', label: '2.5 英寸 SATA 固态', model: 'sata_870_evo', source: 'storage.870' },
  lm048: {
    name: 'Seagate BarraCuda ST1000LM048 1 TB',
    label: '2.5 英寸 SATA 机械硬盘',
    model: 'sata_st1000lm048',
    source: 'storage.lm048',
  },
  dm008: {
    name: 'Seagate BarraCuda ST2000DM008 2 TB',
    label: '3.5 英寸 SATA 机械硬盘',
    model: 'sata_st2000dm008',
    source: 'storage.dm008',
  },
} as const
export type SataDriveId = keyof typeof sataDrives
export type StorageSelection = 'nm790' | SataDriveId | `nm790-${SataDriveId}`

export const storageSources: SourceDef[] = [
  [
    'storage.north',
    'Fractal North 安装手册 · 拆侧板、2.5 英寸后托架和 A 位硬盘架',
    'https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf',
  ],
  [
    'storage.xl',
    'Fractal North XL HDD/SSD 安装 · 2.5 英寸底孔、3.5 英寸胶垫与 A 位置',
    'https://support.fractal-design.com/support/solutions/articles/4000203867-north-xl-hdd-ssd-installation',
  ],
  [
    'storage.870',
    'Samsung 870 EVO 数据表 · 尺寸、容量与接口',
    'https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509.pdf',
  ],
  [
    'storage.lm048',
    'Seagate BarraCuda 2.5 产品手册 · §2.4 外形（p.10）、§3.4 图 6–7 安装孔、§6.2 表 12 接点',
    'https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/seagate-laptop-fam/barracuda_25/en-us/docs/100807728h.pdf',
  ],
  [
    'storage.dm008',
    'Seagate BarraCuda 3.5 产品规格表 · ST2000DM008',
    'https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-14-2007US-en_US.pdf',
  ],
  [
    'storage.dm008Manual',
    'Seagate 100817550 Rev.N · §2.5 外形、§3.4 和图 2 安装孔与拧入深度',
    'https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550n.pdf#page=18',
  ],
  [
    'storage.sataIO',
    'SATA-IO Rev.3.5 · 图 32、34 接合面与 §6.2.4 可释放锁扣',
    'https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=107',
  ],
  [
    'storage.rm',
    'CORSAIR RMx ATX 3.1（2024）与 SATA 电源线兼容表',
    'https://www.corsair.com/ww/fi/explorer/diy-builder/power-supply-units/rmx-atx-31-750-850-1000-2024-cable-compatibility/',
  ],
].map(([id, title, url]) => ({ id, title, url, accessed: '2026-12-02' }))
