import type { Action, Cond, Content, Demo, PartDef, PostRuleDef, SlotDef, SourceDef, StepDef } from '../../engine/types'
import {
  all,
  any,
  coolerActions,
  coolerGestures,
  coolerParts,
  coolerPoses,
  coolerSlots,
  doAction,
  not,
  put,
  removeCooler,
} from '../am5/cooler'
import { loosen, takeOut, guide } from '../am5/board-rework'
import { openCaseForRepair } from '../am5/case-access'
import { rearMounted, rearPowered } from '../am5/fans'
import { rearCableShot } from '../am5/shots'
import { coolerSteps } from '../am5/steps'
import { inSlot, makeLiquidKit, type LiquidKit } from './nautilus'
import { withSourceMap } from '../source-map'

export const liquidSources: SourceDef[] = [
  [
    'corsair.nautilus360',
    'CORSAIR CW-9060088-WW / CW-9060089-WW · Intel、AMD 扣具及接线',
    'https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/',
  ],
  [
    'corsair.nautilus.new',
    'CORSAIR CW-9061060-WW 单型号安装手册',
    'https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-360-rs/',
  ],
  [
    'corsair.rs120',
    'CORSAIR RS120 无灯排扇 · 串接、尺寸及额定电流',
    'https://www.corsair.com/us/en/p/120mm-fans/co-9050188-ww/rs120-120mm-pwm-fan-co-9050188-ww',
  ],
  [
    'corsair.nautilus.dimensions',
    'CORSAIR NAUTILUS · 240 与 360 mm 冷排规格、软管长度',
    'https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/corsair-nautilus-rs-and-rs-argb-aios-everything-you-need-to-know/',
  ],
  [
    'fractal.northRoof',
    'Fractal North 顶置冷排及主板元件限高',
    'https://support.fractal-design.com/support/solutions/articles/4000189453-north-radiator-compatibility',
  ],
  [
    'fractal.northXL',
    'Fractal North XL 机箱手册 · 顶置冷排与侧板',
    'https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf',
  ],
  [
    'fractal.northXL.spec',
    'Fractal North XL 规格书 · 三前扇、透明侧板和防脱螺丝',
    'https://assets.fractal-design.com/files/uxzbxy2o/production/b37905543999e978d5829a0baf766a6e086de742.pdf#page=5',
  ],
  [
    'fractal.northXL.hub',
    'Fractal North XL 原配三前扇与 PWM 集线器',
    'https://support.fractal-design.com/support/solutions/articles/4000203868-north-xl-fan-compatibility-and-fan-hub',
  ],
].map(([id, title, url]) => ({ id, title, url, accessed: '2026-12-02' }))
const obsolete = (id: string) => id.startsWith('s.cooler')
const airFlag = (id: string) => /^(mb\.cooler\.hook|cooler\.|mb\.cpu\.paste\.)/.test(id)
const remove = (part: string): Action => ({ type: 'remove', part })
const pumpOff = [
  remove('coolerFanPlug'),
  ...[1, 0].flatMap((k) => [1, 2, 3, 4].map((n) => doAction('pump.nut' + n + '.to' + k))),
  put('cooler', 'case.pumpDesk'),
]
// Route the XL hub across the bottom edge of the installed board, below the GPU.
const hubSlot = (aio: LiquidKit) => (!aio.intel && aio.isXL ? 'mb.fan.CHA_FAN3' : 'mb.fan.CHA_FAN2')
export const xlLoad =
  '总线从本板一个 1 A 针座取电。三把前扇共 0.72 A，剩 0.28 A。再接 0.37 A 的后扇会到 1.09 A，后扇单独上板。总线长度按 450 mm 估算，理线点仅示例。'
const fanOneOn = inSlot('frontFanUpperPlug', 'case.frontFan.chain')
const rearSlot = (aio: LiquidKit) => (!aio.intel && aio.isXL ? 'mb.fan.CHA_FAN4' : 'mb.fan.CHA_FAN3')
const open = ['s.casePanelScrews', 's.casePanelOff']
const cutIds = (rows: { id: string }[]) => new Set(rows.map((row) => row.id))
const stepIds = cutIds(coolerSteps),
  airParts = cutIds(coolerParts),
  airActions = cutIds(coolerActions),
  airGestures = cutIds(coolerGestures)
const airSlots = cutIds(coolerSlots.filter((slot) => !slot.id.startsWith('mb.fan.')))
const airPoses = new Set(coolerPoses.map((p) => p.part + ':' + p.node))
function buildSteps(content: Content, aio: LiquidKit) {
  const hubOn = inSlot('frontFanLowerPlug', hubSlot(aio))
  const steps: StepDef[] = []
  for (const step of content.steps) {
    if (step.id === coolerSteps[0].id) {
      if (!aio.intel)
        steps.push(
          ...content.steps
            .filter((row) => row.id === 's.coolerHookScrews' || row.id === 's.coolerHooks')
            .map((row) => ({ ...row, sources: aio.manual })),
        )
      steps.push(...aio.benchSteps)
    }
    if (stepIds.has(step.id)) continue
    switch (step.id) {
      case 's.casePanelScrews':
        steps.push({ ...step, after: ['s.aioStandoffs'], sources: aio.xl })
        break
      case 's.boardIntoCase':
        steps.push({
          ...step,
          after: [...step.after, 's.aioStandoffs'],
          shot: {
            kind: 'case',
            anchor: aio.intel ? 'case.aio.boardStand' : 'desk.board',
            secondAnchor: 'case.tray',
            offset: [0, 0.06, 0],
            lens: { span: 0.62, polar: 0.6, azimuth: 0.4 },
          },
        })
        break
      case 's.frontFanChain':
        if (!aio.isXL)
          steps.push({
            ...step,
            body: '本演练将上前扇的四孔头插入下前扇线上的串接座。对准两道导轨，握硬壳推到底。',
            variantNote: '机箱原配风扇线长各按 500 mm 估算。',
          })
        break
      case 's.atx24Mb':
        // Look in from the lower edge of the board, past the two installed hoses.
        steps.push(aio.isXL || aio.intel ? step : { ...step, framing: 'detail', shot: {
          kind: 'detail', anchor: 'mb.atxPwr', secondAnchor: 'case:ROUTE_case.grommetUpper',
          offset: [0, .015, .010], lens: { span: .27, polar: .6, azimuth: 0, distance: .8 },
        } })
        break
      case 's.acIn':
        // The XL's rear inlet sits farther from the loose C13 plug on the desk.
        steps.push({ ...step, shot: rearCableShot('acPlug', 'psu.ac', 0.55, 0.74) })
        break
      case 's.frontFanHeader':
        if (!aio.isXL) {
          steps.push({ ...step, guidedSolution: undefined, variantNote: '本演练将这组前扇接 CHA_FAN2。' })
          break
        }
        steps.push({
          ...step,
          title: '连接前扇集线器',
          body:
            '把 North XL 集线器的总线接到底边的 ' +
            hubSlot(aio).split('.').pop() +
            '。三把前扇共享调速，只有 FAN1 回报转速。' +
            xlLoad,
          after: ['s.fpHda'],
          done: all(fanOneOn, hubOn),
          solution: [put('frontFanLowerPlug', hubSlot(aio))],
          guidedSolution: [
            { when: not(fanOneOn), action: put('frontFanUpperPlug', 'case.frontFan.chain') },
            {
              when: not(hubOn),
              action: put('frontFanLowerPlug', hubSlot(aio)),
              framing: 'detail',
              shot: {
                kind: 'detail',
                anchor: hubSlot(aio),
                secondAnchor: 'case:ROUTE_case.hubExit',
                offset: [0, 0.004, 0],
                lens: { span: 0.085, distance: 0.52, polar: 0.23, azimuth: Math.PI },
              },
            },
          ],
          sources: aio.fanRefs,
          variantNote: undefined,
        })
        break
      case 's.rearFanPlug':
        steps.push({
          ...step,
          body: '选装的后置 Aspect 12 PWM 单独接 ' + rearSlot(aio).split('.').pop() + '，握住四孔插头外壳，沿导向舌压入。',
          done: inSlot('rearFanPlug', rearSlot(aio)),
          solution: [put('rearFanPlug', rearSlot(aio))],
          guidedSolution: undefined,
          sources: aio.fanRefs,
        })
        break
      default:
        steps.push(step)
    }
    if (step.id === (aio.intel ? 's.epsCpu2' : 's.epsCpu')) steps.push(...aio.caseSteps)
  }
  return steps
}

export function withXLPart(part: PartDef): PartDef {
  // Laid on its side, the XL's open rim is 25 mm higher than the standard North.
  if (part.carryHeight) part = { ...part, carryHeight: part.carryHeight + .025 }
  switch (part.id) {
    case 'case':
      return { ...part, model: 'case_north_xl', name: 'North XL 白色橡木机箱' }
    case 'glassPanel':
      return { ...part, model: 'case_glass_north_xl', name: 'North XL 透明玻璃侧板', carryHeight: 0.265 }
    case 'motherboard':
      return { ...part, carryHeight: 0.265 }
    case 'frontFanUpperPlug':
      return {
        ...part,
        name: 'FAN1 原配前扇线',
        slotKinds: ['fanChain'],
        tether: {
          ...part.tether!,
          route: [{ part: 'case', node: 'ROUTE_case.frontFanUpper', when: all() }],
          routeRest: [0.01, 0.02, 0.01],
        },
      }
    case 'frontFanLowerPlug':
      return {
        ...part,
        name: '机箱 PWM 集线器总线',
        tether: {
          host: 'case',
          node: 'CABLE_case.hubOut',
          approaches: { 'mb.fan.CHA_FAN2': [0, .021, 0], 'mb.fan.CHA_FAN3': [0, .021, 0] },
          lengthMm: 450,
          diameterMm: 2,
          route: [
            ...['HubBoot', 'HubUnderTray', 'HubSpine'].map(tag => ({ part: 'case', node: 'ROUTE_case.pwm' + tag, when: all() })),
            ...['Behind', 'Bend', 'Exit'].map(tag => ({ part: 'case', node: 'ROUTE_case.hub' + tag, when: all() })),
            { part: 'case', node: 'ROUTE_case.pwmHubIntel', when: inSlot(part.id, 'mb.fan.CHA_FAN2') },
            { part: 'case', node: 'ROUTE_case.pwmHubHeader', when: inSlot(part.id, 'mb.fan.CHA_FAN3') },
          ],
          routeRest: [0, 0.01, 0.005],
        },
      }
    default:
      return part
  }
}

function withXLSlot(slot: SlotDef, aio: LiquidKit): SlotDef {
  const assigned: Record<string, string> = {
    'mb.fan.CPU_FAN': 'coolerFanPlug',
    'mb.fan.CPU_OPT': aio.fanLeads[0],
    'mb.fan.CHA_FAN1': aio.fanLeads[2],
    [hubSlot(aio)]: 'frontFanLowerPlug',
    [rearSlot(aio)]: 'rearFanPlug',
  }
  if (slot.id.startsWith('mb.fan.')) {
    const owner = assigned[slot.id]
    return {
      ...slot,
      kind: owner ? 'fanPlug' : 'sparePWM',
      acceptsPart: owner,
      wrongPartReason:
        '泵接 CPU_FAN，串接的两把排扇接 CPU_OPT。' +
        (aio.fanCount === 3 ? '第三把排扇接 CHA_FAN1。' : '') +
        '前置风扇总线接 ' +
        hubSlot(aio).split('.').pop() +
        '。',
      sources: aio.fanRefs,
    }
  }
  if (slot.id === 'case.tray') return { ...slot, removeBlockers: [aio.preventBoardLift, ...(slot.removeBlockers ?? [])] }
  if (aio.isXL && slot.id === 'bench.glassDesk')
    return { ...slot, marker: { center: [-0.006, -0.0085, 0.0015], size: [0.415, 0.472] }, sources: aio.xl }
  if (slot.id === 'case.frontFan.chain') return { ...slot, acceptsPart: 'frontFanUpperPlug', sources: aio.fanRefs }
  return slot
}
// AM5 retains the board's two original hook mechanisms. Their return interlock now
// checks the Corsair standoffs occupying the same four stock-backplate holes.
function hookClearance(condition: Cond): Cond {
  if ('placed' in condition && condition.placed === 'coolerSpacers') return inSlot('aioStandoffs', 'mb.aioStandoffs')
  if ('not' in condition) return not(hookClearance(condition.not))
  if ('all' in condition) return all(...condition.all.map(hookClearance))
  if ('any' in condition) return any(...condition.any.map(hookClearance))
  return condition
}
const key = (a: Action) =>
  a.type === 'do' ? 'do:' + a.action : a.type + ':' + a.part + (a.type === 'place' ? ':' + a.slot + ':' + a.rotation : '')
// Fault presets include subsequences of the ordinary assembly guide. Substitute the
// corresponding liquid-build sequence, keeping the actual fault and unrelated work intact.
function demoConverter(input: Content, steps: StepDef[], aio: LiquidKit) {
  const byId = new Map(steps.map((s) => [s.id, s]))
  const install = aio.caseSteps.flatMap((s) => s.solution)
  const finalEPS = input.steps.find((s) => s.id === (aio.intel ? 's.epsCpu2' : 's.epsCpu'))!
  const boardLeads = aio.fanLeads.filter((_, i) => i !== 1)
  const serviceRemoval = [...boardLeads.map(remove), ...pumpOff]
  const serviceRefit = [
    doAction('aio.repaste'),
    ...byId.get('s.aioPump')!.solution,
    ...byId.get('s.aioNuts')!.solution,
    ...byId.get('s.aioPumpLead')!.solution,
    put('aioFan1Plug', aio.leadSlots[0]),
    ...(aio.fanCount === 3 ? [put('aioFan3Plug', aio.leadSlots[2])] : []),
  ]
  const map: { from: string[]; to: Action[] }[] = [
    { from: removeCooler.map(key), to: pumpOff },
    ...coolerSteps.map((s, i) => ({
      from: s.solution.map(key),
      to:
        i === 0
          ? steps
              .filter(
                (row) =>
                  row.id === 's.coolerHooks' || row.id === 's.coolerHookScrews' || aio.benchSteps.some((s) => s.id === row.id),
              )
              .flatMap((row) => row.solution)
          : [],
    })),
    ...['s.frontFanChain', 's.frontFanHeader', 's.rearFanPlug'].map((id) => ({
      from: input.steps.find((s) => s.id === id)!.solution.map(key),
      to: byId.get(id)?.solution ?? [],
    })),
  ]
    .filter((row) => row.from.length)
    .sort((a, b) => b.from.length - a.from.length)
  return (demo: Demo, serviceBoard = false): Demo => {
    // A board service leaves the radiator screwed to the roof, removing only
    // the pump and the two harnesses that bridge the radiator and motherboard.
    const transitions = [
      ...map,
      { from: finalEPS.solution.map(key), to: [...finalEPS.solution, ...(serviceBoard ? serviceRefit : install)] },
    ]
    if (serviceBoard) transitions.push({ from: ['do:case.board.lift'], to: [...serviceRemoval, doAction('case.board.lift')] })
    const actions: Action[] = []
    const keys = demo.actions.map(key)
    for (let i = 0; i < keys.length; i++) {
      const match = transitions.find((row) => row.from.every((s, j) => s === keys[i + j]))
      if (match) {
        actions.push(...match.to)
        i += match.from.length - 1
        continue
      }
      const a = demo.actions[i]
      if (a.type === 'do' && airActions.has(a.action)) continue
      if (a.type !== 'do' && airParts.has(a.part) && a.part !== 'coolerFanPlug') continue
      actions.push(a)
    }
    return { ...demo, base: obsolete(demo.base) ? (aio.intel ? 's.aioStand' : 's.coolerHookScrews') : demo.base, actions }
  }
}
function coolingPost(steps: StepDef[], aio: LiquidKit): PostRuleDef[] {
  const replay = (ids: string[]) => ids.flatMap((id) => steps.find((s) => s.id === id)!.solution)
  const withFault = (...actions: Action[]): Demo => ({
    base: 'complete',
    actions: [
      ...replay(open),
      ...actions,
      ...replay(['s.glassOn']),
      ...['display.toGpu', 'power.acIn', 'power.switchOn', 'power.button'].map(doAction),
    ],
  })
  function stop(id: string, when: Cond, message: string, explanation: string, repair: string | string[], demo: Demo): PostRuleDef {
    return {
      id: 'post.aio' + id,
      when,
      message,
      explanation,
      severity: 'fatal',
      outcome: 'paused',
      certainty: 'confirmed',
      demo,
      repairStep: [
        ...openCaseForRepair,
        ...(id === 'RadiatorMount' ? [{ when: inSlot('topPanel', 'case.top'), step: 's.aioTop' }] : []),
        ...(Array.isArray(repair) ? repair : [repair]).map((id) => ({
          when: not(steps.find((s) => s.id === id)!.done),
          step: id,
        })),
      ],
      sources: aio.manual,
    }
  }
  return [
    stop(
      'PumpMount',
      not(aio.pumpReady),
      '冷头尚未装好或压紧。',
      '断电后检查背板、四根立柱和冷头的四颗螺母。将冷头放平，对角分次拧紧。',
      [
        ...(aio.intel ? ['s.aioBackplate'] : ['s.coolerHookScrews', 's.coolerHooks', 's.aioFork']),
        's.aioStandoffs',
        's.aioCap',
        's.aioPump',
        's.aioNuts',
      ],
      withFault(doAction('pump.nut1.to1')),
    ),
    stop(
      'RadiatorMount',
      not(aio.mountReady),
      '冷排或排扇的固定件尚未就位。',
      '断电取下顶盖。检查每把排扇的长螺丝，以及冷排顶架上的短螺丝和垫片。',
      ['s.aioFan1', 's.aioFan2', ...(aio.fanCount === 3 ? ['s.aioFan3'] : []), 's.aioRadiator', 's.aioRadiatorScrews'],
      withFault(
        doAction('aio.slideTop'),
        put('topPanel', 'case.topDesk'),
        doAction('rad.short1.to0'),
        put('topPanel', 'case.top'),
        doAction('aio.lockTop'),
      ),
    ),
    stop(
      'PumpLead',
      all(aio.pumpReady, not(aio.pumpPowered)),
      '水泵没有接到 CPU_FAN。',
      '先断电，将冷头引出的泵线接到 CPU_FAN，再开机核对转速。',
      's.aioPumpLead',
      withFault(remove('coolerFanPlug')),
    ),
    stop(
      'FanLeads',
      not(all(...aio.feeds)),
      '冷排风扇的 PWM 线尚未接齐。',
      aio.fanCount === 3
        ? '断电。沿第二扇的四孔 PWM 插头，确认它插在第一扇的串接端。再检查第一扇到 CPU_OPT、第三扇到 CHA_FAN1 的两路插头。'
        : '检查第二扇至第一扇的串接头，再检查第一扇至 CPU_OPT 的总线。',
      's.aioFanLeads',
      withFault(remove(aio.fanLeads.at(-1)!)),
    ),
  ]
}
const defaultKit = makeLiquidKit(true, true, 3)
export function withNorthXLLiquid(content: Content, aio: LiquidKit = defaultKit): Content {
  const hubOn = inSlot('frontFanLowerPlug', hubSlot(aio))
  const fans = { ...content.postEffects!.fans }
  delete fans['PIVOT_fan.rotor'] // The liquid kit replaces the tower and its clip-on fan.
  if (aio.isXL) {
    fans['PIVOT_case.frontFanUpper.rotor'] = all(fanOneOn, hubOn)
    fans['PIVOT_case.frontFanMiddle.rotor'] = hubOn
    fans['PIVOT_case.frontFanLower.rotor'] = hubOn
  }
  const fanPower = [aio.feeds[0], all(aio.feeds[0], aio.feeds[1]), aio.feeds[2]]
  for (let i = 0; i < aio.fanCount; i++) {
    const fan = 'aioFan' + (i + 1)
    fans[fan + ':PIVOT_rs120.rotor'] = all(inSlot(fan, 'rad.fan' + (i + 1)), fanPower[i])
  }
  const steps = buildSteps(content, aio),
    convertDemo = demoConverter(content, steps, aio)
  const retainHook = (id: string) => !aio.intel && id.includes('mb.cooler.hook')
  const removeRules = new Set(['post.noCooler', 'post.springsUnengaged', 'post.cpuFanEmpty'])
  const postRules = content.postRules
    .filter((rule) => !rule.id.startsWith('post.cooler') && !removeRules.has(rule.id))
    .map((rule): PostRuleDef => {
      const demo = convertDemo(rule.demo, rule.id === 'post.extraStandoff')
      if (rule.id === 'post.extraStandoff' && rule.rework) {
        return {
          ...rule,
          demo,
          rework: {
            ...rule.rework,
            actions: [
              ...[...aio.fanLeads.filter((_, i) => i !== 1), 'coolerFanPlug'].map(takeOut),
              ...loosen(
                ['pump.nut1', 'pump.nut2', 'pump.nut3', 'pump.nut4'],
                2,
                { placed: 'cooler', in: 'mb.cooler.tower' },
                'board',
              ),
              guide({ placed: 'cooler', in: 'mb.cooler.tower' }, put('cooler', 'case.pumpDesk')),
              ...rule.rework.actions,
            ],
          },
        }
      }
      if (!aio.isXL && rule.id === 'post.chaFanEmpty')
        return { ...rule, demo, sources: aio.fanRefs,
          explanation:'本演练把两把前扇串接到 CHA_FAN2。断电后检查下扇上板端和下扇线上的串接座。分别目视两把前扇，再查选装后扇的独立插头。' }
      if (aio.isXL && rule.id === 'post.chaFanEmpty')
        return {
          ...rule,
          demo,
          repairStep: [
            { when: not(all(hubOn, fanOneOn)), step: 's.frontFanHeader' },
            { when: all(rearMounted, not(rearPowered)), step: 's.rearFanPlug' },
          ],
          when: any(not(hubOn), not(fanOneOn), all(rearMounted, not(rearPowered))),
          details: [
            { when: not(hubOn), message: '前扇集线器未获电。' },
            { when: not(fanOneOn), message: '集线器 FAN1 上的前扇未连接。' },
            { when: all(rearMounted, not(rearPowered)), message: '后扇未连接。' },
          ],
          explanation:
            '逐把目视三把前扇。全停先查总线上板端，只有上扇停则查集线器 FAN1。主板只读取 FAN1 转速。另查选装后扇的独立插头。',
          sources: aio.fanRefs,
        }
      return { ...rule, demo }
    })
  return withSourceMap(
    {
      ...content,
      steps,
      parts: [...content.parts.filter((p) => !airParts.has(p.id)).map((p) => (aio.isXL ? withXLPart(p) : p)), ...aio.parts],
      slots: [
        ...content.slots.filter((s) => !airSlots.has(s.id)).map((s) => withXLSlot(s, aio)),
        ...aio.slots.map((s) =>
          s.id === 'mb.cooler.tower'
            ? { ...s, blockers: [...(s.blockers ?? []), aio.boardMustBeFixed] }
            : s.id === 'case.aio.boardStand' && aio.intel
              ? { ...s, removeBlockers: [aio.plateSupported] }
              : s,
        ),
      ],
      actions: [
        ...content.actions
          .filter((a) => !airActions.has(a.id) || retainHook(a.id))
          .map((a) =>
            a.id === 'case.board.lift' || a.id === 'case.board.pull'
              ? { ...a, blockers: [...(a.blockers ?? []), aio.preventBoardLift] }
              : retainHook(a.id) && a.requires
                ? { ...a, requires: hookClearance(a.requires), sources: aio.manual }
                : a,
          ),
        ...aio.actions,
      ],
      gestures: [
        ...content.gestures
          .filter((s) => !airGestures.has(s.id) || retainHook(s.id))
          .map((s) =>
            s.action === 'case.board.lift' || s.action === 'case.board.pull'
              ? { ...s, when: all(s.when, not(aio.preventBoardLift.when)) }
              : retainHook(s.id)
                ? { ...s, when: hookClearance(s.when), sources: aio.manual }
                : s,
          ),
        ...aio.gestures,
      ],
      poses: [
        ...content.poses.filter((p) => !airPoses.has(p.part + ':' + p.node) || retainHook(p.node)),
        ...aio.poses,
        ...(!aio.isXL ? [{ part: 'case', node: 'PIVOT_case.stockTop', rules: [{ when: all(), pose: { visible: false } }] }] : []),
      ],
      mistakes: content.mistakes.filter((m) => !m.id.startsWith('cooler.')).map((m) => ({ ...m, demo: convertDemo(m.demo) })),
      postRules: [...postRules, ...coolingPost(steps, aio)],
      postEffects: { ...content.postEffects!, fans },
      initialPlacements: {
        ...content.initialPlacements,
        topPanel: { slot: 'case.top', rotation: 0 },
        aioRadiator: { slot: 'case.radiatorDesk', rotation: 0 },
        cooler: { slot: 'case.pumpDesk', rotation: 0 },
        ...(aio.isXL ? { frontFanUpperPlug: { slot: 'case.frontFan.chain', rotation: 0 as const } } : {}),
      },
      initialFlags: {
        ...Object.fromEntries(Object.entries(content.initialFlags).filter(([id]) => !airFlag(id) || retainHook(id))),
        ...aio.flags,
      },
      oneHot: [...content.oneHot.filter((group) => !group.some(airFlag) || group.some(retainHook)), ...aio.groups],
    },
    aio.isXL
      ? {
          'fractal.north': 'fractal.northXL',
          'fractal.northTop': 'fractal.northXL.spec',
          'fractal.northSpec': 'fractal.northXL.spec',
          'community.northLocator': 'fractal.northXL',
        }
      : {},
    liquidSources.filter(
      (source) =>
        source.id.startsWith('corsair.') ||
        (aio.isXL ? source.id.startsWith('fractal.northXL') : source.id === 'fractal.northRoof'),
    ),
  )
}
