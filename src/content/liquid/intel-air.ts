import type { Action, Content, Demo, StepDef } from '../../engine/types'
import { all, not, put, spacersPlaced } from '../am5/cooler'
import { coolerSteps } from '../am5/steps'
import { withSourceMap } from '../source-map'
import { inSlot, makeLiquidKit } from './nautilus'

const source = 'thermalright.ba120se.intel'
const refs = [{ id: source }]
const setup = makeLiquidKit(true, true, 2)
const stand = 'case.aio.boardStand'
const plate = 'mb.aioBackplate'
const plateOn = inSlot('aioBackplate', plate)
const upright = inSlot('motherboard', stand)
const hook = (name: string) => name.includes('mb.cooler.hook')
const hookSteps = coolerSteps.slice(0, 2)

const prep: StepDef[] = [
  { ...setup.benchSteps[0], id: 's.baStand', title: '扶稳主板，露出安装孔背面', after: ['s.storeCover'], sources: refs },
  {
    ...setup.benchSteps[1],
    id: 's.baBackplate',
    after: ['s.baStand'],
    title: '装入利民 C 背板',
    body: '本演练已预设 1700 档。真机沿滑道向外，把 C 背板四角的滑块都推到 1700 位置。扶住主板边缘，从背面对准四处双位置孔中孔距较大的一档。插座原有加固件留在板上。',
    sources: refs,
  },
  {
    id: 's.baLayFlat',
    after: ['s.baBackplate'],
    title: '托住背板，放平主板',
    body: '一手托住 C 背板，一手扶住主板边缘，将主板放回绝缘桌面，配套背板留在 PCB 下面。',
    framing: 'case',
    shot: {
      kind: 'case',
      anchor: stand,
      secondAnchor: 'desk.board',
      offset: [0, 0.035, 0],
      lens: { span: 0.82, polar: 0.5, azimuth: 0.2 },
    },
    done: all(plateOn, not(upright)),
    solution: [put('motherboard', 'desk.board')],
    sources: refs,
  },
]
const removed = new Set(hookSteps.map((row) => row.id))
const prepare = prep.flatMap((row) => row.solution)
function convert(demo: Demo): Demo {
  // Replace the two AMD release operations embedded in pre-existing fault presets.
  const actions: Action[] = []
  for (const action of demo.actions) {
    if (action.type === 'do' && hook(action.action)) {
      if (action.action === 'mb.cooler.hookN.screwE.to1') actions.push(...prepare)
    } else actions.push(action)
  }
  return { ...demo, base: removed.has(demo.base) ? prep[0].id : demo.base, actions }
}
export function withIntelAir(content: Content): Content {
  const steps = content.steps.flatMap((s): StepDef[] => {
    switch (s.id) {
      case 's.coolerHookScrews':
        return prep
      case 's.coolerHooks':
        return []
      case 's.coolerSpacers':
        return [
          {
            ...s,
            title: '在四角放上蓝色 M 胶柱',
            body: '将四个 LGA1700 蓝色 M 胶柱套在 C 背板露出的四个螺座上。',
            after: ['s.baLayFlat'],
            sources: refs,
          },
        ]
      case 's.coolerBrackets':
        return [
          {
            ...s,
            body: '将 D 金属扣具放在 CPU 两侧。弯耳朝内，中央螺柱朝上。每端用连通孔靠外的 1700 孔瓣对准蓝色 M 胶柱。四处都能直落再带上 E 螺丝，勿用螺丝硬拉支架。',
            variantNote: undefined,
            sources: refs,
          },
        ]
      case 's.coolerBracketScrews':
        return [{ ...s, body: '本演练将 E 螺丝预放在孔位。真机从配件包取四颗 E，从正面穿过 D 支架和蓝色 M 胶柱，对角交替拧入 C 背板。', sources: refs }]
      case 's.coolerPlug':
        return [
          {
            ...s,
            framing: 'board',
            shot: {
              kind: 'board',
              anchor: 'mb.fan.CPU_FAN',
              offset: [-0.012, 0.004, 0],
              lens: { span: 0.1, polar: 0.4, azimuth: Math.PI },
            },
            body: '找到印有 CPU_FAN 的四针插座，让风扇线外壳的槽口对准导向舌，垂直压入。',
          },
        ]
      default:
        return [s]
    }
  })
  const hookFreeFlags = Object.entries(content.initialFlags).filter(([id]) => !hook(id))
  const standSlot = setup.slots.find((s) => s.id === stand)!
  const plateSlot = setup.slots.find((s) => s.id === plate)!
  const kitParts = setup.parts
    .filter((p) => p.id === 'aioBench' || p.id === 'aioBackplate')
    .map((p) => (p.id === 'aioBackplate' ? { ...p, name: '利民 LGA1700 C 背板', model: 'ba120_lga1700_backplate' } : p))
  const parts = content.parts.map((p) => {
    if (p.id === 'coolerFanPlug' && p.tether)
      return {
        ...p,
        tether: {
          ...p.tether,
          route: [
            ...(p.tether.route ?? []),
            {
              part: 'motherboard',
              node: 'ROUTE_mb.fan.CpuPark',
              when: all(inSlot('coolerFan', 'cooler.fan'), not({ placed: 'coolerFanPlug' })),
            },
          ],
          routeRest: [0, 0.004, 0] as [number, number, number],
        },
      }
    if (p.id === 'coolerSpacers') return { ...p, name: '蓝色 M 胶柱 ×4', model: 'ba120_lga1700_spacers' }
    if (p.kind === 'coolerBracket') return { ...p, model: 'ba120_lga1700_bracket' }
    return p
  })
  const adapted: Content = {
    ...content,
    steps,
    parts: [...parts, ...kitParts],
    slots: [
      ...content.slots.map((s) =>
        s.id === 'mb.cooler.spacers'
          ? {
              ...s,
              requires: plateOn,
              blockedReason: '先将 C 背板装到主板背面。',
              snapOffsets: plateSlot.snapOffsets,
              sources: refs,
            }
          : s.kind === 'coolerBracket'
            ? { ...s, blockedReason: '先把四个蓝色 M 胶柱套在 C 背板露出的螺座上，再放 D 支架。', sources: refs }
            : s,
      ),
      { ...standSlot, sources: refs },
      { ...plateSlot, requires: upright, removeRequires: all(upright, not(spacersPlaced)),
        removeBlockedReason: '先断电。若已装风扇和塔体，先依次拆下。托稳板背，卸下 E 螺丝、D 支架和蓝色 M 胶柱。将主板放回板托，托住并取下 C 背板。插座原有加固件留在板上。',
        sources: refs },
    ],
    actions: content.actions.filter((row) => !hook(row.id)),
    gestures: content.gestures.filter((row) => !hook(row.id)),
    poses: content.poses.filter((row) => !hook(row.node)),
    initialFlags: Object.fromEntries(hookFreeFlags),
    oneHot: content.oneHot.filter((group) => !group.some(hook)),
    mistakes: content.mistakes.map((m) => ({ ...m, demo: convert(m.demo) })),
    postRules: content.postRules.map((rule) => ({
      ...rule,
      ...(rule.id === 'post.coolerOldPaste' && {
        explanation: '重新安装散热器前，断电后用异丙醇和无绒布清除顶盖和底座上的旧导热膏。待两面洁净、干燥后重新涂膏。',
      }),
      demo: convert(rule.demo),
      repairStep: Array.isArray(rule.repairStep)
        ? rule.repairStep.flatMap((row) =>
            removed.has(row.step)
              ? row.step === hookSteps[0].id
                ? prep.map((s) => ({ when: not(s.done), step: s.id }))
                : []
              : [row],
          )
        : rule.repairStep,
    })),
  }
  return withSourceMap(adapted, { 'thermalright.ba120se': source, 'ek.am5': source, 'amd.tim': 'intel.tim', 'amd.paste': 'intel.tim' }, [
    { id: 'intel.tim', title: 'Intel · 重新安装散热器前清洁两面并重新涂膏',
      url: 'https://www.intel.com/content/www/us/en/support/articles/000005576/processors.html', accessed: '2026-12-03' },
    {
      id: source,
      title: '利民 Burst Assassin 120 SE 安装折页 · INTEL LGA1700/1851、C 背板与 M 胶柱',
      url: 'https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf',
      accessed: '2026-12-02',
    },
  ])
}
