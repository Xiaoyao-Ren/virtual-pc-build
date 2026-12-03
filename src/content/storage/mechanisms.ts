import type { ActionDef, Blocker, Cond, GestureStage, PivotPoses, SourceRef, Transform, Vec3 } from '../../engine/types'
import { all, any, isTurn, not } from '../am5/cooler'
import { initialTurn, isSet } from '../am5/flags'
import { screwTurns } from '../am5/screws'
import {
  at,
  always,
  upright,
  flat,
  steelOn,
  open,
  trayDesk,
  disk,
  nums,
  thumbs,
  thumbsAt,
  tilt,
  writes,
} from './conditions'
import type { StorageSetup } from './setup'

interface RotationMechanism {
  actions: [forward: string, reverse: string]
  part: string
  node: string
  handle: string
  allowed: Cond
  atRest: Cond
  stateFlag: string
  axis: Vec3
  target: Transform
  via: Transform
  hint: string
  reason: string
  history: [forward: string, reverse: string]
  blockers?: Blocker[]
  reverseRequires?: Cond
  reverseBlockedReason?: string
}

export function storageMechanisms({ c, large, xl, refs, inBay, looseCarrier }: StorageSetup) {
  const pose: Transform = { pos: [0, xl ? 0.252 : 0.244, 0.075], rot: [{ axis: 'x', deg: 90 }] }
  const flipPose: Transform = { pos: [0, 0.009, 0], rot: [{ axis: 'x', deg: 180 }] }
  const actions: ActionDef[] = [],
    gestures: GestureStage[] = [],
    poses: PivotPoses[] = [],
    groups: string[][] = []
  const flags: Record<string, boolean> = Object.fromEntries(
    ['stood', 'opened', 'reclosed', 'returned', 'extracted', 'flip', 'flipped', 'unflipped', 'lowered'].map(
      (name) => ['storage.' + name, false],
    ),
  )
  function addRotation(mechanism: RotationMechanism) {
    const { part, node, handle, allowed, atRest, stateFlag, target, via, axis, hint, reason } = mechanism
    const home: Transform = { pos: [0, 0, 0], rot: [{ axis: 'x', deg: 0 }] }
    poses.push({
      part,
      node,
      rules: [
        { when: atRest, pose: home },
        { when: always, pose: target },
      ],
    })
    for (const [index, action] of mechanism.actions.entries()) {
      const forward = index === 0,
        from = forward ? home : target,
        to = forward ? target : home
      const when = all(allowed, forward ? atRest : all(not(atRest), mechanism.reverseRequires ?? always))
      actions.push({
        id: action,
        label: hint,
        host: part,
        handle,
        blockers: mechanism.blockers,
        requires: when,
        blockedReason: forward ? reason : (mechanism.reverseBlockedReason ?? reason),
        sources: refs,
        set: { [stateFlag]: forward, ...writes(mechanism.history[index]) },
      })
      const blockers = mechanism.blockers ?? []
      const direction: Vec3 = forward ? axis : [-axis[0], -axis[1], -axis[2]]
      const clear = blockers.map(blocker => not(blocker.when))
      for (const [i, blocker] of blockers.entries()) {
        gestures.push({
          id: action + '.blocked.' + i, part, handle, axis: direction, distance: 0.12,
          when: all(forward ? atRest : not(atRest), ...clear.slice(0, i), blocker.when),
          live: [], wrongHint: blocker.reason, sources: blocker.sources,
        })
      }
      gestures.push({
        id: action,
        part,
        handle,
        action,
        when: all(when, ...clear),
        axis: direction,
        distance: 0.12,
        maxTravelPx: 68,
        live: [{ node, from, via: [via], to }],
        wrongHint: hint,
        sources: refs,
      })
    }
    flags[stateFlag] = false
  }
  const hoses = c.parts.some((part) => part.id === 'aioRadiator')
  const turnSafe = all(
    not(isSet('display.gpu')),
    not(isSet('display.board')),
    ...(hoses
      ? [
          any(
            all(at('cooler', 'mb.cooler.tower'), at('aioRadiator', 'case.radiator')),
            all(not(at('cooler', 'mb.cooler.tower')), not(at('aioRadiator', 'case.radiator'))),
          ),
        ]
      : []),
  )
  addRotation({
    actions: ['storage.stand', 'storage.lower'],
    part: 'case',
    node: 'PIVOT_case.storageStand',
    handle: 'HANDLE_case.stand',
    allowed: turnSafe,
    blockers: [{
      when: all(at('gpu', 'mb.pcie16_1'), not(all(...c.slots
        .filter(slot => /^case\.pci[234]$/.test(slot.id))
        .map(slot => isTurn('case.pciScrew' + slot.id.slice(-1), 2))))),
      reason: '保持机箱当前姿态。托住显卡，先锁好全部机尾挡板螺丝。',
      sources: [{ id: 'asus.gpuInstall' }, ...refs],
    }, looseCarrier],
    atRest: flat,
    stateFlag: 'storage.upright',
    target: pose,
    axis: [0, 1, 0],
    via: { pos: [0, 0.2, 0.05], rot: [{ axis: 'x', deg: 45 }] },
    hint: '扶住边框，转动机箱',
    reason: '拔下外接显示线，水冷冷头与冷排须同时放在箱内或同时暂放。',
    history: ['stood', 'lowered'],
    reverseRequires: all(steelOn, thumbsAt(1)),
    reverseBlockedReason: '先装回并锁住钢侧板，拔下显示线，再托住机箱放平。',
  })
  if (!large)
    addRotation({
      actions: ['storage.flip', 'storage.unflip'],
      part: 'sataCarrier',
      node: 'PIVOT_carrier.roll',
      handle: 'HANDLE_carrier.flip',
      allowed: all(trayDesk, disk),
      atRest: not(tilt),
      stateFlag: 'storage.flip',
      target: flipPose,
      axis: [1, 0, 0],
      via: { pos: [0, 0.06, 0], rot: [{ axis: 'x', deg: 90 }] },
      hint: '托住盘和支架，翻转总成',
      reason: '先把硬盘和托架一起放在工作台上。',
      history: ['flipped', 'unflipped'],
    })
  function fastener(
    id: string,
    part: string,
    enables: Cond,
    initial: number,
    pitch: number,
    label: string,
    sources: SourceRef[],
    hide?: Cond,
  ) {
    const spec = screwTurns({
      id,
      part,
      piece: id,
      mounted: enables,
      turns: 1,
      pitchMm: pitch,
      parkedMm: 1.8,
      label,
      reason: '先露出紧固件，再沿螺丝轴线拧动。',
      sources,
    })
    actions.push(...spec.actions)
    gestures.push(...spec.strokes.map((s) => s.stage))
    groups.push(spec.flags)
    Object.assign(flags, initialTurn(id, 1, initial))
    poses.push({
      part,
      node: spec.node,
      rules: [
        ...(hide ? [{ when: hide, pose: { visible: false } }] : []),
        { when: isTurn(id, 0), pose: spec.pose(0) },
        { when: always, pose: spec.pose(1) },
      ],
    })
  }
  for (const n of thumbs)
    fastener('steel.thumb' + n, 'sataSteel', all(upright, steelOn), 1, 25.4 / 32, '钢板防脱手拧螺丝', refs)
  fastener('carrier.lock', 'sataCarrier', all(open, inBay), 1, 25.4 / 32, '托架锁紧螺丝', refs)
  for (const n of nums)
    fastener(
      'carrier.fix' + n,
      'sataCarrier',
      all(trayDesk, disk, large ? always : tilt),
      0,
      large ? 25.4 / 32 : 0.5,
      '硬盘固定螺丝',
      refs,
      not(disk),
    )
  poses.push({ part: 'case', node: 'PIVOT_case.stockSteel', rules: [{ when: always, pose: { visible: false } }] })
  if (large)
    poses.push({
      part: 'case',
      node: 'PIVOT_case.stockDriveTray',
      rules: [{ when: always, pose: { visible: false } }],
    })
  return { actions, gestures, poses, groups, flags }
}
