import type { Content, PostRuleDef, SourceDef } from '../engine/types'
import { cpus, memories, type BuildSelection } from './catalog'
import { all, any, not } from './am5/cooler'
import { isSet } from './am5/flags'
import { openCaseForRepair } from './am5/case-access'
import { withSourceMap } from './source-map'

const product = (id: string, title: string, url: string): SourceDef => ({ id, title, url, accessed: '2026-12-02' })
const intelF = product(
  'intel.14400f',
  'Intel Core i5-14400F · 独立显卡要求',
  'https://www.intel.com/content/www/us/en/support/articles/000027144/processors/intel-core-processors.html',
)
const intelSupport = product(
  'z790.support.14400f',
  'TUF GAMING Z790-PLUS WIFI · CPU 支持清单',
  'https://www.asus.com/supportonly/tuf%20gaming%20z790-plus%20wifi/helpdesk_qvl_cpu/',
)
const amdSupport = product(
  'b650.zen5',
  'TUF GAMING B650-PLUS WIFI · 9000 系列处理器支持表',
  'https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/helpdesk_cpu/',
)
const zen5Storage = product(
  'b650.zen5.storage',
  '华硕 TUF GAMING B650-PLUS WIFI 规格 · Ryzen 9000 与 M.2 带宽',
  'https://www.asus.com/us/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/',
)
const cpuSources = {
  r9600x: product(
    'amd.9600x',
    'AMD Ryzen 5 9600X · AM5 与 Radeon 核显',
    'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-5-9600x.html',
  ),
  r9800x3d: product(
    'amd.9800x3d',
    'AMD Ryzen 7 9800X3D · AM5 与 Radeon 核显',
    'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3D.html',
  ),
  i514400f: intelF,
}

// When a missing card first reaches its slot the ordinary guide takes over for
// seating, bracket screws, the selected card's power leads, and the HDMI move.
function discreteDisplayRule(content: Content, rule: PostRuleDef): PostRuleDef {
  const missing = not({ placed: 'gpu' })
  return {
    ...rule,
    certainty: 'confirmed',
    when: any(rule.when, all(isSet('display.board'), missing)),
    message: 'i5-14400F 没有核显，主板 HDMI 无信号。',
    details: [
      { when: missing, message: '未装独显。i5-14400F 的主板 HDMI 无信号。' },
      { when: rule.when, message: '独显已就绪。HDMI 接在主板，本次无信号。' },
    ],
    explanation: 'i5-14400F 没有集成显卡。缺卡时先断电，装好独显并接好供电。独显已就绪时，把 HDMI 线移到显卡挡板。',
    repairStep: [
      ...openCaseForRepair.map(row => ({ ...row, when: all(missing, row.when) })),
      ...content.steps.filter(s => ['s.pciScrews', 's.pciCovers', 's.gpuSeat'].includes(s.id))
        .map(s => ({ step: s.id, when: all(missing, not(s.done)) })),
    ],
    rework: { ...rule.rework!, while: any(missing, rule.rework!.while) },
    sources: [...rule.sources, { id: intelF.id }].filter((r, i, a) => a.findIndex(v => v.id === r.id) === i),
  }
}

export function withProcessorMemory(content: Content, selection: Required<BuildSelection>): Content {
  const { cpu, memory } = selection
  const processor = cpus[cpu],
    kit = memories[memory]
  if (cpu in cpuSources) {
    const source = cpuSources[cpu as keyof typeof cpuSources]
    const intel = cpu === 'i514400f'
    const support = intel ? intelSupport : amdSupport
    content = withSourceMap(
      content,
      intel ? { 'intel.14700k': source.id, 'z790.support': support.id } : { 'amd.7700x': source.id },
      intel ? [source, support] : [source, support, zen5Storage],
    )
    const firmware = intel
      ? '华硕自 BIOS 1205 起验证 i5-14400F 的 B-0、C-0。真机先核对主板型号和当前 BIOS，再按本型号支持页选用含后续稳定性更新的正式版。14400F 需要独立显卡。'
      : processor.name + ' 使用 AM5 插座。演练采用支持这颗处理器的 B650 BIOS 3281。真机换装前，核对主板完整型号、当前 BIOS 和该 CPU 的支持记录。版本过旧时，先按对应主板的说明更新。'
    content = {
      ...content,
      bios: { ...content.bios!, cpu: processor.name, integratedGraphics: !intel },
      parts: content.parts.map((part) =>
        part.id === 'cpu' ? { ...part, name: processor.name, model: processor.model } : part,
      ),
      steps: content.steps.map((step) =>
        step.id === 's.placeCpu'
          ? {
              ...step,
              variantNote: firmware,
              sources: [...(step.sources ?? []), { id: source.id }, { id: support.id }].filter(
                (r, i, a) => a.findIndex((it) => it.id === r.id) === i,
              ),
            }
          : !intel && step.id === 's.m2Insert'
            ? { ...step, variantNote: '本板搭配当前 Ryzen 9000 处理器时，M.2_1 支持 PCIe 5.0 ×4。NM790 自身为 PCIe 4.0 ×4。PCIEX16_2 经 B650 最高工作在 PCIe 4.0 ×4，装入 M.2_3 后停用。',
                sources: [...step.sources, { id: zen5Storage.id }] }
            : step,
      ),
      postDisplay:
        intel && content.postDisplay
          ? {
              connected: content.postDisplay.connected,
              signal: content.postDisplay.signal,
              fanError: content.postDisplay.fanError,
              noSignalHint: {
                when: { flag: 'display.board', is: true },
                message: 'i5-14400F 没有核显，显示线应接到独立显卡。',
                sources: [{ id: intelF.id }],
              },
            }
          : content.postDisplay,
      postRules: intel
        ? content.postRules.map((rule) =>
            rule.id === 'post.displayOnBoard' ? discreteDisplayRule(content, rule) : rule,
          )
        : content.postRules,
    }
  }
  if (memory === 'ddr5') return content
  const sku = 'KF560C30BBEK2-' + kit.moduleGB * 2
  const spec = product(
    'kingston.' + memory,
    sku + ' · 模块尺寸、JEDEC 与 EXPO/XMP 档位',
    'https://www.kingston.com/datasheets/' + sku + '.pdf',
  )
  return {
    ...content,
    sources: [...content.sources, spec],
    bios: { ...content.bios!, memory: { ...content.bios!.memory, moduleGB: kit.moduleGB, speedMTs: 4800 } },
    parts: content.parts.map((part) =>
      part.id === 'ram1' || part.id === 'ram2'
        ? {
            ...part,
            model: kit.model,
            name: 'FURY Beast ' + kit.moduleGB + ' GB · ' + (part.id === 'ram1' ? '第 1 条' : '第 2 条'),
          }
        : part,
    ),
    steps: content.steps.map((step) =>
      step.id === 's.ram'
        ? {
            ...step,
            variantNote: step.variantNote + ' ' + sku + ' 默认按 JEDEC 4800 MT/s 启动。6000 MT/s 对应 XMP/EXPO 配置文件。',
            sources: [...(step.sources ?? []), { id: spec.id }],
          }
        : step.id === 's.coolerFan' && selection.cooler === 'ba120'
          ? { ...step, variantNote: step.variantNote + '这两款 FURY 马甲总高 34.9 mm。先确认 A2、B2 均已扣好。风扇就位后，目视确认扇框和钢丝扣没有压住内存。将风扇线移出叶轮范围，再固定钢丝扣。', sources: [...step.sources, { id: spec.id }] }
          : step,
    ),
  }
}
