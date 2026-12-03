import type { Content, SourceDef } from '../engine/types'
import { cpus, memories, type BuildSelection } from './catalog'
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
      [source, support],
    )
    const firmware = intel
      ? '本演练采用支持 i5-14400F 的 Z790 固件。该处理器需要独立显卡。'
      : processor.name + ' 使用 AM5 插座。演练采用 B650 BIOS 3281，支持这颗处理器。'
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
            rule.id === 'post.displayOnBoard'
              ? {
                  ...rule,
                  certainty: 'confirmed',
                  explanation: 'i5-14400F 没有集成显卡。将 HDMI 线接到已安装并供电的独立显卡。',
                }
              : rule,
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
            variantNote: sku + ' 默认按 JEDEC 4800 MT/s 启动，6000 MT/s 对应内存配置文件。',
            sources: [...(step.sources ?? []), { id: spec.id }],
          }
        : step,
    ),
  }
}
