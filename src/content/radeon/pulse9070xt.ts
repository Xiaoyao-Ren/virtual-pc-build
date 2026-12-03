import type { Action, Cond, Content, Demo, PostRuleDef, SlotDef, StepDef } from '../../engine/types'
import { psuRoute, unplugGpuPower } from '../am5/cables'
import { all, any, not, put } from '../am5/cooler'
import { isSet, twoSeated } from '../am5/flags'
import { cardSeated, gpuFanPaths } from '../am5/gpu'
import { modularGuide } from '../am5/steps'
import { installSupport } from './support'

const product = 'https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6'
const diagram =
  'https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/productattractive/rx9000/pulse/product_attractive_config_pulse_lshape_bracket_822x638.ashx'
const refs = [{ id: 'gpu.spec' }, { id: 'gpu.powerPhoto' }, { id: 'corsair.rmx' }]
const device = ['pcieGpu', 'pcieGpu2']
const power = ['pciePsu', 'pciePsu2']
const sockets = ['gpu.pcie8', 'gpu.pcie8b']
const flags = [twoSeated, 'pcie.secondTwoSeated']
const inPort = (i: number): Cond => ({ occupied: sockets[i] })
const full = (i: number) => all(inPort(i), isSet(flags[i]))
const both = all(full(0), full(1))
const powered = all(cardSeated, both, ...power.map((part) => ({ placed: part })))
function headShot(lead: number, socket: number): NonNullable<StepDef['shot']> {
  const anchor = sockets[socket]
  // The second cable emerges from the forward shroud opening, beyond the card.
  if (lead === 1) return { kind: 'detail', anchor, secondAnchor: 'case:ROUTE_case.psu.pcie2.exit',
    offset: [0, 0, -.035], lens: { span: .22, distance: .8, polar: .35, azimuth: -2.6 } }
  // If the forward lead already occupies socket A, see past its plug to the central lead.
  if (socket === 1) return { kind: 'detail', anchor, secondAnchor: 'case:ROUTE_case.psu.pcie.exit',
    offset: [0, 0, -.035], lens: { span: .22, distance: .8, polar: .35, azimuth: .8 } }
  return { kind: 'detail', anchor, offset: [-.01, -.035, -.051],
    lens: { span: .24, polar: .4, azimuth: 2 * Math.PI / 3 } }
}
const generatedGuide = (preferred: number): NonNullable<StepDef['guidedSolution']> =>
  [preferred, 1 - preferred].flatMap((i) => [
    ...device.map((part) => ({
      when: all({ placed: part, in: sockets[i] }, not(isSet(flags[i]))),
      action: { type: 'remove' as const, part },
    })),
    ...device.map((part, n) => ({
      when: all(not(inPort(i)), not({ placed: part }), { placed: power[n] }),
      action: put(part, sockets[i]),
      shot: headShot(n, i),
    })),
  ])
const occupiedHead = (part: string): Cond => ({ placed: part })

function extraUnplug(rows: NonNullable<StepDef['guidedSolution']>) {
  const rename = (c: Cond): Cond =>
    'placed' in c && c.placed === 'pcieGpu'
      ? { ...c, placed: 'pcieGpu2' }
      : 'all' in c
        ? all(...c.all.map(rename))
        : 'any' in c
          ? any(...c.any.map(rename))
          : 'not' in c
            ? not(rename(c.not))
            : c
  return rows.flatMap((row) =>
    row.action.type === 'remove' && row.action.part === 'pcieGpu'
      ? [
          {
            ...row,
            when: rename(row.when),
            action: { type: 'remove' as const, part: 'pcieGpu2' },
            body: '断电后握壳按扣拔下第二根 6+2 针线。',
          },
          row,
        ]
      : [row],
  )
}

// Called after the two-output PULSE assembly has selected its I/O and chassis layout.
export function withPulse9070XT(base: Content): Content {
  const c = structuredClone(base)
  const gpu = c.parts.find((p) => p.id === 'gpu')!,
    head = c.parts.find((p) => p.id === device[0])!,
    plug = c.parts.find((p) => p.id === power[0])!
  Object.assign(gpu, { model: 'gpu_pulse9070xt', name: 'SAPPHIRE PULSE RX 9070 XT 16 GB' })
  head.tether!.route = psuRoute('pcie', ['relief', 'drop', 'inlet', 'exit'])
  head.tether!.routeRest = [0, 0.036, 0.04]
  c.parts.push(
    { ...plug, id: power[1], name: '第二根独立 PCIe 线（电源端）' },
    {
      ...head,
      id: device[1],
      name: '第二根 PCIe 6+2 头',
      tether: { ...head.tether!, host: power[1], departureMm: 22,
        route: psuRoute('pcie2', ['separate', 'relief', 'drop', 'lip', 'pass', 'exit']), routeRest: [-0.021, 0.036, 0.04] },
    },
  )
  const original = c.slots.find((s) => s.id === sockets[0])!
  const makeSocket = (i: number): SlotDef => ({
    ...original,
    id: sockets[i],
    cableApproach: [0, 0.044, -0.09],
    acceptsPart: [...device],
    sources: refs,
    setOnPlace: { [flags[i]]: true },
    resetOnVacate: [flags[i]],
    invariantWhen: 'always',
    invariant: any(all(inPort(i), original.requires!), all(not(inPort(i)), not(isSet(flags[i])))),
  })
  c.slots = c.slots.map((slot) => (slot === original ? makeSocket(0) : slot))
  c.slots.push(makeSocket(1))
  c.initialFlags[flags[1]] = false
  const splitPose = c.poses.find((p) => p.part === device[0] && p.node === 'PIVOT_pcieGpu.two')!
  const poseFor = (part: string) => ({
    ...splitPose,
    part,
    rules: [
      {
        ...splitPose.rules[0],
        when: any(...sockets.map((slot, i) => all({ placed: part, in: slot }, not(isSet(flags[i]))))),
      },
      ...splitPose.rules.slice(1),
    ],
  })
  c.poses = c.poses.map((p) => (p === splitPose ? poseFor(device[0]) : p))
  c.poses.push(poseFor(device[1]))
  // Removing the card or PSU must wait until both complete cable assemblies are disconnected.
  for (const item of [...c.slots, ...c.actions]) {
    const blockers = [...(item.blockers ?? []), ...('removeBlockers' in item ? (item.removeBlockers ?? []) : [])]
    for (const blocker of blockers)
      if (blocker.reason === unplugGpuPower.reason) blocker.when = any(...device.map(occupiedHead))
  }
  const socketsAtPsu = c.slots.filter((s) => s.kind === 'psuCpuPcie').map((s) => s.id)
  const source = c.parts.some((p) => p.id === 'epsPsu2') ? 'psu.cpuPcie4' : 'psu.cpuPcie3'
  const missingPsu = all(cardSeated, any(...power.map((part) => not({ placed: part }))))
  c.steps = c.steps.flatMap((step): StepDef[] => {
    if (step.guidedSolution) step.guidedSolution = extraUnplug(step.guidedSolution)
    if (step.deferWhen && ['s.psuBracketLock', 's.epsCpu', 's.epsCpu2', 's.atx24Mb'].includes(step.id))
      step.deferWhen = any(step.deferWhen, missingPsu)
    if (step.id === 's.pciePsu')
      return [
        { ...step, sources: refs },
        {
          ...step,
          id: 's.pciePsu2',
          title: '把第二根独立 PCIe 显卡线接到电源',
          body: '从电源随附件中取另一条 PCIe 6+2 线，把其模组端接到另一只空闲的 CPU / PCIe 插座。每根线分别供给一个显卡插口。',
          done: { placed: power[1] },
          after: ['s.pciePsu'],
          solution: [put(power[1], source)],
          guidedSolution: [
            ...(step.guidedSolution?.filter((r) => r.action.type !== 'place') ?? []),
            ...modularGuide(power[1], source, socketsAtPsu).filter((r) => r.action.type === 'place'),
          ],
          sources: refs,
        },
      ]
    if (step.id === 's.pcieGpu')
      return [
        {
          ...step,
          shot: headShot(0, 0),
          after: ['s.gpuSupportPad', 's.pciePsu'],
          title: '接上第一只显卡八针插座',
          body: '显卡顶边有两只相邻的 8 针座。握住一根 PCIe 线的 6+2 头，合齐两个半壳，让弹扣朝背板缺口，对准键位压到底。',
          done: any(full(0), full(1)),
          guidedSolution: generatedGuide(0),
          sources: refs,
        },
        {
          ...step,
          id: 's.pcieGpu2',
          shot: headShot(1, 1),
          after: ['s.pcieGpu', 's.pciePsu2'],
          title: '用另一根 PCIe 线接满第二只八针座',
          body: '拿起另一条独立电源线的 6+2 头，压进剩余的显卡八针座。检查两条线的卡扣都挂住插座。',
          done: both,
          guidedSolution: generatedGuide(1),
          solution: [put(device[1], sockets[1])],
          sources: refs,
        },
      ]
    if (step.id === 's.hdmi')
      return [
        { ...step, body: '从机尾看 PULSE RX 9070 XT，沿挡板从定位舌到螺丝折耳依次是 HDMI、HDMI、DP、DP。将 HDMI 线插入任一 HDMI 口。' },
      ]
    return [step]
  })
  function expandDemo(d: Demo) {
    d.actions = d.actions.flatMap((a): Action[] => {
      if (a.type === 'place' && a.part === power[0]) return [a, put(power[1], source)]
      if (a.type === 'place' && a.part === device[0]) return [a, put(device[1], sockets[1])]
      if (a.type === 'remove' && a.part === device[0]) return [a, { type: 'remove', part: device[1] }]
      return [a]
    })
  }
  const splitMistake = c.mistakes.find(rule => rule.id === 'cables.pcie6Only')!
  splitMistake.when = any(...flags.map((flag, i) => all(inPort(i), not(isSet(flag)))))
  splitMistake.hint = '两只 8 针座都须接满。断电后按扣拔出未合齐的插头，将 6+2 两半并齐再插回。'
  splitMistake.sources = [{ id: 'gpu.spec', note: '两只 8 针座都须接满' }, { id: 'gpu.powerPhoto' }]
  const primary = c.postRules.find((r) => r.id === 'post.gpuNoPower')!
  const broken = (i: number): PostRuleDef => {
    const label = i ? '第二' : '第一'
    const repair = Array.isArray(primary.repairStep)
      ? primary.repairStep.flatMap((row) => {
          if (row.step === 's.pciePsu')
            return power.map((part, k) => ({ when: not({ placed: part }), step: k ? 's.pciePsu2' : 's.pciePsu' }))
          return [row.step === 's.pcieGpu' ? { ...row, step: i ? 's.pcieGpu2' : 's.pcieGpu' } : row]
        })
      : primary.repairStep
    const d = structuredClone(primary.demo)
    d.actions = d.actions.map((a) => (a.type === 'remove' && a.part === device[0] ? { ...a, part: device[i] } : a))
    return {
      ...primary,
      id: i ? 'post.gpuSecondPower' : 'post.gpuNoPower',
      when: all(cardSeated, not(full(i))),
      message: 'RX 9070 XT ' + label + '只八针显卡座未接满。本次独显无信号。',
      explanation: '关机、关闭电源并拔掉市电线。检查两根 PCIe 线各自的模组端和显卡端，把缺少的 6+2 头压紧扣合。',
      sources: refs,
      repairStep: repair,
      demo: d,
    }
  }
  const faults = [broken(0), broken(1)]
  for (const d of new Set([...c.postRules, ...c.mistakes].filter((r) => r !== primary).map((r) => r.demo)))
    expandDemo(d)
  c.postRules = c.postRules.flatMap((r) => {
    if (r.rework) r.rework.actions = extraUnplug(r.rework.actions)
    if (r === primary) return faults
    if (r.id === 'post.displayOnBoard') {
      r.when = all(isSet('display.board'), powered)
      if (r.rework) r.rework.while = all(powered, not(isSet('display.gpu')))
    }
    return [r]
  })
  Object.assign(c.postEffects!.fans, gpuFanPaths(powered, 3))
  c.postDisplay!.signal = all(isSet('display.gpu'), powered)
  if (c.postDisplay!.noSignalHint)
    c.postDisplay!.noSignalHint.when = all(isSet('display.board'), { placed: 'gpu' }, not(powered))
  const photos: Record<string, string> = {
    'sapphire.lBracket': diagram,
    'gpu.powerPhoto': 'https://lanoc.org/images/reviews/2025/sapphire_rx_9070_xt_pulse/image_21.jpg',
    'gpu.ioPhoto': 'https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/pim/product-images/11348_03_rx9070xt_pulse_16ggddr6/rx9070xt_pulse_photo_c02_800x500.ashx',
  }
  const desc: Record<string, string> = {
    'gpu.spec': 'PULSE RX 9070 XT 16GB · 三槽尺寸、304 W 与双八针供电',
    'gpu.powerPhoto': 'PULSE RX 9070 XT · 双供电座接口照片',
    'gpu.ioPhoto': 'PULSE RX 9070 XT · 2 HDMI、2 DP 与三槽挡板',
    'sapphire.lBracket': 'SAPPHIRE PULSE RX 9070 XT 随卡 L 形支架安装示意',
  }
  c.sources = [
    ...c.sources.filter((s) => !Object.hasOwn(desc, s.id)),
    { id: 'gpu.dimensions9070', title: '蓝宝石 PULSE RX 9070 XT 尺寸图',
      url: 'https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/picture-gallery/dimensions/9000-series/9070xt_pulse_dimension_1920x1060.ashx', accessed: '2026-12-03' },
    ...Object.entries(desc).map(([id, title]) => ({
      id,
      title,
      url: photos[id] ?? product,
      accessed: '2026-12-02',
    })),
  ]
  installSupport(c)
  return c
}
