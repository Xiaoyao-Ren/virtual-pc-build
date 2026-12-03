import type { Content, SlotDef, SourceDef } from '../engine/types'
import { withStorage } from './storage'
import { withPulse9070XT } from './radeon/pulse9070xt'
import { withProcessorMemory } from './processor-memory'
import { withIntelPlatform } from './intel/platform'
import { withCooling, withXLHubService } from './liquid/cooling'
import { withBoardWorkingRoom } from './am5/case'
import { withDisplayPort } from './geforce/displayport'
import { withRTX5090, withRTX5070, withPro6000 } from './geforce/rtx5090'
import { withNorthFanRouting } from './am5/north-fan-routing'
import { am5Content } from './am5'
import { modularSockets } from './am5/cables'
import { coverScrewInstructions, z790GpuInstructions } from './am5/gpu'
import { modularGuide } from './am5/steps'

import { selectedParts, configurationProblems, graphicsCards, powerSupplies, type BuildSelection } from './catalog'
export { defaultSelection, selectorGroups, systemPower, type BuildSelection } from './catalog'

const sapphireUrl = 'https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9060-xt-16g-gddr6'
const rm1000Url = 'https://www.corsair.com/us/en/p/psu/cp-9020271-na/rmx-series-rm1000x-fully-modular-power-supply-cp-9020271-na'
const pulseSources: SourceDef[] = [
  { id: 'gpu.spec', title: '蓝宝石 PULSE RX 9060 XT OC 16GB · 外形尺寸与辅助供电', url: sapphireUrl, accessed: '2026-12-02' },
  { id: 'gpu.powerPhoto', title: 'NikKTech PULSE RX 9060 XT OC 顶边实拍 · 8 针座与背板缺口',
    url: 'https://www.nikktech.com/main/images/pics/reviews/sapphire/pulse_rx_9060_xt_16gb/sapphire_pulse_radeon_rx_9060_xt_16gb_review_11.jpg', accessed: '2026-12-03' },
  { id: 'gpu.ioPhoto', title: '蓝宝石 PULSE RX 9060 XT OC · 输出接口与挡板', url: sapphireUrl, accessed: '2026-12-02' },
]
const rm1000Sources: SourceDef[] = [
  { id: 'psu.modularPanel', title: 'CORSAIR RM1000x（2024）模组面与接线分区',
    url: 'https://d1q3zw97enxzq2.cloudfront.net/images/RM1000x_RENDERS_10_NTz92Kn.width-540.format-webp.webp', accessed: '2026-12-02' },
  { id: 'psu.rockerPhoto', title: 'CORSAIR RM1000x（2024）交流端、翘板与调速旋钮', url: rm1000Url, accessed: '2026-12-02' },
]

function withSources(content: Content, replacements: SourceDef[]) {
  return content.sources.map(source => replacements.find(entry => entry.id === source.id) ?? source)
}

function withPulse(content: Content): Content {
  const gpu = graphicsCards.pulse9060xt
  const primary = content.actions.find(action => action.id === 'display.toGpu')!
  const port = content.slots.find(slot => slot.id === 'gpu.hdmi')!
  const second = 'gpu.hdmi2'
  const selected = 'display.secondGpuPort'
  const power = content.power!
  const cableSlots = power.cableSlots!
  const actions = content.actions.map(action => Object.hasOwn(action.set, 'display.gpu')
    ? { ...action, set: { ...action.set, [selected]: false } } : action)
  actions.push({ ...primary, id: 'display.toGpu2', label: 'HDMI 接显卡第二个 HDMI 口',
    cableHead: { part: 'hdmiPlug', target: second }, set: { ...primary.set, [selected]: true } })
  // The taller shroud needs 5 mm more straight run before the PCIe lead bends.
  const slots = content.slots.map((slot): SlotDef => slot.id === 'gpu.pcie8'
    ? { ...slot, cableApproach: [0, .035, -.035] } : slot)
  slots.push({ ...port, id: second, invariantWhen: 'always',
    invariant: { any: [{ flag: selected, is: false }, { flag: 'display.gpu', is: true }] },
    invariantReason: '第二个 HDMI 口属于显卡输出。' })

  return {
    ...content,
    parts: content.parts.map(part => {
      if (part.id === 'gpu') return { ...part, model: gpu.model, name: 'PULSE RX 9060 XT 显卡' }
      if (part.id === 'rearFanPlug' && part.tether?.route) {
        const route = part.tether.route.map(point => point.node === 'ROUTE_case.rearFanGpu'
          ? { ...point, node: 'ROUTE_case.rearFanGpuHigh' } : point)
        return { ...part, tether: { ...part.tether, route } }
      }
      return part
    }),
    steps: content.steps.map(step => {
      if (step.id === 's.pciScrews') return { ...step, body: coverScrewInstructions(gpu.coolerSlots) }
      if (step.id === 's.pcieGpu') return { ...step, body: '握住原配 PCIe 6+2 插头，让两半端面并齐。让弹扣朝背板缺口，对准卡顶 8 针座的键位，整头压入并检查扣合。' }
      if (step.id === 's.hdmi') return { ...step, body: '显卡挡板有两个 HDMI 输出和一个 DisplayPort。将显示器的 HDMI 线接入任一 HDMI 口，并选对显示器输入源。' }
      return step
    }),
    actions, slots,
    initialFlags: { ...content.initialFlags, [selected]: false },
    power: { ...power, allowedActions: [...power.allowedActions, 'display.toGpu2'],
      cableSlots: { ...cableSlots, hdmiPlug: [{ flag: selected, slot: second }, ...cableSlots.hdmiPlug] } },
    sources: withSources(content, pulseSources),
  }
}

function withRm1000(content: Content): Content {
  const socket = content.slots.find(slot => slot.id === modularSockets[0])!
  const sockets = [...modularSockets, 'psu.cpuPcie6']
  return {
    ...content,
    parts: content.parts.map(part => part.id === 'psu'
      ? { ...part, name: 'RM1000x 电源', model: powerSupplies.rm1000x.model } : part),
    slots: [...content.slots, { ...socket, id: 'psu.cpuPcie6' }],
    steps: content.steps.map(step => {
      if (step.id === 's.epsPsu') return { ...step, guidedSolution: modularGuide('epsPsu', 'psu.cpuPcie1', sockets) }
      if (step.id === 's.pciePsu') return { ...step, guidedSolution: modularGuide('pciePsu', 'psu.cpuPcie2', sockets) }
      return step
    }),
    sources: withSources(content, rm1000Sources),
  }
}

export function buildContent(selection: BuildSelection): Content {
  const problems = configurationProblems(selection)
  if (problems.length) throw Error(problems.map(problem => problem.reason).join(' '))
  let content = am5Content
  if (selection.psu === 'rm1000x') content = withRm1000(content)
  if (selection.gpu === 'pulse9060xt' || selection.gpu === 'pulse9070xt') content = withPulse(content)
  const chosen = selectedParts(selection)
  if (chosen.platform === 'z790') content = z790GpuInstructions(withIntelPlatform(content))
  content = withCooling(content, chosen.platform, chosen.chassis, chosen.cooler)
  if (chosen.chassis === 'northxl' || content.parts.some(part => part.id === 'aioBench')) content = withBoardWorkingRoom(content, chosen.chassis === 'northxl')
  if (selection.gpu === 'pulse9070xt') content = withPulse9070XT(content)
  if (selection.gpu === 'rtx5070fe') content = withRTX5070(content)
  if (selection.gpu === 'rtx5090fe') content = withRTX5090(content)
  if (selection.gpu === 'rtxpro6000') content = withPro6000(content)
  content = withNorthFanRouting(content)
  content = withStorage(content, chosen.storage)
  if (chosen.chassis === 'northxl') content = withXLHubService(content)
  content = withProcessorMemory(content, chosen)
  return selection.gpu === 'rtxpro6000' ? withDisplayPort(content) : content
}
