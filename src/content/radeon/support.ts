import type { Action, Cond, Content, Demo, StepDef, Transform } from '../../engine/types'
import { all, any, doAction, isTurn, not, put, turns } from '../am5/cooler'
import { initialTurn, isSet } from '../am5/flags'
import { cardSeated, coversHeld, screwsHeld } from '../am5/gpu'
import { screwTurns } from '../am5/screws'
import { caseModel } from '../am5/case'

const refs = [{ id: 'sapphire.lBracket' }, { id: 'gpu.spec' }]
const fourth = 'case.pciScrew4'
const nut = 'support.screw'
const mount = 'gpu.support'
const mounted: Cond = { placed: 'gpuSupport', in: mount }
const adjusted = isSet('support.adjusted')
const loose = all(...[2, 3, 4].map((n) => isTurn('case.pciScrew' + n, 0)))
const clearToLift = not(mounted)
const railShot: StepDef['shot'] = {
  kind: 'board',
  anchor: mount,
  offset: [0.14, 0.11, 0.05],
  lens: { span: 0.35, polar: 0.47, azimuth: Math.PI },
}
const screwsShot: StepDef['shot'] = {
  kind: 'case',
  anchor: 'case.pci3',
  offset: [0, 0.008, -0.065],
  lens: { span: 0.16, polar: 0.18, azimuth: Math.PI },
}
const adjustShot: StepDef['shot'] = {
  kind: 'board',
  anchor: 'gpuSupport:HANDLE_support.screw',
  offset: [0, 0, 0],
  lens: { span: 0.085, polar: 0.65, azimuth: 0 },
}
const release = { type: 'remove' as const, part: 'gpuSupport' }
const rearTight = all(...[2, 3, 4].map((n) => isTurn('case.pciScrew' + n, 2)))
const frame = { when: all(), pose: { pos: [0, 0, 0] as [number, number, number] } }

function includeFourth(rows: Action[]): Action[] {
  return rows.flatMap((a) => {
    if (a.type !== 'do') return [a]
    return a.action.startsWith('case.pciScrew3.') ? [a, doAction(a.action.replace('Screw3', 'Screw4'))] : [a]
  })
}

export function installSupport(c: Content) {
  const slotName = c.parts.some(p => p.model === 'motherboard_z790_atx') ? 'PCIEX16(G5)' : 'PCIEX16_1'
  const boardGlassBlock = c.slots.find((slot) => slot.id === 'gpu.pcie8')!.blockers![0]
  const cover = c.parts.find((p) => p.id === 'pciCover3')!
  c.parts.push(
    { ...cover, id: 'pciCover4' },
    {
      id: 'gpuSupport',
      kind: 'gpuSupport',
      model: 'gpu_support_pulse',
      name: 'PULSE L 形显卡托架',
      bodyGrip: true,
      autoAlign: true,
      rotations: [0],
      slotKinds: ['gpuSupport'],
      grips: ['HANDLE_support.rail'],
    },
  )
  const back = c.slots.find((s) => s.id === 'case.pci3')!
  const desk = c.slots.find((s) => s.id === 'bench.pciCoverDesk3')!
  c.slots.push(
    { ...back, id: 'case.pci4', removeRequires: isTurn(fourth, 0) },
    { ...desk, id: 'bench.pciCoverDesk4' },
    {
      id: mount,
      host: 'gpu',
      kind: 'gpuSupport',
      acceptsPart: 'gpuSupport',
      requires: all(cardSeated, loose),
      blockedReason: '先让显卡就位，拧松占用的三枚机尾螺丝。',
      blockers: [boardGlassBlock],
      removeBlockers: [boardGlassBlock],
      removeRequires: all(loose, isTurn(nut, 0)),
      removeBlockedReason: '先松开托点旋钮，卸下三枚机尾螺丝，再拿走托架。',
      resetOnVacate: ['support.adjusted'],
      dropZone: { parts: ['gpu', 'case'] },
      snapOffsets: [[0.14, 0.118, 0.066]],
      sources: refs,
    },
  )
  c.initialPlacements = { ...c.initialPlacements, pciCover4: { slot: 'case.pci4', rotation: 0 } }
  const addScrew = (screw: ReturnType<typeof screwTurns>, part: string, start: number) => {
    c.actions.push(...screw.actions)
    c.gestures.push(...screw.strokes.map(({ stage }) => ({ ...stage, turnRadiusPx: 50 })))
    c.oneHot.push(screw.flags)
    Object.assign(c.initialFlags, initialTurn(screw.flags[0].split('.turn')[0], 2, start))
    c.poses.push({
      part,
      node: screw.node,
      rules: screw.flags.map((flag, k) => ({
        when: k === screw.flags.length - 1 ? all() : isSet(flag),
        pose: screw.pose(k),
      })),
    })
  }
  addScrew(
    screwTurns({
      id: fourth,
      piece: fourth,
      part: 'case',
      ...caseModel.pciScrew,
      mounted: any({ occupied: 'case.pci4' }, cardSeated),
      blockers: [boardGlassBlock],
      label: '用 PH2 转动第三枚挡板螺丝',
      reason: '先放回挡片或让三槽显卡就位。',
      sources: refs,
    }),
    'case',
    2,
  )
  addScrew(
    screwTurns({
      id: nut,
      piece: nut,
      part: 'gpuSupport',
      turns: 2,
      pitchMm: 0.5,
      mounted: all(mounted, adjusted),
      blockers: [boardGlassBlock],
      label: '拧紧支架托点旋钮',
      reason: '先将橡胶托点移到显卡外框下方。',
      sources: refs,
    }),
    'gpuSupport',
    0,
  )
  // The additional 1.25 mm steel lip is clamped between the screw head and
  // the case ear. Keep the loose and tightening animations on the same plane.
  const rearScrew = (name: string) => /^PIVOT_case\.pciScrew[234]$/.test(name)
  const onLip = (pose: Transform): Transform => {
    const [x, y, z] = pose.pos ?? [0, 0, 0]
    return { ...pose, pos: [x, y + 0.00125, z] }
  }
  for (const pose of c.poses.filter((p) => p.part === 'case' && rearScrew(p.node)))
    pose.rules = [...pose.rules.map((r) => ({ ...r, when: all(mounted, r.when), pose: onLip(r.pose) })), ...pose.rules]
  c.gestures = c.gestures.flatMap((g) => {
    if (g.part !== 'case' || !g.live?.some((t) => rearScrew(t.node))) return [g]
    return [
      {
        ...g,
        id: g.id + '.withSupport',
        when: all(mounted, g.when),
        live: g.live.map((t) => ({ ...t, from: onLip(t.from), to: onLip(t.to) })),
      },
      { ...g, when: all(not(mounted), g.when) },
    ]
  })
  c.initialFlags['support.adjusted'] = false
  c.poses.push(
    { part: 'case', node: 'PIVOT_case.cover4', rules: [{ when: all(), pose: { visible: false } }] },
    {
      part: 'gpuSupport',
      node: 'PIVOT_support.pad',
      rules: [{ when: not(adjusted), pose: { pos: [-0.017, 0, 0.004] } }, frame],
    },
  )
  c.actions.push({
    id: 'support.adjust',
    host: 'gpuSupport',
    handle: 'HANDLE_support.screw',
    label: '移动托点至卡框下沿',
    requires: all(mounted, rearTight, not(adjusted)),
    blockedReason: '先锁紧三枚机尾固定螺丝。',
    blockers: [boardGlassBlock],
    set: { 'support.adjusted': true },
    sources: refs,
  })
  c.gestures.push({
    id: 'support.adjust',
    action: 'support.adjust',
    part: 'gpuSupport',
    handle: 'HANDLE_support.screw',
    when: all(mounted, rearTight, not(adjusted)),
    axis: [1, 0, -0.23],
    distance: 0.05,
    dragOff: true,
    wrongHint: '沿长槽向卡尾移动托点，让橡胶轻触外框。',
    live: [{ node: 'PIVOT_support.pad', from: { pos: [-0.017, 0, 0.004] }, to: { pos: [0, 0, 0] } }],
  })
  const blocked = { when: mounted, reason: '先托稳显卡，卸下支撑架。', sources: refs }
  const cardSlot = c.slots.find((s) => s.id === 'mb.pcie16_1')!
  const lift = c.actions.find(a => a.id === 'gpu.lift')!
  const releaseScrews = '托住显卡，卸下全部三枚机尾挡板螺丝。'
  for (const blocker of [...cardSlot.removeBlockers!, ...lift.blockers!]) {
    if (blocker.reason === screwsHeld.reason) blocker.reason = releaseScrews
  }
  for (const gesture of c.gestures.filter(g => g.id.startsWith('gpu.lift.blocked'))) {
    if (gesture.wrongHint === screwsHeld.reason) gesture.wrongHint = releaseScrews
  }
  const coversBlock = cardSlot.blockers!.find(b => b.reason === coversHeld.reason)!
  coversBlock.reason = '先取出机尾第 2、3、4 位的全部挡片。'
  cardSlot.blockers!.unshift({
    when: { occupied: 'case.pci4' },
    reason: '卸下第三片挡板，为三槽显卡让出机尾位置。',
    sources: refs,
  })
  cardSlot.removeBlockers!.unshift(blocked)
  lift.blockers!.unshift(blocked, { when: not(isTurn(fourth, 0)), reason: '先卸下第三枚挡板螺丝。', sources: refs })
  const supportPart = put('gpuSupport', mount)
  const adjust = [doAction('support.adjust'), ...turns(nut, 1, 2)]
  const addRework = (rows: NonNullable<StepDef['guidedSolution']>) =>
    rows.flatMap((row) => {
      if (row.action.type === 'do' && row.action.action.startsWith('case.pciScrew3.')) {
        const level = Number(row.action.action.at(-1))
        const before: Cond = isTurn(fourth, level === 0 ? 1 : 2)
        // Row prerequisites may include the fault being repaired. Preserve them, replacing only the screw.
        const replace = (condition: Cond): Cond =>
          'flag' in condition && condition.flag.startsWith('case.pciScrew3.')
            ? before
            : 'all' in condition
              ? all(...condition.all.map(replace))
              : 'any' in condition
                ? any(...condition.any.map(replace))
                : 'not' in condition
                  ? not(replace(condition.not))
                  : condition
        return [row, { ...row, when: replace(row.when), action: doAction(fourth + '.to' + level), shot: screwsShot }]
      }
      if (row.action.type === 'do' && row.action.action === 'gpu.lift')
        return [
          ...[2, 1].map((k) => ({
            ...row,
            when: all(row.when, mounted, isTurn(nut, k)),
            action: doAction(nut + '.to' + (k - 1)),
            turn: -1 as const,
            shot: adjustShot,
          })),
          { ...row, when: all(row.when, mounted), action: release },
          row,
        ]
      return [row]
    })
  c.steps = c.steps.flatMap((step): StepDef[] => {
    if (step.guidedSolution) step.guidedSolution = addRework(step.guidedSolution)
    if (step.id === 's.pciScrews')
      return [
        {
          ...step,
          title: '卸下三个相邻扩展槽的挡片螺丝',
          shot: screwsShot,
          body: 'PULSE RX 9070 XT 的整块金属挡板占三个槽。将顶部加固长槽 ' + slotName + ' 对准第 2、3、4 行，逐颗松开螺丝，留作同时固定显卡和托架。',
          variantNote: undefined,
          done: all(step.done, any(isTurn(fourth, 0), not({ occupied: 'case.pci4' }))),
          solution: includeFourth(step.solution),
          sources: refs,
        },
      ]
    if (step.id === 's.pciCovers')
      return [
        {
          ...step,
          title: '取下三片相邻的 PCI 挡片',
          body: '先让下舌退出机尾定位缝，再逐片提到桌面。',
          sources: [{ id: 'gpu.dimensions9070', note: '挡板占三个槽位' },
            ...step.sources.filter(ref => ref.id.includes('north')).map(ref => ({ id: ref.id, note: '挡片下舌和固定螺丝' }))],
          done: all(step.done, { placed: 'pciCover4', in: 'bench.pciCoverDesk4' }),
          solution: [...step.solution, put('pciCover4', 'bench.pciCoverDesk4')],
        },
      ]
    if (step.id === 's.gpuSeat' && step.shot?.lens)
      return [
        { ...step, shot: { ...step.shot, offset: [0.065, 0.043, -0.025], lens: { ...step.shot.lens, span: 0.42 } } },
      ]
    if (step.id !== 's.gpuScrews') return [step]
    return [
      {
        id: 's.gpuSupport',
        title: '把随卡 L 形托架定位到机尾',
        framing: 'board',
        access: boardGlassBlock,
        shot: railShot,
        after: ['s.gpuSeat'],
        body: '一手托住显卡。将支架的三条固定孔与显卡挡板的孔位重合，长臂沿显卡的风扇面延伸到卡尾下方。',
        done: mounted,
        solution: [supportPart],
        guidedSolution: [2, 3, 4].flatMap((row) =>
          [2, 1].map((k) => ({
            when: all(not(mounted), isTurn('case.pciScrew' + row, k)),
            action: doAction('case.pciScrew' + row + '.to' + (k - 1)),
            shot: screwsShot,
            framing: 'case' as const,
            turn: -1 as const,
            body: '托住显卡，先松开机尾螺丝，以便支架与挡板共用固定孔。',
          })),
        ),
        sources: refs,
      },
      {
        ...step,
        title: '用三枚机尾螺丝固定显卡和托架',
        shot: screwsShot,
        after: ['s.gpuSupport'],
        body: '托住卡身与支架，依次将三枚原螺丝穿过支架和挡板折耳，拧入机尾。',
        variantNote: '拆卡前断电，拔下显示线和两根供电线。托稳显卡，松开旋钮、卸下三枚螺丝和支架。' +
          (slotName === 'PCIEX16(G5)' ? '按下主板 Q-Release 按钮，确认解锁后垂直取卡。' : '压开槽尾卡扣，垂直取卡。'),
        done: all(cardSeated, rearTight),
        solution: includeFourth(step.solution),
        sources: refs,
      },
      {
        id: 's.gpuSupportPad',
        title: '调好托点，拧紧旋钮',
        framing: 'board',
        access: boardGlassBlock,
        shot: adjustShot,
        after: ['s.gpuScrews'],
        body: '移动长孔中的托点，让橡胶轻触显卡下缘的固定外框，再旋紧定位旋钮。检查三只风扇的叶片均可自由转动。',
        turn: 1,
        done: all(mounted, adjusted, isTurn(nut, 2)),
        solution: adjust,
        sources: refs,
      },
    ]
  })
  function expand(demo: Demo) {
    demo.actions = includeFourth(demo.actions).flatMap((a): Action[] => {
      if (a.type === 'place' && a.part === 'pciCover3') return [a, put('pciCover4', a.slot.replace('3', '4'))]
      if (a.type === 'do' && a.action === 'gpu.push') return [a, supportPart]
      if (a.type === 'do' && a.action === fourth + '.to2') return [a, ...adjust]
      if (a.type === 'do' && a.action === 'gpu.lift') return [...turns(nut, 1, 0), release, a]
      return [a]
    })
  }
  for (const d of new Set([...c.postRules, ...c.mistakes].map((r) => r.demo))) expand(d)
  for (const r of c.postRules) if (r.rework) r.rework.actions = addRework(r.rework.actions)
  const rearRule = c.postRules.find((r) => r.id === 'post.gpuScrews')!
  rearRule.when = all(cardSeated, not(rearTight))
  rearRule.explanation = '关机断电后托住显卡和支架，拧紧三枚机尾螺丝再搬动机箱。'
  // A missing support does not prevent POST. Its absence matters when the case is upright.
  const gpuFault = c.postRules.find((r) => r.id === 'post.gpuNoPower')!
  const bootDemo = structuredClone(gpuFault.demo)
  bootDemo.actions = bootDemo.actions.flatMap((a) =>
    a.type === 'remove' && a.part === 'pcieGpu'
      ? [
          ...turns(nut, 1, 0),
          ...[2, 3, 4].flatMap((n) => turns('case.pciScrew' + n, 1, 0)),
          release,
          ...[2, 3, 4].flatMap((n) => turns('case.pciScrew' + n, 1, 2)),
        ]
      : [a],
  )
  const padDemo = structuredClone(gpuFault.demo)
  padDemo.actions = padDemo.actions.map((a) =>
    a.type === 'remove' && a.part === 'pcieGpu' ? doAction(nut + '.to1') : a,
  )
  c.postRules.push({
    id: 'post.supportPadLoose',
    when: all(mounted, not(isTurn(nut, 2))),
    severity: 'warning',
    outcome: 'ok',
    certainty: 'hint',
    message: '支架托点尚未锁定。',
    explanation: '断电，调整橡胶托点使其轻触显卡外框，再拧紧滑槽旋钮。',
    repairStep: 's.gpuSupportPad',
    sources: refs,
    demo: padDemo,
  })
  c.postRules.push({
    id: 'post.unsupportedGpu',
    when: all(cardSeated, clearToLift),
    severity: 'warning',
    outcome: 'ok',
    certainty: 'hint',
    message: '这张三槽显卡没有安装随卡支架。',
    explanation: '关机断电，托住显卡，装上随卡 L 形支架并锁紧托点，再把机箱立起。',
    repairStep: 's.gpuSupport',
    sources: refs,
    demo: bootDemo,
  })
}
