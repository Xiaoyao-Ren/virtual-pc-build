import type {
  Action,
  ActionDef,
  Blocker,
  Cond,
  GestureStage,
  PartDef,
  PivotPoses,
  SlotDef,
  StepDef,
  Vec3,
} from '../../engine/types'
import { boardInCase, boardScrewsTight, caseModel } from '../am5/case'
import { boardGlassBlock, glassBlock } from '../am5/case-access'
import { all, any, doAction, hooksOff, lockedCpu, not, put, towerSeated, towerSlot } from '../am5/cooler'
import { coverStored, initialTurn, isSet } from '../am5/flags'
import { screwTurns } from '../am5/screws'

export const manual = [{ id: 'corsair.nautilus360' }]
export const inSlot = (part: string, slot: string): Cond => ({ placed: part, in: slot })

export type FanCount = 2 | 3
export function makeLiquidKit(intel: boolean, isXL: boolean, fanCount: FanCount) {
  const xl = [{ id: isXL ? 'fractal.northXL' : 'fractal.north' }, ...(!isXL ? [{ id: 'fractal.northRoof' }] : [])]
  const fanRefs = [
    ...manual,
    { id: 'corsair.rs120' },
    { id: isXL ? 'fractal.northXL.hub' : 'fractal.north' },
    { id: intel ? 'z790.fans' : 'asus.fanHeaders' },
  ]
  const kitName = fanCount === 3 ? 'NAUTILUS 360 RS' : 'NAUTILUS 240 RS'
  const always = all()
  const rad = inSlot('aioRadiator', 'case.radiator')
  const pumpDesk = inSlot('cooler', 'case.pumpDesk'),
    boardStand = inSlot('motherboard', 'case.aio.boardStand')
  const topOpen = inSlot('topPanel', 'case.topDesk')
  const plateOn = inSlot('aioBackplate', 'mb.aioBackplate'),
    studsOn = inSlot('aioStandoffs', 'mb.aioStandoffs')
  const showCap = isSet('aio.cap'),
    freshPaste = not(isSet('aio.usedPaste'))
  const capRemoved = not(showCap)
  const actions: ActionDef[] = [],
    poses: PivotPoses[] = [],
    gestures: GestureStage[] = []
  const flags: Record<string, boolean> = { 'aio.cap': true, 'aio.usedPaste': false }
  const groups: string[][] = []
  const parts: PartDef[] = [],
    slots: SlotDef[] = []
  const blocker = (when: Cond, reason: string): Blocker => ({ when, reason, sources: manual })
  const blockedByTop: Blocker = {
    ...blocker(not(topOpen), '先抓住拉片取下顶盖。'),
    guideSteps: [{ when: not(topOpen), step: 's.aioTop' }],
  }
  const blockedByPump = blocker(towerSeated, '先拧松四角螺母，将冷头移回桌面支位。')
  const fasteners = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1))
  const short = fasteners('rad.short', fanCount * 4),
    nuts = fasteners('pump.nut', 4),
    fanIds = Array.from({ length: fanCount }, (_, i) => i + 1)
  const screwsAt = (ids: string[], turn: number) => all(...ids.map((id) => isSet(id + '.turn' + turn)))
  const positions = (id: number) => fasteners('rs' + id + '.long', 4)
  const radTight = screwsAt(short, 1),
    pumpTight = screwsAt(nuts, 2)
  const fanOn = (n: number) => inSlot('aioFan' + n, 'rad.fan' + n)
  const lead = (id: string, name: string, host: string, node: string, slotKinds: string[], lengthMm: number): PartDef => ({
    id,
    name,
    kind: 'fanPlug',
    model: 'fan_plug_4pin',
    slotKinds,
    grips: ['HANDLE_plug.body'],
    autoAlign: true,
    tether: {
      host,
      node,
      lengthMm,
      diameterMm: 2,
      route: [{ part: host, node: host === 'cooler' ? 'ROUTE_pump.pwm' : 'ROUTE_rs120.pwm', when: all() }],
      routeRest: host === 'cooler' ? [-0.007, 0.005, 0] : [0.002, 0.004, -0.002],
    },
  })
  const fanLeads = fanIds.map((n) => 'aioFan' + n + 'Plug')
  const leadSlots = ['mb.fan.CPU_OPT', 'rs120.chain', 'mb.fan.CHA_FAN1'].slice(0, fanCount)
  const feeds = fanLeads.map((part, i) => inSlot(part, leadSlots[i]))
  const thirdInChain = inSlot('aioFan3Plug', 'rs120.chain2')
  const overload = (when: Cond): Blocker => ({
    when,
    reason: '三把 RS120 串接会达到 3 × 0.4 A = 1.2 A，超过单个风扇针座的 1 A 限值。将第三把排扇接到独立的 CHA_FAN1。',
    sources: fanRefs,
  })
  const pumpPowered = inSlot('coolerFanPlug', 'mb.fan.CPU_FAN')
  const pumpReady = all(towerSeated, pumpTight)
  const fansReady = all(...fanIds.flatMap((i) => [fanOn(i), screwsAt(positions(i), 1)]))
  const mountReady = all(rad, radTight, fansReady)
  const unplugged = (part: string) => blocker({ placed: part }, '先握住四针插头外壳，拔下引线。')
  const held = (ids: string[]) => blocker(not(screwsAt(ids, 0)), '先逐颗完全松开固定件。')
  const footprint = (size: [number, number]): SlotDef['marker'] => ({ center: [0, 0, 0], size })
  const offsetCorners = (mm: number): Vec3[] => [
    [-mm, 0, -mm],
    [mm, 0, mm],
    [mm, 0, -mm],
    [-mm, 0, mm],
  ]
  function body(id: string, name: string, model: string, kind: string, grip?: string, anchored?: true): PartDef {
    return { id, name, model, kind, slotKinds: [kind], autoAlign: true, ...(grip && { grips: [grip], bodyGrip: true }), anchored }
  }
  parts.push(
    {
      id: 'aioBench',
      kind: 'benchAccessory',
      name: '主板防滑板托',
      model: 'aio_bench_cradle',
      fixed: true,
      position: isXL ? caseModel.position : [caseModel.position[0] - 0.052, caseModel.position[1], caseModel.position[2] + 0.032],
      slotKinds: [],
    },
    {
      ...body(
        'topPanel',
        isXL ? 'North XL 可拆顶盖' : 'North 可拆顶盖',
        isXL ? 'case_north_xl_top' : 'case_north_top',
        'xlLid',
        'HANDLE_top.tab',
        true,
      ),
      bodyGrip: undefined,
    },
    {
      ...body(
        'aioRadiator',
        kitName + ' 冷排',
        fanCount === 3 ? 'nautilus_360_radiator' : 'nautilus_240_radiator',
        'radiator',
        'HANDLE_rad.tank',
        true,
      ),
      bodyGrip: undefined,
    },
    {
      ...body('cooler', kitName + ' 冷头', intel ? 'nautilus_360_pump' : 'nautilus_am5_pump', 'cooler', 'HANDLE_cooler.body', true),
      ...(!intel && { gripPoints: { 'HANDLE_aio.bracket': [-0.04, 0.009, 0] as Vec3 } }),
    },
    ...(intel
      ? [body('aioBackplate', 'LGA1700 水冷背板', 'nautilus_lga1700_backplate', 'aioBackplate', 'HANDLE_aio.backplate')]
      : [body('aioAmdBracket', 'AM5 冷头固定架', 'nautilus_am5_bracket', 'amdPumpFork')]),
    body(
      'aioStandoffs',
      intel ? 'LGA1700 双头立柱 ×4' : 'AM5 双头立柱 ×4',
      intel ? 'nautilus_lga1700_standoffs' : 'nautilus_am5_standoffs',
      'aioStandoffs',
    ),
    lead('coolerFanPlug', '泵 PWM 线', 'cooler', 'CABLE_pump.out', ['fanPlug'], 300),
  )
  slots.push(
    {
      id: 'case.top',
      host: 'case',
      kind: 'xlLid',
      dropZone: { parts: ['case'] },
      blockers: [blocker(all(towerSeated, not(rad)), '冷头已装入机箱，先将冷排从桌面移至机顶，避免顶盖压住软管。')],
      marker: footprint([0.42, 0.22]),
      sources: xl,
    },
    { id: 'case.topDesk', host: 'aioBench', kind: 'xlLid', dropZone: 'desk', marker: footprint([0.426, 0.225]), sources: xl },
    {
      id: 'case.radiatorDesk',
      host: 'aioBench',
      kind: 'radiator',
      dropZone: 'desk',
      marker: footprint([fanCount === 3 ? 0.398 : 0.278, 0.122]),
      sources: [...manual, { id: 'corsair.nautilus.dimensions' }],
    },
    { id: 'case.pumpDesk', host: 'aioBench', kind: 'cooler', dropZone: 'desk', marker: footprint([0.09, 0.09]), sources: manual },
    {
      id: 'case.aio.boardStand',
      host: 'aioBench',
      kind: 'motherboard',
      dropZone: 'desk',
      marker: footprint([0.244, 0.305]),
      sources: manual,
    },
    {
      id: 'mb.aioBackplate',
      host: 'motherboard',
      kind: 'aioBackplate',
      dropZone: { parts: ['motherboard'] },
      requires: boardStand,
      blockedReason: '将主板立起露出背面，对准四个 LGA1700 孔。',
      removeRequires: all(boardStand, not(studsOn)),
      removeBlockedReason: '将主板移回板托，先取下四根立柱。',
      snapOffsets: intel ? offsetCorners(0.039) : [-0.027, 0.027].flatMap((x) => [-0.045, 0.045].map((z) => [x, 0, z] as Vec3)),
      sources: manual,
    },
    {
      id: 'mb.aioStandoffs',
      host: 'motherboard',
      kind: 'aioStandoffs',
      requires: intel ? plateOn : hooksOff,
      blockedReason: intel ? '从主板背面托住配套背板。' : '先拧松螺丝并移开两条原装挂钩座，保留原背板。',
      removeBlockers: [blockedByPump, boardGlassBlock],
      blockers: [boardGlassBlock],
      snapOffsets: intel ? offsetCorners(0.039) : [-0.027, 0.027].flatMap((x) => [-0.045, 0.045].map((z) => [x, 0, z] as Vec3)),
      sources: manual,
    },
    {
      id: 'case.radiator',
      host: 'case',
      kind: 'radiator',
      dropZone: { parts: ['case'] },
      marker: { center: [fanCount === 3 ? 0 : 0.06, 0, 0], size: [fanCount === 3 ? 0.396 : 0.276, 0.12] },
      blockers: [glassBlock, blockedByTop],
      removeBlockers: [glassBlock, blockedByTop, held(short), ...fanLeads.map(unplugged)],
      sources: [...xl, ...manual],
    },
    {
      id: towerSlot,
      host: 'motherboard',
      kind: 'cooler',
      requires: all(
        intel ? always : inSlot('aioAmdBracket', 'pump.amdBracket'),
        lockedCpu,
        isSet(coverStored),
        boardInCase,
        studsOn,
        capRemoved,
        freshPaste,
        any(rad, topOpen),
      ),
      blockedReason:
        '先装入并锁好 CPU，安装水冷立柱，再让主板入箱。取下冷头运输盖。如冷排仍在桌面，先打开顶盖给软管留出通道。重新安装前清洁接触面并涂新膏。',
      blockers: [boardGlassBlock],
      removeBlockers: [boardGlassBlock, unplugged('coolerFanPlug'), held(nuts)],
      setOnVacate: { when: always, set: { 'aio.usedPaste': true } },
      snapOffsets: intel ? offsetCorners(0.039) : [-0.027, 0.027].flatMap((x) => [-0.045, 0.045].map((z) => [x, 0, z] as Vec3)),
      sources: manual,
    },
    {
      id: 'rs120.chain',
      host: 'aioFan1',
      kind: 'rsPWM',
      acceptsPart: 'aioFan2Plug',
      requires: all(fanOn(1), fanOn(2)),
      blockedReason: '先把第一、第二把排扇固定到冷排上。',
      blockers: [boardGlassBlock, ...(fanCount === 3 ? [overload(thirdInChain)] : [])],
      removeBlockers: [boardGlassBlock],
      cableApproach: [0, 0.016, 0],
      sources: fanRefs,
    },
  )
  if (fanCount === 3) {
    slots.push({
      id: 'rs120.chain2',
      host: 'aioFan2',
      kind: 'fanPlug',
      acceptsPart: 'aioFan3Plug',
      requires: all(fanOn(2), fanOn(3)),
      blockedReason: '先把第二、第三把排扇固定到冷排上。',
      blockers: [boardGlassBlock, overload(feeds[1])],
      removeBlockers: [boardGlassBlock],
      cableApproach: [0, 0.016, 0],
      sources: fanRefs,
    })
  }
  for (const n of fanIds) {
    parts.push(
      body('aioFan' + n, 'RS120 排扇 ' + n, 'fan_rs120', 'rs120', 'HANDLE_rs120.frame'),
      lead(fanLeads[n - 1], '排扇 ' + n + ' PWM 线', 'aioFan' + n, 'CABLE_rs120.out', n === 2 ? ['rsPWM'] : ['fanPlug'], 350),
    )
    slots.push({
      id: 'rad.fan' + n,
      host: 'aioRadiator',
      kind: 'rs120',
      dropZone: { parts: ['aioRadiator'] },
      snapOffsets: offsetCorners(0.0525),
      acceptsPart: 'aioFan' + n,
      marker: footprint([0.12, 0.12]),
      removeBlockers: [
        held(positions(n)),
        unplugged(fanLeads[n - 1]),
        ...(n === 1 ? [unplugged(fanLeads[1])] : []),
        ...(n === 2 && fanCount === 3 ? [blocker(thirdInChain, '先拔下接在该扇串接座上的第三把排扇引线。')] : []),
        blocker(all(rad, not(topOpen)), '先取下顶盖、松开冷排底座，检查操作空间。'),
      ],
      blockers: [blocker(all(rad, not(topOpen)), '先打开顶盖，再给冷排装风扇。')],
      sources: manual,
    })
  }
  function screws(ids: string[], pieces: string[], part: string, mounted: Cond, turns: number, blockers: Blocker[] = []) {
    ids.forEach((id, i) => {
      const screw = screwTurns({
        id,
        part,
        piece: pieces[i],
        mounted,
        turns,
        pitchMm: 0.794,
        parkedMm: 2.3,
        label: '交替转动固定件',
        reason: '将部件放到安装位，逐颗交替紧固。',
        sources: manual,
        blockers,
      })
      actions.push(...screw.actions)
      gestures.push(...screw.strokes.map(({ stage }) => ({ ...stage, turnRadiusPx: 34 })))
      poses.push({
        part,
        node: screw.node,
        rules: [
          ...(part === 'aioRadiator' ? [{ when: not(mounted), pose: { visible: false } }] : []),
          ...screw.flags.map((f, k) => ({ when: isSet(f), pose: screw.pose(k) })),
          { when: always, pose: screw.pose(0) },
        ],
      })
      groups.push(screw.flags)
      Object.assign(flags, initialTurn(id, turns, 0))
    })
  }
  screws(short, short, 'aioRadiator', rad, 1, [blockedByTop, glassBlock])
  screws(nuts, nuts, 'cooler', towerSeated, 2, [boardGlassBlock])
  fanIds.forEach((n) =>
    screws(positions(n), fasteners('fan.long', 4), 'aioFan' + n, fanOn(n), 1, [
      blocker(all(rad, { placed: 'glassPanel', in: 'case.side' }), '先拆下玻璃侧板。'),
    ]),
  )
  const capPose = { pos: [0, -0.023, 0] as Vec3, visible: false }
  poses.push({
    part: 'cooler',
    node: 'PIVOT_pump.cap',
    rules: [
      { when: capRemoved, pose: capPose },
      { when: always, pose: {} },
    ],
  })
  for (const [id, handle, when, axis, label, set] of [
    ['aio.uncap', 'HANDLE_pump.cap', all(showCap, pumpDesk), [0, -1, 0], '从底面取下运输盖', { 'aio.cap': false }],
    [
      'aio.repaste',
      'HANDLE_cooler.body',
      all(pumpDesk, not(freshPaste)),
      [1, 0, 0],
      '清洁旧膏并补涂新膏',
      { 'aio.usedPaste': false },
    ],
  ] as const) {
    actions.push({
      id,
      label,
      host: 'cooler',
      handle,
      requires: when,
      blockedReason: '先把冷头移回桌面，露出冷板。',
      set,
      sources: manual,
    })
    gestures.push({
      id,
      action: id,
      part: 'cooler',
      handle,
      when,
      axis: [...axis],
      distance: 0.045,
      label,
      wrongHint: label + '。',
      sources: manual,
      roundTrip: id === 'aio.repaste' || undefined,
      live: id === 'aio.uncap' ? [{ node: 'PIVOT_pump.cap', from: {}, to: capPose }] : [],
    })
  }
  function step(
    id: string,
    title: string,
    bodyText: string,
    after: string,
    done: Cond,
    solution: Action[],
    anchor: string,
    span = 0.24,
  ): StepDef {
    return {
      id: 's.aio' + id,
      title,
      body: bodyText,
      after: ['s.' + after],
      done,
      solution,
      sources: manual,
      framing: 'case',
      shot: { kind: 'case', anchor, offset: [0, 0.025, 0], lens: { span, polar: 0.82, azimuth: 0.56 } },
    }
  }
  const benchSteps = [
    step(
      'Stand',
      '扶住板边，立起主板',
      '先断电。抓住 PCB 边缘，将主板侧立在工作台的支位上，托稳主板，让插座背面朝外。',
      'm2Tighten',
      any(boardStand, plateOn),
      [put('motherboard', 'case.aio.boardStand')],
      'case.aio.boardStand',
      0.43,
    ),
    step(
      'Backplate',
      '从背面装 LGA1700 水冷背板',
      '保留插座原有的金属加固件。将水冷背板四个滑动螺座调至 LGA1700 孔距，从 PCB 背面穿过四孔。',
      'aioStand',
      plateOn,
      [put('aioBackplate', 'mb.aioBackplate')],
      'mb.aioBackplate',
      0.185,
    ),
    step(
      'Standoffs',
      '从正面旋入四根 Intel 立柱',
      '一手托稳背板，一手从正面用手拧入四根 Intel 立柱，直到都贴合。四根以一组落位。',
      'aioBackplate',
      studsOn,
      [put('aioStandoffs', 'mb.aioStandoffs')],
      'mb.aioStandoffs',
      0.185,
    ),
  ]
  benchSteps[0].shot = {
    kind: 'case', anchor: 'desk.board', secondAnchor: 'case.aio.boardStand',
    offset: [0, 0.025, 0], lens: { span: 0.56, polar: 0.82, azimuth: 0.56 },
  }
  benchSteps[1].shot!.lens!.azimuth = Math.PI / 2
  benchSteps[2].shot!.lens!.azimuth = -Math.PI / 2
  const pumpLead = parts.find((p) => p.id === 'coolerFanPlug')!.tether!
  pumpLead.route!.push({
    part: 'motherboard',
    node: 'ROUTE_mb.fan.PumpEdge',
    when: intel ? pumpPowered : towerSeated,
  })
  if (!intel) {
    pumpLead.route!.push({
      part: 'motherboard',
      node: 'ROUTE_mb.fan.CpuPark',
      when: all(towerSeated, not({ placed: 'coolerFanPlug' })),
    })
    pumpLead.routeRest = [0, 0.004, 0]
    for (const pose of poses.filter((p) => p.part === 'cooler' && p.node.startsWith('PIVOT_pump.nut'))) {
      pose.rules.unshift({ when: not(inSlot('aioAmdBracket', 'pump.amdBracket')), pose: { visible: false } })
    }
    const forkOut = isSet('aio.intelForkOut')
    flags['aio.intelForkOut'] = false
    const forkHandle = 'HANDLE_aio.bracket'
    const moved = { pos: [-0.105, 0, 0] as Vec3, visible: false }
    actions.push({
      id: 'aio.removeIntelFork',
      label: '沿导槽抽下 Intel 固定架',
      host: 'cooler',
      handle: forkHandle,
      requires: all(pumpDesk, not(forkOut)),
      blockedReason: '将冷头放回桌边，握住预装 Intel 固定架。',
      set: { 'aio.intelForkOut': true },
      sources: manual,
    })
    gestures.push({
      id: 'aio.removeIntelFork',
      action: 'aio.removeIntelFork',
      part: 'cooler',
      handle: forkHandle,
      when: all(pumpDesk, not(forkOut)),
      axis: [-1, 0, 0],
      distance: 0.075,
      label: '向侧面抽出固定架',
      wrongHint: '沿固定架开口方向直线抽出。',
      live: [{ node: 'PIVOT_pump.intelFork', from: {}, to: { pos: [-0.105, 0, 0] } }],
      sources: manual,
    })
    poses.push({
      part: 'cooler',
      node: 'PIVOT_pump.intelFork',
      rules: [
        { when: forkOut, pose: moved },
        { when: always, pose: {} },
      ],
    })
    slots.splice(
      slots.findIndex((slot) => slot.id === 'mb.aioBackplate'),
      1,
    )
    slots.push({
      id: 'pump.amdBracket',
      host: 'cooler',
      kind: 'amdPumpFork',
      requires: all(pumpDesk, forkOut),
      blockedReason: '先将冷头放回桌边，沿导槽移除原装 Intel 支架。',
      removeRequires: pumpDesk,
      removeBlockedReason: '请先断电并将冷头移回桌边。',
      dropZone: { parts: ['cooler'] },
      sources: manual,
    })
    const swap = step(
      'Fork',
      '将冷头换成 AMD 固定架',
      '从冷头侧面沿导槽抽出预装 Intel 固定架。取 AMD 固定架，将开口一侧沿同一槽推到底。',
      'coolerHooks',
      inSlot('aioAmdBracket', 'pump.amdBracket'),
      [doAction('aio.removeIntelFork'), put('aioAmdBracket', 'pump.amdBracket')],
      'case.pumpDesk',
      0.22,
    )
    swap.shot!.anchor = 'cooler:HANDLE_aio.bracket'
    swap.shot!.offset = [0, 0, 0]
    swap.shot!.lens = { span: 0.18, polar: 0.2, azimuth: Math.PI }
    benchSteps.splice(0, 2, swap)
    Object.assign(benchSteps[1], {
      title: '在 AM5 原装背板旋入四根立柱',
      body: '从主板正面把四根 AMD 立柱锁到原背板。背板和插座的固定螺钉保持原位。',
      after: ['s.aioFork'],
      shot: { kind: 'board', anchor: 'mb.aioStandoffs', offset: [0, 0.02, 0], lens: { span: 0.22, polar: 0.3, azimuth: 0.3 } },
      framing: 'board',
    })
  }
  function fastenStep(
    id: string,
    title: string,
    bodyText: string,
    after: string,
    part: string,
    slot: string,
    ids: string[],
    turns: number,
    fit: Action[],
    span: number,
  ): StepDef {
    const guide = Array.from({ length: turns }, (_, k) =>
      ids.map((screw) => ({ when: isSet(screw + '.turn' + k), action: doAction(screw + '.to' + (k + 1)) })),
    ).flat()
    const result = step(
      id,
      title,
      bodyText,
      after,
      all(inSlot(part, slot), screwsAt(ids, turns)),
      [...fit, ...guide.map((row) => row.action)],
      slot,
      span,
    )
    return { ...result, turn: 1, guidedSolution: [...fit.map((action) => ({ when: not(inSlot(part, slot)), action })), ...guide] }
  }
  const caseSteps: StepDef[] = [
    {
      ...step(
        'Top',
        '取下顶盖，露出顶架',
        '从机尾握住顶盖拉片，向后滑出再提起，放到桌面标记处。确认冷排使用的 ' + fanCount + ' 个 120 mm 扇位已经留空。',
        intel ? 'epsCpu2' : 'epsCpu',
        any(topOpen, rad),
        [put('topPanel', 'case.topDesk')],
        'case.top',
        0.55,
      ),
      sources: xl,
    },
    ...fanIds.map((n) =>
      fastenStep(
        'Fan' + n,
        '固定第 ' + n + ' 把冷排风扇',
        '把 RS120 支撑筋侧朝向冷排，让气流由机箱内部向顶架排出。用四颗长螺丝穿过扇框旋入冷排，每个角对齐再交叉紧固。',
        n === 1 ? 'aioTop' : 'aioFan' + (n - 1),
        'aioFan' + n,
        'rad.fan' + n,
        positions(n),
        1,
        [put('aioFan' + n, 'rad.fan' + n)],
        0.17,
      ),
    ),
    step(
      'Radiator',
      '托住冷排，对正顶架',
      '确认 CPU 供电已接好。握住冷排端箱，让管接头朝机头，从机箱内部将冷排贴在顶架下面，对正 ' + short.length + ' 个固定孔。',
      'aioFan' + fanCount,
      rad,
      [put('aioRadiator', 'case.radiator')],
      'case.radiator',
      0.52,
    ),
    fastenStep(
      'RadiatorScrews',
      '从机外固定冷排',
      '继续扶住排体，从顶部钢架外侧将 ' + short.length + ' 颗短螺丝连同垫片交叉拧紧。使用套件的机箱固定螺丝。',
      'aioRadiator',
      'aioRadiator',
      'case.radiator',
      short,
      1,
      [],
      0.49,
    ),
    step(
      'Cap',
      '取下冷板运输保护盖',
      '在桌边托稳冷头，从底面取下硬质运输盖。新品已有导热膏，避免触碰。若刚拆下冷头，先清洁冷板和 CPU 顶盖，待干燥后涂新膏。',
      'aioRadiatorScrews',
      all(capRemoved, freshPaste),
      [doAction('aio.uncap')],
      'case.pumpDesk',
      0.16,
    ),
    step(
      'Pump',
      '托住冷头，放平冷板',
      '确认冷头已装上 ' +
        (intel ? 'Intel' : 'AMD') +
        ' 固定架。抓住冷头侧面，将四角套入立柱，让冷板平稳落在 CPU 上。软管保持自然弯曲。',
      'aioCap',
      towerSeated,
      [put('cooler', towerSlot)],
      towerSlot,
      0.53,
    ),
    fastenStep(
      'Nuts',
      '交叉拧紧冷头的四角螺母',
      '先使四颗螺母全部咬合，再按相同的对角顺序均匀拧紧。',
      'aioPump',
      'cooler',
      towerSlot,
      nuts,
      2,
      [],
      0.18,
    ),
    step(
      'PumpLead',
      '将泵 PWM 线接到 CPU_FAN',
      '按这款无灯版的接线图，把冷头引出的四孔泵线接到 CPU_FAN，由泵回报转速。',
      'aioNuts',
      pumpPowered,
      [put('coolerFanPlug', 'mb.fan.CPU_FAN')],
      'mb.fan.CPU_FAN',
      0.17,
    ),
    step(
      'FanLeads',
      fanCount === 3 ? '给三把排扇分两路供电' : '串接两把排扇并接到 CPU_OPT',
      fanCount === 2
        ? '将第二扇接到第一扇的四针串接头，再将第一扇的总线接到 CPU_OPT。两把排扇合计 0.8 A。'
        : '将第二扇接到第一扇的串接头，第一扇接 CPU_OPT，第三扇单独接 CHA_FAN1。每把 0.4 A，两路分别为 0.8 A 和 0.4 A。三把合并会超过本板单口 1 A。',
      'aioPumpLead',
      all(...feeds),
      [1, 0, 2].slice(0, fanCount).map((i) => put(fanLeads[i], leadSlots[i])),
      'case.radiator',
      0.52,
    ),
    {
      ...step(
        'Lid',
        '推回机箱顶盖',
        '检查各排扇与软管、引线之间的空隙，对准顶盖卡舌，沿顶架滑回。',
        'aioFanLeads',
        all(rad, inSlot('topPanel', 'case.top')),
        [put('topPanel', 'case.top')],
        'case.top',
        0.53,
      ),
      sources: xl,
    },
  ]
  const fanStep = caseSteps.find((s) => s.id === 's.aioFanLeads')!
  fanStep.sources = fanRefs
  // Change the view when the receiving socket moves from a fan frame to the
  // motherboard. Both the parked connector and its keyed target stay in sight.
  const wireStages = [1, 0, 2].slice(0, fanCount).map(i => {
    const polar = !isXL && intel && i === 0 ? .43 : .12
    const azimuth = !isXL && intel && i === 0 ? -.26 : -1.56
    const nearCpuFan = !intel && isXL && i === 0 && fanCount === 3
    const shot = {
      kind: 'detail' as const, anchor: leadSlots[i],
      secondAnchor: nearCpuFan ? undefined : 'aioFan' + (i + 1) + ':ROUTE_rs120.pwm',
      offset: (nearCpuFan ? [0, .04, .024] : [0, 0, 0]) as Vec3,
      lens: { span: nearCpuFan ? .17 : i === 1 ? .15 : i === 2 ? .34 : .26, polar, azimuth, distance: .85 },
    }
    return { when: not(feeds[i]), action: put(fanLeads[i], leadSlots[i]), framing: 'detail' as const, shot }
  })
  fanStep.guidedSolution = fanCount === 3
    ? [{ ...wireStages[2], when: thirdInChain }, ...wireStages]
    : wireStages
  caseSteps.find((s) => s.id === 's.aioCap')!.guidedSolution = [
    { when: showCap, action: doAction('aio.uncap') },
    { when: not(freshPaste), action: doAction('aio.repaste') },
  ]
  const preventBoardLift = blocker(
    any(towerSeated, ...fanLeads.map((id) => ({ placed: id, in: ['mb.fan.CPU_OPT', 'mb.fan.CHA_FAN1'] }))),
    '先拔下连接主板的排扇线和水泵线，将冷头移回桌面。',
  )
  const plateSupported = blocker(all(plateOn, not(studsOn)), '先旋紧四根立柱，固定板背的水冷背板。')
  const boardMustBeFixed = blocker(not(boardScrewsTight), '先固定好主板，再放下冷头。')

  // Both ends of a large transfer stay in view. Switch to a closer inspection of
  // the fixing face as soon as the part is seated.
  for (const row of caseSteps) {
    const lens = row.shot!.lens!
    // Look across the fittings from the free side of the parked fan. Keep all four
    // screws clear of the sealed hoses, with enough room to turn on a short screen.
    if (row.id.startsWith('s.aioFan') && row.id !== 's.aioFanLeads') Object.assign(lens, { span: 0.205, polar: 0.07, azimuth: -0.5 })
    if (!intel && row.id === 's.aioPumpLead') {
      row.framing = 'detail'
      row.shot = {
        kind: 'detail',
        anchor: 'mb.fan.CPU_FAN',
        offset: [0.001, 0.004, 0],
        lens: { span: 0.083, polar: isXL ? 0.4 : 0.8, azimuth: 0, distance: .85 },
      }
    }
    if (row.id === 's.aioCap') {
      row.shot!.anchor = 'cooler:HANDLE_pump.cap'
      row.shot!.offset = [0, -0.006, 0]
      Object.assign(lens, { polar: 0.87, azimuth: Math.PI, span: 0.205 })
    }
    if (row.id === 's.aioRadiatorScrews')
      Object.assign(lens, fanCount === 2 || !intel ? { polar: 1.02, azimuth: -1.71 } : { polar: 1.14, azimuth: -1.77 })
    if (row.id === 's.aioNuts') Object.assign(lens, { polar: 0.21, azimuth: -1.5 })
    if (row.id === 's.aioRadiator' || row.id === 's.aioPump') {
      const isPump = row.id === 's.aioPump'
      row.shot!.secondAnchor = isPump ? 'case.pumpDesk' : 'case.radiatorDesk'
      row.shot!.offset = [0, 0, 0]
      Object.assign(lens, { polar: isPump ? 0.14 : 0.55, azimuth: isPump ? Math.PI : -Math.PI / 2 })
    }
    if (row.id === 's.aioLid' || row.id === 's.aioTop') {
      row.shot!.secondAnchor = 'case.topDesk'
      Object.assign(lens, { span: 0.64, polar: 0.72, azimuth: Math.PI })
    }
  }

  return {
    intel,
    isXL,
    fanCount,
    manual,
    xl,
    fanRefs,
    actions,
    poses,
    gestures,
    flags,
    groups,
    parts,
    slots,
    fanLeads,
    leadSlots,
    feeds,
    pumpPowered,
    pumpReady,
    mountReady,
    benchSteps,
    caseSteps,
    preventBoardLift,
    plateSupported,
    boardMustBeFixed,
  }
}

export type LiquidKit = ReturnType<typeof makeLiquidKit>
