import type { Blocker, PartDef, SlotDef, Vec3 } from '../../engine/types'
import { boardGlassBlock, boardInCase } from '../am5/case-access'
import { all, any, isTurn, not } from '../am5/cooler'
import {
  at,
  releaseData, releasePower, releaseModular, modularOrder,
  always,
  upright,
  flat,
  steelOn,
  trayDesk,
  disk,
  boardPorts,
  nums,
  allFixed,
  thumbsAt,
  tilt,
  writes,
  fixSlot,
} from './conditions'
import type { StorageSetup } from './setup'

export function storageHardware({ c, drive, large, xl, refs, bay, inBay, looseCarrier, connected, psuPorts }: StorageSetup) {
  const glassAccess = { ...boardGlassBlock, sources: refs }
  const rearAccess: Blocker[] = [
    {
      when: flat,
      reason: '先扶住机箱边框，把机箱立到脚垫上。',
      guideSteps: [{ when: flat, step: 's.sataStand' }],
      sources: refs,
    },
    {
      when: steelOn,
      reason: '松开钢板手拧头，扶板后移，上沿外倾，再提离下沿。',
      sources: refs,
      guideSteps: [
        { when: not(thumbsAt(0)), step: 's.sataSteelLoose' },
        { when: steelOn, step: 's.sataSteelOff' },
      ],
    },
  ]
  const casePart = (id: string, name: string, model: string, kind: string, grip: string): PartDef => ({
    id,
    name,
    kind,
    model,
    slotKinds: [kind],
    anchored: true,
    bodyGrip: true,
    autoAlign: true,
    grips: [grip],
  })
  const cable = (
    id: string,
    name: string,
    model: string,
    kind: string,
    route: string[],
    rest: Vec3,
    lengthMm: number,
    power = false,
  ): PartDef => ({
    id,
    name,
    model,
    kind,
    slotKinds: [kind],
    grips: ['HANDLE_sataPlug.body'],
    autoAlign: true,
    tether: {
      host: 'case',
      node: 'CABLE_case.sata' + (power ? 'Power' : 'Data') + (id.startsWith('sataDisk') ? 'Drive' : ''),
      departureMm: 10,
      lengthMm,
      diameterMm: power ? 4.7 : 3.5,
      route: route.map((point) => ({ part: 'case', node: 'ROUTE_case.' + point, when: always })),
      routeRest: rest,
    },
  })
  const size = large ? '35' : '25'
  const boardCable = cable(
    'sataBoard',
    '主板端 SATA 数据线',
    'sata_data',
    'sataBoard',
    ['grommetLower'],
    [0.007, 0.014, 0.043],
    290,
  )
  // The two upright Z790 ports are reached around the bottom edge of the PCB.
  // A side-facing plug instead exits directly toward the cable grommet.
  if (c.parts.some((p) => p.id === 'motherboard' && p.model === 'motherboard_z790_atx'))
    boardCable.tether!.route!.push({
      part: 'case',
      node: 'ROUTE_case.sataBoardEdge',
      when: at('sataBoard', ['mb.sata1', 'mb.sata2']),
    }, {
      part: 'case',
      node: 'ROUTE_case.sataDataBend',
      when: at('sataBoard', ['mb.sata3', 'mb.sata4']),
    })
  const parts: PartDef[] = [
    casePart(
      'sataSteel',
      '背线侧钢板',
      xl ? 'case_steel_north_xl' : 'case_steel_north',
      'sataSteel',
      'HANDLE_steel.body',
    ),
    {
      ...casePart(
        'sataCarrier',
        large ? '底仓 A 位防振托架' : '背板双 2.5 英寸托架',
        large ? 'sata_tray35' : 'sata_tray25',
        'sataCarrier',
        'HANDLE_carrier.pull',
      ),
      bodyGrip: undefined,
      gripPoints: { 'HANDLE_carrier.flip': [0.002, 0, 0] },
    },
    {
      id: 'sataDisk',
      kind: 'sataDrive',
      name: drive.name,
      model: drive.model,
      slotKinds: ['sataDrive'],
      autoAlign: true,
      bodyGrip: true,
      grips: ['HANDLE_drive.body'],
    },
    boardCable,
    cable(
      'sataDiskData',
      '硬盘端 SATA 数据线',
      'sata_data',
      'sataDiskData',
      large ? ['sataDrivePass', 'sataDiskData' + size] : ['sataDiskData' + size],
      large ? [-0.024, 0.002, -0.014] : [-0.009, 0.006, 0.036],
      large ? 405 : 270,
    ),
    cable(
      'sataModular',
      '电源端 SATA 模组线',
      'sata_psu6',
      'sataPsu',
      ['sataSupplyBend'],
      [0.001, -0.044, 0.033],
      250,
      true,
    ),
    cable(
      'sataDiskPower',
      '硬盘端 SATA 电源线',
      'sata_power15',
      'sataDiskPower',
      ['sataDiskPower' + size],
      large ? [0.022, 0.001, -0.012] : [-0.018, 0.001, 0.010],
      large ? 290 : 310,
      true,
    ),
  ]
  if (large)
    for (const n of nums)
      parts.push({
        id: 'sataPad' + n,
        kind: 'sataGrommet',
        name: '硬盘防振胶垫',
        model: 'sata_grommet',
        slotKinds: ['sataGrommet'],
        autoAlign: true,
      })
  const slots: SlotDef[] = [
    {
      ...fixSlot('case.steel', 'sataSteel', 'case', 'sataSteel'),
      dropZone: { parts: ['case'] },
      blockers: [looseCarrier],
      requires: upright,
      blockedReason: '先立稳机箱，再扣上钢侧板。',
      removeRequires: all(upright, thumbsAt(0)),
      removeBlockedReason: '把机箱立稳，完全松开钢板的两枚手拧螺丝。',
      setOnPlace: writes('reclosed'),
    },
    {
      ...fixSlot('bench.sataSteel', 'sataSteel', 'bench', 'sataSteel'),
      dropZone: 'desk',
      marker: { center: [0, 0, 0], size: [xl ? 0.49 : 0.433, xl ? 0.49 : 0.45] },
      setOnPlace: writes('opened'),
    },
    {
      ...fixSlot(bay, 'sataCarrier', 'case', 'sataCarrier'),
      dropZone: { parts: ['case'] },
      blockers: rearAccess,
      removeBlockers: rearAccess,
      requires: all(not(tilt), any(not(disk), allFixed)),
      blockedReason: '把盘的四颗螺丝拧紧，将托架翻回安装朝向。',
      removeRequires: all(isTurn('carrier.lock', 0), not(connected)),
      removeBlockedReason: '先松托架螺丝，拔下盘端两根线。' + releaseData + releasePower,
      setOnPlace: writes('returned'),
    },
    {
      ...fixSlot('bench.sataTray', 'sataCarrier', 'bench', 'sataCarrier'),
      dropZone: 'desk',
      marker: { center: [0, 0, 0], size: large ? [0.108, 0.151] : [0.149, 0.105] },
      setOnPlace: writes('extracted'),
    },
    {
      ...fixSlot('carrier.drive', 'sataDrive', 'sataCarrier', 'sataDisk'),
      dropZone: { parts: ['sataCarrier'] },
      requires: all(trayDesk, not(tilt), ...(large ? nums.map((i) => ({ occupied: 'carrier.pad' + i })) : [])),
      blockedReason: large ? '取出托架并装好四个防振胶垫。' : '取出托架，露出硬盘安装面。',
      removeRequires: all(trayDesk, not(tilt), ...nums.map((i) => isTurn('carrier.fix' + i, 0)), not(connected)),
      removeBlockedReason: '先拔线、取出托架，松开四颗螺丝并露出安装面。',
      marker: { center: [0, 0, 0], size: large ? [0.1016, 0.147] : [0.06985, 0.1] },
    },
    ...boardPorts.map(
      (id): SlotDef => ({
        ...fixSlot(id, 'sataBoard', 'motherboard', 'sataBoard'),
        requires: boardInCase,
        blockedReason: '先将主板装入机箱，再接入已从走线孔引出的数据线。',
        invariant: boardInCase,
        invariantReason: '先拔下主板端的 SATA 数据线。' + releaseData,
        blockers: [glassAccess],
        removeBlockers: [glassAccess],
        marker: { center: [0, 0, 0], size: [0.015, 0.006] },
        matingFace: [0.016, 0.007],
        cableApproach: [0, 0.018, 0],
      }),
    ),
    ...psuPorts.map(
      (id): SlotDef => ({
        ...fixSlot(id, 'sataPsu', 'psu', 'sataModular'),
        requires: at('psu', 'case.psu'),
        blockedReason: modularOrder,
        blockers: rearAccess,
        removeBlockers: rearAccess,
        invariant: at('psu', 'case.psu'),
        invariantReason: releaseModular,
        marker: { center: [0, 0, 0], size: [0.014, 0.01] },
        matingFace: [0.014, 0.01],
        cableApproach: [0, 0.021, 0],
      }),
    ),
    ...(
      [
        ['drive.data7', 'sataDiskData', 0.013],
        ['drive.power15', 'sataDiskPower', 0.024],
      ] as const
    ).map(
      ([id, part, width]): SlotDef => ({
        ...fixSlot(id, part, 'sataDisk', part),
        blockers: rearAccess,
        removeBlockers: rearAccess,
        requires: all(disk, inBay),
        blockedReason: '先把装有硬盘的托架推回机箱。',
        invariant: all(disk, inBay),
        invariantReason: part === 'sataDiskData' ? releaseData : releasePower,
        marker: { center: [0, 0, 0], size: [width, 0.006] },
        matingFace: [width, 0.006],
        cableApproach: [0, 0.012, 0],
      }),
    ),
  ]
  if (large)
    for (const n of nums)
      slots.push({
        id: 'carrier.pad' + n,
        kind: 'sataGrommet',
        host: 'sataCarrier',
        requires: all(trayDesk, not(disk)),
        blockedReason: '在工作台上取出硬盘后，装入减震胶垫。',
        removeRequires: not(disk),
        removeBlockedReason: '先卸下硬盘。',
        marker: { center: [0, 0, 0], size: [0.012, 0.012] },
      })
  return { parts, slots }
}
