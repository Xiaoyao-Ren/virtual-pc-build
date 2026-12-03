import type { Content, Action, Cond, StepDef, GestureStage, PivotPoses, ActionDef, Transform } from '../../engine/types'
import { isSet } from '../am5/flags'
import { headerSolutions } from '../am5/fans'
import { all, any, not, put, doAction, isTurn } from '../am5/cooler'
import { rearCableShot } from '../am5/shots'
import { withSourceMap } from '../source-map'
import { withIntelAir } from './intel-air'
import { inSlot, makeLiquidKit, type LiquidKit } from './nautilus'
import { liquidSources, withNorthXLLiquid, withXLPart, xlLoad } from './north-xl'

const kits = new Map<string, LiquidKit>()

function withXLAir(content: Content, intel: boolean): Content {
  const references = [{ id: 'fractal.northXL.hub' }]
  const lowerOn = { placed: 'frontFanLowerPlug' }
  const chainOn = inSlot('frontFanUpperPlug', 'case.frontFan.chain')
  return withSourceMap(
    {
      ...content,
      parts: [
        ...content.parts.map(withXLPart),
        {
          id: 'topPanel',
          name: 'North XL 顶盖',
          model: 'case_north_xl_top',
          kind: 'xlLid',
          slotKinds: ['xlLid'],
          anchored: true,
        },
      ],
      slots: [
        ...content.slots.map((s) =>
          s.id === 'case.frontFan.chain' ? { ...s, acceptsPart: 'frontFanUpperPlug', sources: references } : s,
        ),
        {
          id: 'case.top',
          kind: 'xlLid',
          host: 'case',
          removeRequires: { any: [] },
          removeBlockedReason: '风冷装配可将顶盖留在机箱上。',
          sources: [{ id: 'fractal.northXL' }],
        },
      ],
      initialPlacements: {
        ...content.initialPlacements,
        frontFanUpperPlug: { slot: 'case.frontFan.chain', rotation: 0 },
        topPanel: { slot: 'case.top', rotation: 0 },
      },
      steps: content.steps.map((s) => {
        if (s.id === 's.frontFanChain')
          return {
            ...s,
            title: '核对集线器 FAN1',
            solution: [],
            variantNote: undefined,
            body: '原配三把前扇出厂已接 FAN1 至 FAN3。断电返修时从背线侧检查 FAN1。',
            sources: references,
          }
        if (s.id === 's.frontFanHeader')
          return {
            ...s,
            title: '为机箱前扇集线器接线',
            ...headerSolutions('frontFanLowerPlug', intel ? 'mb.fan.CHA_FAN2' : 'mb.fan.CHA_FAN3'),
            body: '将集线器的总线接到 CHA_FAN。三把前扇共享调速，只有 FAN1 回报转速。' + xlLoad,
            variantNote: undefined,
            sources: references,
          }
        if (s.id === 's.acIn') return { ...s, shot: rearCableShot('acPlug', 'psu.ac', 0.55, 0.74) }
        return s
      }),
      postEffects: {
        ...content.postEffects!,
        fans: {
          ...content.postEffects!.fans,
          'PIVOT_case.frontFanUpper.rotor': all(chainOn, lowerOn),
          'PIVOT_case.frontFanMiddle.rotor': lowerOn,
          'PIVOT_case.frontFanLower.rotor': lowerOn,
        },
      },
    },
    {
      'fractal.north': 'fractal.northXL',
      'fractal.northTop': 'fractal.northXL.spec',
      'fractal.northSpec': 'fractal.northXL.spec',
      'community.northLocator': 'fractal.northXL',
    },
    liquidSources.filter((s) => s.id.startsWith('fractal.northXL')),
  )
}

export function withCooling(
  content: Content,
  platform: 'am5' | 'z790',
  chassis: 'north' | 'northxl',
  cooler: 'ba120' | 'nautilus240' | 'nautilus360',
): Content {
  const intel = platform === 'z790',
    xl = chassis === 'northxl'
  if (cooler === 'ba120') {
    const air = intel ? withIntelAir(content) : content
    return xl ? withXLAir(air, intel) : air
  }
  const count = cooler === 'nautilus240' ? 2 : 3
  if (count === 3 && !xl) throw Error('North 机顶支持 240 mm 冷排；360 mm 需选择 North XL。')
  const key = [platform, chassis, count].join('.')
  let kit = kits.get(key)
  if (!kit) {
    kit = makeLiquidKit(intel, xl, count)
    kits.set(key, kit)
  }
  return withNorthXLLiquid(content, kit)
}

// SATA builds already provide the upright case and removable steel panel. For an
// NVMe-only build, the same rear face can be exposed without adding a disk kit.
export function withXLHubService(content: Content): Content {
  const hasSataService = content.parts.some((p) => p.id === 'sataSteel')
  const sources = [{ id: 'fractal.northXL', note: '第 13、28 页' }, { id: 'fractal.northXL.hub' }]
  const upright = isSet(hasSataService ? 'storage.upright' : 'hub.upright')
  const steelOpen = hasSataService ? inSlot('sataSteel', 'bench.sataSteel') : isSet('hub.panelOpen')
  const accessible = all(upright, steelOpen)
  const fan1Connected = inSlot('frontFanUpperPlug', 'case.frontFan.chain')
  const hubConnected: Cond = { placed: 'frontFanLowerPlug' }
  const denied = {
    when: not(accessible),
    reason: '先断电，扶稳机箱立起，松开防脱螺丝，再移开背线侧钢板。',
    sources,
  }
  const step = content.steps.find((s) => s.id === 's.frontFanHeader')!
  const hubShot = {
    kind: 'detail' as const,
    anchor: 'case.frontFan.chain',
    offset: [0, 0.005, 0] as [number, number, number],
    lens: { span: 0.095, distance: 0.34, polar: 1.35, azimuth: Math.PI },
  }
  const stand = doAction(hasSataService ? 'storage.stand' : 'hub.stand'),
    lower = doAction(hasSataService ? 'storage.lower' : 'hub.lower')
  const openPanel = hasSataService ? put('sataSteel', 'bench.sataSteel') : doAction('hub.openPanel')
  const closePanel = hasSataService ? put('sataSteel', 'case.steel') : doAction('hub.closePanel')
  const thumbActions = (turn: number) => [1, 2].map((n) => doAction('steel.thumb' + n + '.to' + turn))
  const opening = [stand, ...(hasSataService ? thumbActions(0) : []), openPanel]
  const closing = [closePanel, ...(hasSataService ? thumbActions(1) : []), lower]
  const row = (when: Cond, action: Action, anchor: string): NonNullable<StepDef['guidedSolution']>[number] => ({
    when,
    action,
    framing: 'case',
    shot: { kind: 'case', anchor, offset: [0, 0, 0], lens: { span: 0.52, polar: 1.25, azimuth: Math.PI } },
  })
  const grip = 'case:HANDLE_case.stand',
    panel = hasSataService ? 'sataSteel:HANDLE_steel.body' : 'case:HANDLE_hub.panel'
  const serviceGuide = [
    row(
      all(not(fan1Connected), not(upright), any(isSet('display.gpu'), isSet('display.board'))),
      doAction('display.off'),
      'gpu.hdmi',
    ),
    row(all(not(fan1Connected), not(upright)), stand, grip),
    ...(hasSataService
      ? [1, 2].map((n) =>
          row(
            all(not(fan1Connected), not(steelOpen), isTurn('steel.thumb' + n, 1)),
            thumbActions(0)[n - 1],
            'sataSteel:HANDLE_steel.thumb' + n,
          ),
        )
      : []),
    row(all(not(fan1Connected), not(steelOpen)), openPanel, panel),
    { ...row(not(fan1Connected), put('frontFanUpperPlug', 'case.frontFan.chain'), 'case.frontFan.chain'), shot: hubShot },
    row(all(fan1Connected, steelOpen), closePanel, panel),
    ...(hasSataService
      ? [1, 2].map((n) =>
          row(
            all(fan1Connected, upright, isTurn('steel.thumb' + n, 0)),
            thumbActions(1)[n - 1],
            'sataSteel:HANDLE_steel.thumb' + n,
          ),
        )
      : []),
    row(upright, lower, grip),
  ]
  const actions: ActionDef[] = [],
    gestures: GestureStage[] = [],
    poses: PivotPoses[] = []
  if (!hasSataService) {
    const inBox = inSlot('cooler', 'mb.cooler.tower'),
      rad = inSlot('aioRadiator', 'case.radiator')
    const bracket = content.steps.find((step) => step.id === 's.gpuScrews')!
    const looseCard = all(inSlot('gpu', 'mb.pcie16_1'), not(bracket.done))
    const holdCase = {
      when: looseCard,
      reason: '保持机箱当前姿态。托住显卡，先锁好全部机尾挡板螺丝。',
      sources: bracket.sources,
      guideSteps: [{ when: looseCard, step: bracket.id }],
    }
    const free = all(
      not(isSet('display.gpu')),
      not(isSet('display.board')),
      ...(content.parts.some((p) => p.id === 'aioRadiator') ? [any(all(inBox, rad), all(not(inBox), not(rad)))] : []),
    )
    for (const [flag, node, handle, on, off, allowed, target, via, label] of [
      [
        'hub.upright',
        'PIVOT_case.storageStand',
        'HANDLE_case.stand',
        'hub.stand',
        'hub.lower',
        all(free, not(steelOpen)),
        { pos: [0, 0.252, 0.075], rot: [{ axis: 'x', deg: 90 }] },
        { pos: [0, 0.2, 0.05], rot: [{ axis: 'x', deg: 45 }] },
        '拔下显示线，扶住边框转动机箱',
      ],
      [
        'hub.panelOpen',
        'PIVOT_case.stockSteel',
        'HANDLE_hub.panel',
        'hub.openPanel',
        'hub.closePanel',
        upright,
        { pos: [-0.04, -0.21, 0] },
        { pos: [-0.025, 0, 0] },
        '松开防脱螺丝，向机尾退出钢板，再托开',
      ],
    ] as const) {
      const to = target as Transform,
        mid = via as Transform
      poses.push({
        part: 'case',
        node,
        rules: [
          { when: isSet(flag), pose: to },
          { when: all(), pose: {} },
        ],
      })
      for (const forward of [true, false]) {
        const id = forward ? on : off,
          when = all(allowed, forward ? not(isSet(flag)) : isSet(flag))
        const hint = !forward && flag === 'hub.panelOpen' ? '挂回钢板，推至齐平，拧紧防脱螺丝' : label
        actions.push({
          id,
          host: 'case',
          handle,
          label: hint,
          requires: when,
          blockers: flag === 'hub.upright' ? [holdCase] : undefined,
          blockedReason: hint,
          set: { [flag]: forward },
          sources,
        })
        gestures.push({
          id,
          action: id,
          part: 'case',
          handle,
          when: flag === 'hub.upright' ? all(when, not(looseCard)) : when,
          label: hint,
          wrongHint: hint,
          distance: 0.09,
          axis: flag === 'hub.upright' ? [0, forward ? 1 : -1, 0] : [forward ? -1 : 1, 0, 0],
          live: [{ node, from: forward ? {} : to, via: [mid], to: forward ? to : {} }],
          sources,
        })
      }
    }
  }
  const unpowered = any(not(hubConnected), not(fan1Connected), all({ placed: 'rearFan' }, not({ placed: 'rearFanPlug' })))
  return {
    ...content,
    initialFlags: { ...content.initialFlags, ...(!hasSataService && { 'hub.upright': false, 'hub.panelOpen': false }) },
    actions: [...content.actions, ...actions],
    gestures: [...content.gestures, ...gestures],
    poses: [...content.poses, ...poses],
    slots: content.slots.map((s) =>
      s.id === 'case.frontFan.chain' ? { ...s, blockers: [denied], removeBlockers: [denied], sources } : s,
    ),
    steps: content.steps.map((s) =>
      s === step
        ? {
            ...s,
            done: all(fan1Connected, s.done, not(upright)),
            guidedSolution: [...serviceGuide, ...(s.guidedSolution ?? [])],
          }
        : s,
    ),
    postRules: content.postRules.map((rule) =>
      rule.id !== 'post.chaFanEmpty'
        ? rule
        : {
            ...rule,
            when: unpowered,
            rework: {
              while: any(unpowered, upright),
              body: '接回 FAN1，装妥钢板，扶住边框放平机箱。',
              actions: serviceGuide,
            },
            repairStep: [
              { when: any(not(fan1Connected), not(hubConnected), upright), step: step.id },
              { when: { placed: 'rearFan' }, step: 's.rearFanPlug' },
            ],
            details: [
              { when: not(hubConnected), message: '集线器总线未接主板。' },
              { when: not(fan1Connected), message: 'FAN1 未连接。' },
              { when: all({ placed: 'rearFan' }, not({ placed: 'rearFanPlug' })), message: '后扇未接独立针座。' },
            ],
            explanation:
              '逐把目视三把前扇。全停先查集线器总线上板端，只有上扇停则查背线侧 FAN1。主板只读 FAN1 转速。另查选装后扇的独立插头。',
            sources,
            demo: {
              ...rule.demo,
              actions: rule.demo.actions.flatMap((a) =>
                a.type === 'remove' && a.part === 'frontFanUpperPlug' ? [...opening, a, ...closing] : [a],
              ),
            },
          },
    ),
  }
}
