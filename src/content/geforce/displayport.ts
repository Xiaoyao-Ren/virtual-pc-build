import type { ActionDef, Content, SlotDef, StepDef, StepShot } from '../../engine/types'

const ports = ['gpu.dp1', 'gpu.dp2', 'gpu.dp3', 'gpu.dp4']
const flags = ports.slice(1).map((_, i) => 'display.dp' + (i + 2))
const cleared = Object.fromEntries(flags.map(flag => [flag, false]))
const dpText = (text: string) => text.replaceAll('HDMI', 'DP')
const dpAnchor = (id: string) => id === 'gpu.hdmi' ? ports[0] : id === 'mb.hdmi' ? 'mb.dp' : id
const adaptShot = (shot?: StepShot) => shot && { ...shot, anchor: dpAnchor(shot.anchor),
  secondAnchor: shot.secondAnchor && dpAnchor(shot.secondAnchor) }
function adaptGuide(row: NonNullable<StepDef['guidedSolution']>[number]) {
  const shot = adaptShot(row.shot)
  if (shot && row.action.type === 'do' && row.action.action === 'display.off') {
    shot.anchor = 'hdmiPlug:HANDLE_plug.body'
  }
  return { ...row, shot, body: row.body && dpText(row.body) }
}

// Keep the shared display lead and lesson IDs so the installation/rework actions stay identical.
export function withDisplayPort(content: Content): Content {
  const actions = content.actions.flatMap((a): ActionDef[] => {
    if (a.cableHead?.part !== 'hdmiPlug') return [a]
    const head = a.cableHead
    const base = { ...a, set: { ...a.set, ...cleared }, label: dpText(a.label),
      blockedReason: a.blockedReason && dpText(a.blockedReason) }
    if (a.id === 'display.toGpu') return ports.map((port, i) => ({ ...base,
      id: i ? 'display.toGpu' + (i + 1) : a.id, label: 'DP 接显卡第 ' + (i + 1) + ' 口',
      cableHead: { ...head, target: port }, set: i ? { ...base.set, [flags[i-1]]: true } : base.set }))
    return [{ ...base, cableHead: { ...head, target: head.target && dpAnchor(head.target) } }]
  })
  const slots = content.slots.flatMap((s): SlotDef[] => {
    if (s.id !== 'gpu.hdmi' && s.id !== 'mb.hdmi') return [s]
    return (s.host === 'gpu' ? ports : ['mb.dp']).map((id, i) => ({
      ...s, id, kind: 'dpOutput', matingFace: [.0155, .0047],
      ...(i ? { invariantWhen: 'always' as const, invariant: { any: [{ flag: flags[i-1], is: false }, { flag: 'display.gpu', is: true }] },
        invariantReason: '这个 DP 口属于显卡输出。' } : {}),
    }))
  })
  const power = content.power!
  const display = content.postDisplay!
  return { ...content, actions, slots, atMostOne: [...content.atMostOne ?? [], flags], initialFlags: { ...content.initialFlags, ...cleared },
    parts: content.parts.map(p => {
      if (p.id === 'monitor') return { ...p, model: 'monitor_dp' }
      if (p.id === 'hdmiPlug') return { ...p, kind: 'dp', grips: ['HANDLE_plug.body', 'HANDLE_plug.release'], model: 'dp_plug', name: 'DisplayPort 线', tether: { ...p.tether!, node: 'CABLE_monitor.dp' } }
      return p
    }),
    power: { ...power, allowedActions: [...power.allowedActions, ...ports.slice(1).map((_, i) => 'display.toGpu'+(i+2))],
      cableSlots: { ...power.cableSlots, hdmiPlug: [...flags.map((flag,i) => ({ flag, slot: ports[i+1] })),
        { flag: 'display.gpu', slot: ports[0] }, { flag: 'display.board', slot: 'mb.dp' }] } },
    steps: content.steps.map(s => ({ ...s, shot: adaptShot(s.shot), guidedSolution: s.guidedSolution?.map(adaptGuide),
      ...(s.id === 's.hdmi' ? { title: '把 DP 显示线接到显卡挡板', body: '显卡挡板有四个 DP 2.1b 输出。对齐单削角，把显示线插入任一口，显示器选 DP 输入。拔线时按住插头释放键，握壳拔出。' } : {}) })),
    postDisplay: { ...display, noSignalHint: display.noSignalHint && { ...display.noSignalHint, message: dpText(display.noSignalHint.message) } },
    postRules: content.postRules.map(r => ({ ...r, message: dpText(r.message), explanation: dpText(r.explanation),
      details: r.details?.map(d => ({ ...d, message: dpText(d.message) })),
      rework: r.rework && { ...r.rework, body: dpText(r.rework.body).replace('握住 DP 插头', '按住 DP 插头释放键，握住插壳'), actions: r.rework.actions.map(adaptGuide) } })),
  }
}
