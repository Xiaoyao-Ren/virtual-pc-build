import type { Action, Cond, Content, Demo, StepDef } from '../../engine/types'
import { any, all, not, put } from '../am5/cooler'
import { modularGuide } from '../am5/steps'
import { psuRoute, unplugBoardPower } from '../am5/cables'

const heads = ['epsCpu', 'epsCpu2']
const ports = ['mb.atx12v1', 'mb.atx12v2']
const primary = { occupied: ports[0] },
  secondary = { occupied: ports[1] }
const inserted = any(primary, secondary)
const complete = all(primary, secondary)
type Guide = NonNullable<StepDef['guidedSolution']>

function addUnplugRows(rows: Guide): Guide {
  return rows.flatMap((row) =>
    row.action.type === 'remove' && row.action.part === 'epsCpu'
      ? [{ ...row, when: swapHead(row.when), action: { type: 'remove' as const, part: 'epsCpu2' } }, row]
      : [row],
  )
}

function swapHead(when: Cond): Cond {
  if ('placed' in when && when.placed === 'epsCpu') return { ...when, placed: 'epsCpu2' }
  if ('all' in when) return all(...when.all.map(swapHead))
  if ('any' in when) return any(...when.any.map(swapHead))
  if ('not' in when) return not(swapHead(when.not))
  return when
}

// A demo that reconstructs an assembled machine also reconstructs its second EPS lead.
function expandDemo(demo: Demo) {
  demo.actions = demo.actions.flatMap((action): Action[] => {
    if (action.type === 'do') return [action]
    if (action.part === 'epsCpu')
      return [action, action.type === 'place' ? put('epsCpu2', ports[1]) : { type: 'remove', part: 'epsCpu2' }]
    if (action.type === 'place' && action.part === 'epsPsu') return [action, put('epsPsu2', 'psu.cpuPcie3')]
    return [action]
  })
}

export function intelPower(content: Content) {
  const psu = content.parts.find((part) => part.id === 'epsPsu')!
  const cpu = content.parts.find((part) => part.id === 'epsCpu')!
  content.parts.push(
    { ...psu, id: 'epsPsu2', name: '第二条 CPU EPS 线（电源端）' },
    {
      ...cpu,
      id: 'epsCpu2',
      name: '第二条 EPS 4+4 头',
      tether: { ...cpu.tether!, host: 'epsPsu2', routeRest: [0.046, 0.0118, 0.024],
        route: [...psuRoute('eps2', ['relief', 'drop', 'pass', 'rear', 'rail', 'top']),
          { part: 'case', node: 'ROUTE_case.psu.eps2.rise', when: { placed: 'epsCpu2' } }] },
    },
  )
  const eps = content.slots.find((slot) => slot.id === ports[0])!
  eps.acceptsPart = heads
  content.slots.push({ ...eps, id: ports[1] })
  const seen = new WeakSet<object>()
  const guarded = (blocker: { when: Cond; reason: string }) => {
    if (seen.has(blocker) || blocker.reason !== unplugBoardPower.reason) return
    seen.add(blocker)
    blocker.when = any(blocker.when, { placed: 'epsCpu2' })
  }
  for (const slot of content.slots) {
    slot.blockers?.forEach(guarded)
    slot.removeBlockers?.forEach(guarded)
  }
  content.actions.forEach((action) => action.blockers?.forEach(guarded))

  const modular = content.slots.filter((s) => s.kind === 'psuCpuPcie').map((s) => s.id)
  const source = [{ id: 'z790.power' }, { id: 'corsair.rmx' }]
  const plugRows = (preferred: string): Guide =>
    [preferred, ...ports.filter((port) => port !== preferred)].flatMap((slot) =>
      heads.map((part) => ({
        when: all(not({ occupied: slot }), not({ placed: part }), {
          placed: part === heads[0] ? 'epsPsu' : 'epsPsu2',
        }),
        action: put(part, slot),
      })),
    )
  content.steps = content.steps.flatMap((step) => {
    if (step.guidedSolution) step.guidedSolution = addUnplugRows(step.guidedSolution)
    if (step.id === 's.epsPsu')
      return [
        step,
        {
          ...step,
          id: 's.epsPsu2',
          after: ['s.epsPsu'],
          title: '把第二条 EPS 线插进电源 CPU / PCIe 空座',
          body: '取第二根原配 CPU 线，把一体式八针端压入另一个空座，留出 4+4 端给主板第二个 CPU 供电口。',
          done: { placed: 'epsPsu2' },
          solution: [put('epsPsu2', 'psu.cpuPcie3')],
          guidedSolution: addUnplugRows(modularGuide('epsPsu2', 'psu.cpuPcie3', modular)),
          sources: source,
        },
      ]
    if (step.id === 's.atx24Psu') step.after = ['s.epsPsu2']
    if (step.id === 's.atx24Mb') step.after = ['s.epsCpu2', 's.atx24Psu']
    if (step.id !== 's.epsCpu') return [step]
    step.title = '并齐第一根 EPS 4+4，接入板顶的八针座'
    step.body =
      '找到主板上缘靠近后置接口的两只 ATX_12V 插座。把一根 CPU 线的两半并齐，夹扣对准座边凸缘，压到底。两根原配 EPS 线可互换。'
    step.done = inserted
    step.guidedSolution = plugRows(ports[0])
    return [
      step,
      {
        ...step,
        id: 's.epsCpu2',
        after: ['s.epsCpu', 's.epsPsu2'],
        title: '把第二根 EPS 4+4 接到剩下的八针座',
        body: '第二根独立 CPU 线从机箱板顶穿回。两半并齐，插进剩下的 ATX_12V 八针座，确认两个插头都已扣住。',
        done: complete,
        solution: [put('epsCpu2', ports[1])],
        guidedSolution: plugRows(ports[1]),
        sources: source,
      },
    ]
  })

  for (const demo of new Set([...content.mistakes, ...content.postRules].map((rule) => rule.demo)))
    if (demo) expandDemo(demo)
  for (const rule of content.postRules) if (rule.rework) rule.rework.actions = addUnplugRows(rule.rework.actions)
  const none = content.postRules.find((rule) => rule.id === 'post.noEps')!
  none.when = not(inserted)
  none.message = '两个 CPU 八针供电口都空着。'
  none.explanation =
    '关机并拔掉市电，核对电源端和主板端的 CPU 供电线，把两根原配 EPS 线分别接到 ATX_12V_1 和 ATX_12V_2。'
  none.sources = source
  const oldRepair = typeof none.repairStep === 'object' ? none.repairStep : []
  const missingSecond = { when: not({ placed: 'epsPsu2' }), step: 's.epsPsu2' }
  none.repairStep = [missingSecond, ...oldRepair]
  content.postRules.push({
    id: 'post.singleEps',
    when: all(inserted, not(complete)),
    severity: 'warning',
    outcome: 'ok',
    certainty: 'hint',
    message: '主板只连接了一路八针 CPU 供电。',
    explanation:
      'Z790-PLUS WIFI 手册要求接好两只八针座。关机断电后，用第二根 EPS 线补齐供电，再运行高负载。单路供电时的启动表现取决于硬件。',
    repairStep: [
      missingSecond,
      ...oldRepair.map((row) => (row.step === 's.epsCpu' ? { ...row, step: 's.epsCpu2' } : row)),
    ],
    sources: source,
    demo: { ...none.demo, actions: none.demo.actions.filter((a) => a.type !== 'remove' || a.part !== 'epsCpu') },
  })
}
