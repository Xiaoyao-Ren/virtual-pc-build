import type { Action, Cond, StepDef, StepShot } from '../../engine/types'
import { all, any, doAction, isTurn, not, put } from '../am5/cooler'
import { isSet } from '../am5/flags'
import {
  at,
  flat,
  steelOn,
  disk,
  boardPorts,
  fixed,
  nums,
  thumbs,
  thumbsAt,
  dataBoard,
  dataDrive,
  drivePower,
  turn,
  seen,
  shot,
} from './conditions'
import type { StorageSetup } from './setup'

export function storageSteps({ drive, large, refs, electrical, bay, inBay, psuPorts, psuPower }: StorageSetup) {
  const steps: StepDef[] = []
  const frontShot: StepShot = {
    kind: 'detail', offset: [0, 0, 0], anchor: 'sataBoard:HANDLE_sataPlug.body', secondAnchor: 'mb.sata1',
    // Place the eye inside the front rail. Widen the phone lens without backing into the fascia.
    lens: { span: .12, distance: .11, polar: 1.04, azimuth: Math.PI / 2 },
  }
  const standShot = shot('case:HANDLE_case.stand', 0.39, 0.74, 1.15)
  const lowerShot = shot('case:HANDLE_case.stand', 0.4, 1.17, 0.48)
  const thumbShot = shot('sataSteel:HANDLE_steel.thumb1', 0.64, 1.42, -1.92, 'sataSteel:HANDLE_steel.thumb2')
  const panelShot = shot('case.steel', 0.96, 0.86, Math.PI, 'bench.sataSteel')
  const trayShot = shot(bay, 1.04, 0.85, Math.PI, 'bench.sataTray')
  const lockShot = shot('sataCarrier:HANDLE_carrier.lock', 0.12, 1.13, Math.PI)
  const deskShot = shot('bench.sataTray', 0.24, 0.44, 0.45)
  const diskShot = (part: string, slot: string): StepShot => {
    const anchor = part + ':HANDLE_sataPlug.body'
    if (part === 'sataModular') return shot(anchor, .16, 1.46, large ? 3.36 : 3.02, slot)
    // The SSD plate points both sockets toward the bottom of the upright case.
    // Keep the eye above the desk and below the connector. The 3.5-inch bay faces the open side.
    return { kind: 'detail', anchor, secondAnchor: slot, offset: [0, 0, 0],
      lens: { span: large ? .14 : .105, distance: large ? .145 : .095,
        polar: large ? 1.40 : 2.52, azimuth: large ? Math.PI : part === 'sataDiskPower' ? -2.36 : 2.75 } }
  }
  function next(
    id: string,
    title: string,
    body: string,
    done: Cond,
    solution: Action[],
    view: StepShot,
    extra: Partial<StepDef> = {},
  ) {
    steps.push({
      id: 's.' + id,
      title,
      body,
      after: [steps.at(-1)?.id ?? 's.atx24Mb'],
      done,
      solution,
      shot: view,
      framing: view.kind,
      sources: refs,
      ...extra,
    })
  }
  next(
    'sataBoard',
    '将 SATA 数据线接入主板',
    '窄的 7 针插头按 L 形键位插入 SATA6G 接口。本例在装独显之前走线。',
    dataBoard,
    [put('sataBoard', boardPorts[0])],
    frontShot,
    { sources: electrical },
  )
  next(
    'sataStand',
    '扶稳机箱，立到脚垫上',
    '握住高亮的机箱边框，托住箱体立起，使背线侧朝向自己。',
    seen('stood'),
    [doAction('storage.stand')],
    standShot,
    {
      guidedSolution: [
        {
          when: any(isSet('display.gpu'), isSet('display.board')),
          action: doAction('display.off'),
          framing: 'powerRear',
          body: '先拔下已连接的显示线，避免扶起时牵拉外接设备。',
        },
        { when: flat, action: doAction('storage.stand'), shot: standShot },
      ],
    },
  )
  next(
    'sataSteelLoose',
    '拧松背线钢侧板的两颗螺丝',
    '在机尾逆时针拧松上下两个防脱手拧头。',
    any(seen('opened'), thumbsAt(0)),
    thumbs.map((i) => turn('steel.thumb' + i, 0)),
    thumbShot,
    { turn: -1 },
  )
  next(
    'sataSteelOff',
    '取下背线侧钢板',
    '托住钢板，先向机尾退出卡舌，再将整片平放到工作台。',
    seen('opened'),
    [put('sataSteel', 'bench.sataSteel')],
    panelShot,
  )
  next(
    'sataLockOff',
    '松开硬盘托架锁紧螺丝',
    large ? '从钢侧找到前端底仓 A 位，松开近侧的锁紧螺丝。' : '找到主板托盘背面的双 2.5 英寸钢架，松开锁紧螺丝。',
    any(seen('extracted'), isTurn('carrier.lock', 0)),
    [turn('carrier.lock', 0)],
    lockShot,
    { turn: -1 },
  )
  next(
    'sataTrayOff',
    '把硬盘托架移到工作台',
    '托住支架，退出定位钩，将它放到工作面。',
    seen('extracted'),
    [put('sataCarrier', 'bench.sataTray')],
    trayShot,
  )
  if (large)
    for (const [index, pair] of [
      [1, 2],
      [3, 4],
    ].entries())
      next(
        'sataPads' + index,
        '装入' + (index ? '右' : '左') + '侧的两颗减震胶垫',
        '让钢板边缘嵌入每个胶垫的中槽，中央留出螺钉孔。',
        all(...pair.map((i) => ({ occupied: 'carrier.pad' + i }))),
        pair.map((i) => put('sataPad' + i, 'carrier.pad' + i)),
        shot('bench.sataTray', 0.2, 1.15, index ? 1.55 : -1.55),
        {
          orderedGuidance: true,
          guidedSolution: pair.flatMap((hole) =>
            nums.map((pad) => ({
              when: all(not({ occupied: 'carrier.pad' + hole }), not(at('sataPad' + pad))),
              action: put('sataPad' + pad, 'carrier.pad' + hole),
            })),
          ),
        },
      )
  next(
    'sataDisk',
    '把' + drive.label + '放入托架',
    large
      ? '标签朝上，将盘放在托架中间，使四个侧螺纹孔对齐胶垫。'
      : '对齐托架第一组 2.5 英寸底孔和硬盘四个 M3 孔。将接口端朝向线束出口。',
    disk,
    [put('sataDisk', 'carrier.drive')],
    deskShot,
  )
  if (!large)
    next(
      'sataFlip',
      '扶住硬盘，将托架翻面',
      '托住硬盘和钢架一起翻转，露出支架外侧的四个沉孔。',
      seen('flipped'),
      [doAction('storage.flip')],
      deskShot,
    )
  for (const [i, ns] of (large
    ? [
        [1, 2],
        [3, 4],
      ]
    : [nums]
  ).entries())
    next(
      'sataDriveScrews' + i,
      large ? '固定硬盘' + (i ? '右' : '左') + '侧' : '拧紧四颗 M3 固定螺丝',
      large
        ? '用随箱的带肩螺钉穿过减震胶垫，拧入侧孔，保留胶垫弹性。'
        : '使用随箱短 M3 螺丝，经托架拧入盘底的四个螺纹孔。',
      all(...ns.map(fixed)),
      ns.map((n) => turn('carrier.fix' + n, 1)),
      large ? shot('bench.sataTray', 0.2, 1.15, i ? 1.55 : -1.55) : deskShot,
      { turn: 1 },
    )
  if (!large)
    next(
      'sataUnflip',
      '把固定好的托架翻回安装朝向',
      '扶住托架边缘，翻回刚才的安装朝向。',
      seen('unflipped'),
      [doAction('storage.unflip')],
      deskShot,
    )
  next(
    'sataTrayIn',
    '把装好硬盘的托架放回原位',
    '让定位舌对准机箱槽口，将组件推回。',
    seen('returned'),
    [put('sataCarrier', bay)],
    trayShot,
  )
  next(
    'sataLockOn',
    '锁紧托架',
    '扶稳托架，顺时针拧紧锁紧螺丝。',
    all(inBay, isTurn('carrier.lock', 1)),
    [turn('carrier.lock', 1)],
    lockShot,
    { turn: 1 },
  )
  next(
    'sataModular',
    '把 SATA 电源线接进电源模组口',
    '从背线侧拿起电源线束的 6 针端，将卡扣对准本机 RMx 的 SATA / PATA 区。',
    psuPower,
    [put('sataModular', psuPorts[0])],
    diskShot('sataModular', psuPorts[0]),
    { sources: electrical },
  )
  next(
    'sataData',
    '把 7 针数据线接到硬盘',
    '握住窄头，把 L 形键对准盘端较窄的接口后推入。',
    dataDrive,
    [put('sataDiskData', 'drive.data7')],
    diskShot('sataDiskData', 'drive.data7'),
    { sources: electrical },
  )
  next(
    'sataPower',
    '把 15 针电源线接到硬盘',
    '从同一背线侧拿起扁宽的供电头，按 L 形键插到硬盘电源座。',
    drivePower,
    [put('sataDiskPower', 'drive.power15')],
    diskShot('sataDiskPower', 'drive.power15'),
    { sources: electrical },
  )
  next(
    'sataSteelOn',
    '装回背线侧钢板',
    '将钢板边缘挂回导轨，沿导轨推向机头。',
    all(seen('reclosed'), steelOn),
    [put('sataSteel', 'case.steel')],
    panelShot,
  )
  next(
    'sataSteelTight',
    '拧紧钢侧板的两枚螺丝',
    '手拧到贴合，固定钢板上下两端。',
    all(seen('reclosed'), thumbsAt(1)),
    thumbs.map((i) => turn('steel.thumb' + i, 1)),
    thumbShot,
    { turn: 1 },
  )
  next(
    'sataLower',
    '将机箱放回装机姿态',
    '托住机箱边框，逐渐放低，让钢侧板一面朝下，继续安装独显。',
    all(flat, seen('lowered')),
    [doAction('storage.lower')],
    lowerShot,
  )
  return steps
}
