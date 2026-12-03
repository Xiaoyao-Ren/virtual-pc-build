import type { ActionDef, Cond, Content, Demo, GestureStage, PivotPoses, PostRuleDef, SlotDef, SourceDef, StepDef, Transform } from '../../engine/types'
import { withSourceMap } from '../source-map'
import { proSources } from '../sources'
import { psuInserted } from '../am5/cables'
import { openCaseForRepair } from '../am5/case-access'
import { all, any, doAction, not, put } from '../am5/cooler'
import { isSet, twoSeated } from '../am5/flags'
import { cardSeated, gpuFanPaths } from '../am5/gpu'
import { inCaseAzimuth, inCasePolar } from '../am5/shots'

type NativeCard = '5070' | '5090' | 'PRO 6000'
function gpuSources(model: NativeCard): SourceDef[] {
  if (model === 'PRO 6000') return []
  const page = model === '5070' ? 'rtx-5070-family' : 'rtx-5090'
  const nvidia = 'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/' + page + '/'
  const manual = 'https://www.nvidia.com/content/geforce-gtx/geforce-rtx-' + model + '-user-guide-r2.pdf'
  return [
    { id: 'gpu.spec', title: 'NVIDIA RTX ' + model + ' FE 尺寸、整机电源与安装净空', url: nvidia, accessed: '2026-12-02' },
    { id: 'gpu.powerPhoto', title: 'NVIDIA RTX ' + model + ' R2 安装指南 · 接头键位与插到底的图示', url: manual, accessed: '2026-12-02' },
    { id: 'gpu.ioPhoto', title: 'NVIDIA RTX ' + model + ' R2 安装指南 · 双槽挡板及显示输出', url: manual, accessed: '2026-12-02' },
  ]
}

function cableSources(psuName: string): SourceDef[] {
  return [
    { id: 'native.rating', title: psuName === 'RM1000x' ? 'CORSAIR RM1000x 随箱 600 W 原生线 FAQ' : 'Cybenetics CP-9020270 原配线材表 · 第 3 页，600 W、12+2',
      url: psuName === 'RM1000x' ? 'https://www.corsair.com/us/en/p/psu/cp-9020271-na/rmx-series-rm1000x-fully-modular-power-supply-cp-9020271-na' : 'https://www.cybenetics.com/evaluations/psus/2399/en/pdf/#page=3', accessed: '2026-12-03' },
    { id: 'native.bend', title: 'CORSAIR · 插壳出口后约 30 mm 再弯线',
      url: 'https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/is-bending-a-12v-2x6-cable-bad/', accessed: '2026-12-03' },
    { id: 'native.sense', title: 'Intel ATX12VO · 表 3-6、图 5-7、表 5-10',
      url: 'https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=27', accessed: '2026-12-03' },
    { id: 'corsair.native600', title: 'CORSAIR RMx (2024) 随附的 650 mm 原生 PCIe 12V-2x6 线',
      url: 'https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/', accessed: '2026-12-02' },
  ]
}
const refs = [{ id: 'gpu.powerPhoto', note: 'R2，Connectors 与 Hardware Installation，插头完全贴合' },
  { id: 'corsair.native600' }, { id: 'native.rating' }, { id: 'native.bend' }, { id: 'native.sense' }, { id: 'gpu.spec', note: '安装空间和供电线净空' }]
const psu = { part: 'pciePsu', slot: 'psu.12v2x6', kind: 'nativePsu', flag: 'native.psuSeated', press: 'native.seatPsu' }
const gpu = { part: 'pcieGpu', slot: 'gpu.12v2x6', kind: 'nativeGpu', flag: 'native.gpuSeated', press: 'native.seatGpu' }
type End = typeof gpu
const ends = [psu, gpu]
const placed = (end: End): Cond => ({ placed: end.part, in: end.slot })
const partial = (end: End) => all(placed(end), not(isSet(end.flag)))
const seated = (end: End) => all(placed(end), isSet(end.flag))
const powered = all(cardSeated, ...ends.map(seated))
const prepared = (end: End) => [put(end.part, end.slot), doAction(end.press)]
const pivot = 'PIVOT_native.head'
const raised: Transform = { pos: [0, .003, 0] }, flush: Transform = { pos: [0, 0, 0] }

function adaptDemo(demo: Demo): Demo {
  return { ...demo, actions: demo.actions.flatMap(action => {
    const end = action.type === 'place' && ends.find(end => end.part === action.part)
    return end ? prepared(end) : [action]
  }) }
}

function nativeGuide(row: NonNullable<StepDef['guidedSolution']>[number]) {
  // PSU withdrawal is shared by ATX, EPS and GPU repairs. The installed lead is always named here.
  return row.action.type === 'remove' && row.action.part === gpu.part && row.body
    ? { ...row, body: '断电拔掉市电线，按住卡扣，握壳拔下显卡的 16 针头。' } : row
}

function withNativeGraphics(content: Content, model: NativeCard): Content {
  const pro = model === 'PRO 6000'
  const modelName = pro ? 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition' : 'GeForce RTX ' + model + ' Founders Edition'
  const psuName = content.parts.find(part => part.id === 'psu')!.model === 'psu_rm1000x' ? 'RM1000x' : 'RM850x'
  const sources = [...gpuSources(model), ...cableSources(psuName)]
  const powerRefs = pro ? refs.map(r => r.id.startsWith('gpu.') ? { id: r.id } : r) : refs
  const originalGpu = content.slots.find(slot => slot.id === 'gpu.pcie8')!
  const modular = content.slots.find(slot => slot.id === 'psu.cpuPcie1')!
  const pocket = (end: End): SlotDef => {
    const base = end === gpu ? originalGpu : modular
    return { ...base, id: end.slot, kind: end.kind, acceptsPart: end.part,
      marker: { center: [0, 0, 0], size: [.020, .010] },
      wrongPartReason: '这里需要 ' + psuName + ' 原配 600 W 线的 16 针头。', rotationReason: '对齐卡扣、十二个供电孔与四个小信号孔。',
      setOnPlace: { [end.flag]: false }, resetOnVacate: [end.flag], invariantWhen: 'always',
      invariant: any(all(placed(end), end === gpu ? originalGpu.requires! : all()), all(not(placed(end)), not(isSet(end.flag)))),
      invariantReason: '先断电并拔下这根 16 针供电线。', cableApproach: end === psu ? [0, .012, 0] : pro ? [0.03, 0.009, 0] : [0, .018, .050], sources: powerRefs }
  }
  const nativeActions: ActionDef[] = ends.map(end => ({
    id: end.press, host: end.part, handle: 'HANDLE_' + end.part + '.body', label: '沿插座轴线按实 16 针插头', sound: 'snap',
    requires: partial(end), blockedReason: '先把整只插头对准插座口。',
    blockers: end === gpu ? originalGpu.blockers : [{ when: psuInserted, reason: modular.blockedReason!, sources: powerRefs }],
    set: { [end.flag]: true }, sources: powerRefs,
  }))
  const nativeGestures: GestureStage[] = ends.map(end => ({
    id: end.press, action: end.press, part: end.part, handle: 'HANDLE_' + end.part + '.body',
    when: partial(end), axis: [0, -1, 0], distance: .10, maxTravelPx: 65, dragOff: true,
    wrongHint: '握壳沿接口轴线压到底，检查两侧齐平、弹扣扣合。', withdrawal: { hint: '按住卡扣，握壳沿接口轴线拔出。' },
    live: [{ node: pivot, from: raised, to: flush }], sound: 'snap',
  }))
  const nativePoses: PivotPoses[] = ends.map(end => ({ part: end.part, node: pivot,
    rules: [{ when: partial(end), pose: raised }, { when: all(), pose: flush }] }))
  const initialFlags = { ...content.initialFlags, [psu.flag]: false, [gpu.flag]: false }
  delete initialFlags[twoSeated]

  const steps = content.steps.map((original): StepDef => {
    const step = { ...original, guidedSolution: original.guidedSolution?.map(nativeGuide) }
    if (step.id === 's.pciePsu') {
      const withdraw = step.guidedSolution?.filter(row => row.action.type !== 'place') ?? []
      return { ...step, title: '在电源端接好原配 600 W 16 针线',
        body: '在桌面上找到 ' + psuName + ' 的 12V-2x6 专用座。握住电源随附的 600 W 插头，对准十二个供电孔、四个小信号孔和卡扣。放入座口，沿轴线压到底，确认外壳贴合并扣紧。',
        variantNote: '电源入仓前预接这根 650 mm 线，电源端和显卡端均从插壳出线处留约 30 mm，再平缓弯线。', done: seated(psu), solution: prepared(psu), sources: powerRefs,
        guidedSolution: [...withdraw,
          { when: partial(psu), action: doAction(psu.press) },
          { when: not(placed(psu)), action: put(psu.part, psu.slot) }] }
    }
    if (step.id === 's.pcieGpu') return { ...step, title: '把 16 针插头沿显卡顶边的斜口压到底', done: seated(gpu),
      body: '托住卡身，握住 600 W 线的整只插头。将弹扣及四个小信号孔对准顶边的斜口，顺着插座方向压到底。座内较短的小针随后接触。SENSE0/SENSE1 告知显卡可用功率。即使能点亮，也要在断电后检查两端插壳齐平、扣牢，线束没有侧拉。',
      variantNote: pro ? '本演练使用 RM1000x 随附的 600 W 原生线，两端从插壳出线处留约 30 mm 再缓弯。试合玻璃并检查线束。' : model === '5070' ? 'R2 指南要求使用 360 W 或更高额定值的原生线。本机使用 RMx 随附的 600 W 线。两端从插壳出口留约 30 mm 再弯。试合玻璃，确认侧板不挤线。' : 'NVIDIA 要求在显卡外侧多留 36 mm 走线空间。两端从插壳出口留约 30 mm 再缓弯，合上侧板前检查玻璃没有挤压线束。',
      solution: prepared(gpu), guidedSolution: [{ when: partial(gpu), action: doAction(gpu.press),
        shot: { kind: 'board', anchor: gpu.slot, offset: [0, .010, 0],
          lens: { span: .118, polar: inCasePolar, azimuth: inCaseAzimuth } } }], sources: powerRefs }
    if (step.id === 's.pciScrews') return { ...step,
      body: '对照顶部加固长槽 ' + (content.sources.some(s => s.id === 'z790.board') ? 'PCIEX16(G5)' : 'PCIEX16_1') + '，用 PH2 卸下机尾相邻两片挡片的螺丝并收好。' +
        (pro ? '工作站版卡长约 305 mm、高约 137 mm，占两个槽位。' : model === '5070' ? 'RTX 5070 FE 安装净空为 244 × 112 × 41 mm。' : 'RTX 5090 FE 安装净空为 304 × 137 × 61 mm。'),
      variantNote: pro ? '保持两处贯流风道通畅。' : 'NVIDIA 建议在风扇进风面前方额外留出一个槽位，以改善通风。',
      sources: [...step.sources, { id: 'gpu.powerPhoto', note: pro ? '安装指南第 8 页，拆除两片挡片' : 'R2 第 2 页安装净空、第 7 页拆除两片挡片' }] }
    if (step.id === 's.gpuSeat' && step.shot?.lens) return { ...step, shot: { ...step.shot, offset: [.052,.042,-.025], lens: { ...step.shot.lens, span: .39 } } }
    if (step.id === 's.hdmi') return { ...step, body: '找到显卡双槽挡板上一排四个显示接口。沿挡板从固定螺丝朝定位舌的方向，依次是三个 DisplayPort 和一个 HDMI。把显示器线接入 HDMI，选择对应的显示器输入源。', sources: [...step.sources, { id: 'gpu.ioPhoto' }] }
    if ((step.id === 's.epsCpu' || step.id === 's.epsCpu2' || step.id === 's.atx24Mb') && step.deferWhen)
      return { ...step, deferWhen: any(step.deferWhen, all(cardSeated, partial(psu))) }
    return step
  })
  const rules = content.postRules.map((original): PostRuleDef => {
    const rule = { ...original, demo: adaptDemo(original.demo), rework: original.rework && {
      ...original.rework, actions: original.rework.actions.map(nativeGuide),
    } }
    if (rule.id === 'post.gpuNoPower') return { ...rule, when: all(cardSeated, any(...ends.map(end => not(placed(end))))),
      message: 'RTX ' + model + ' 的 600 W 供电线有一端未接。本次独显 HDMI 无信号。',
      explanation: '关机，将电源拨到 O 并拔掉市电。检查电源端的 12V-2x6 专用座，再检查显卡顶边的 16 针座。两端都压实后重新开机。', sources: powerRefs }
    if (rule.id === 'post.displayOnBoard') return { ...rule, when: all(isSet('display.board'), powered),
      rework: { ...rule.rework!, while: all(powered, not(isSet('display.gpu'))) } }
    return rule
  })
  for (const end of ends) {
    const name = end === psu ? '电源' : '显卡'
    const step = 's.' + end.part
    const boot = ['power.acIn','power.switchOn','power.button'].map(doAction)
    rules.unshift({ id: end === psu ? 'post.nativePsuPartial' : 'post.nativeGpuPartial', when: partial(end),
      severity: 'fatal', outcome: 'paused', inspectBeforeBoot: true, certainty: 'confirmed',
      message: name + '端 16 针插头与插座之间仍有缝隙。演练暂停上电。',
      explanation: '使电源处于 O 位并拔掉市电。检查卡扣和键位，握住插头沿轴线按实，确认两侧完全贴合。',
      repairStep: [...openCaseForRepair, { when: all(), step }], sources: powerRefs,
      demo: { base: 'complete', legacyFlags: { [end.flag]: false }, actions: boot } })
  }
  const display = content.postDisplay!
  return { ...content, steps, initialFlags, postRules: rules,
    postEffects: { ...content.postEffects!, fans: { ...content.postEffects!.fans, ...gpuFanPaths(powered, 2) } },
    sources: [...content.sources.filter(s => !sources.some(other => s.id === other.id)), ...sources],
    parts: content.parts.map(part => {
      if (part.id === 'gpu') return { ...part, name: modelName, model: pro ? 'gpu_rtx_pro6000' : 'gpu_rtx' + model + '_fe' }
      if (part.id === 'epsCpu') return { ...part, slotKinds: part.slotKinds.filter(kind => kind !== 'pcie8'),
        // With the PSU flipped, take the EPS lead past the glass side of the native plug's longer boot.
        tether: { ...part.tether!, departureOverride: { when: { placed: 'psu', rotation: 180 }, mm: 5 }, route: part.tether!.route!.map(point =>
          point.node === 'ROUTE_case.psu.eps.flipped1' ? { ...point, node: 'ROUTE_case.psu.pcie2.flipped1' } : point) } }
      if (part.id === psu.part) return { ...part, name: '600 W 16 针线（电源端）', model: 'pcie5_native_psu', slotKinds: [psu.kind] }
      if (part.id === gpu.part) return { ...part, name: '600 W 16 针显卡头', model: 'pcie5_native_gpu', slotKinds: [gpu.kind],
        grips: ['HANDLE_pcieGpu.body'], tether: { ...part.tether!, diameterMm: 8, terminalMm: pro ? 6 : part.tether!.terminalMm, tipBelowOriginMm: 6.7, routeRest: [0, .010, pro ? .043 : .037] } }
      return part
    }),
    slots: [...content.slots.filter(slot => slot !== originalGpu).map(slot =>
      slot.kind === 'eps8' ? { ...slot, wrongPartReason: '这里使用 CPU EPS 4+4 针线。' } : slot), ...ends.map(pocket)],
    actions: [...content.actions, ...nativeActions], gestures: [...content.gestures, ...nativeGestures],
    poses: [...content.poses.filter(pose => pose.node !== 'PIVOT_pcieGpu.two'), ...nativePoses],
    mistakes: content.mistakes.filter(rule => rule.id !== 'cables.pcie6Only').map(rule => ({ ...rule, demo: adaptDemo(rule.demo) })),
    postDisplay: { ...display, signal: all(isSet('display.gpu'), powered),
      noSignalHint: display.noSignalHint && { ...display.noSignalHint, when: all(isSet('display.board'), { placed: 'gpu' }, not(powered)) } },
  }
}

export function withRTX5090(content: Content) { return withNativeGraphics(content, '5090') }
export function withRTX5070(content: Content) { return withNativeGraphics(content, '5070') }

export function withPro6000(content: Content) {
  return withSourceMap(withNativeGraphics(content, 'PRO 6000'), {
    'gpu.spec': 'pro6000.spec', 'gpu.powerPhoto': 'pro6000.power', 'gpu.ioPhoto': 'pro6000.outputs',
  }, proSources)
}
