/// <reference types="node" />
import { spawnSync } from 'node:child_process'
import { Box3, Matrix4, Quaternion, Vector3 } from 'three'
import { activeRoute, CASE_TRAY_Y_M, outletReach, setHangingPose } from '../scene/cable'
import { removeCooler } from '../content/am5/cooler'
import { caseModel } from '../content/am5/case'
import { bindPose } from '../scene/pose-node'
import { loadModel } from './build-fixture'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { applyAction, createInitialState } from '../engine/apply'
import { releaseActions } from '../engine/holds'
import { demoState } from '../engine/presets'
import { targetPoses } from '../engine/poses'
import type { Transform } from '../engine/types'
import { eligibleStages, pickStage } from '../interaction/gesture'
import { leverHandle, socketStages } from '../content/am5/gestures'
import { coverRaised, coverStored } from '../content/am5/flags'
import { dimmLiftNode, leverHingeNode, leverSwingNode, plateHingeNode, tiltNode } from '../content/am5/poses'
import { trackPose } from '../interaction/pose-math'
import { startTracks } from '../scene/gesture-session'

interface Sample { pose: string; yaw: number; pitch: number; plate: number; coverLift?: number; coverStored?: boolean }
interface DimmSample { pose: string; latch: number; lift: number; tiltA: number; tiltB: number }
interface M2Sample {
  pose: string
  tilt: number
  open: number
  mouth?: number
  desk?: boolean
  emptySlot?: boolean
  peeled?: boolean
  loose?: number
  coverLiftMm?: number
  coverPose?: Transform
  offsetMm?: number
  driveLiftMm?: number
  latchLiftMm?: number
}
interface Result { pose: string; pair: string; overlaps: number; clearanceMm?: number }

interface PoseSample { pose: string; pos: number[]; quat: number[] }

function check(samples: Sample[] | DimmSample[] | M2Sample[] | PoseSample[], mechanism = 'socket',
  models: { gpu?: string; psu?: string; case?: string; board?: string } = {}): Result[] {
  const result = spawnSync(process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender',
    ['-b', '--factory-startup', '--python-exit-code', '1', '-P', 'blender/checks/overlap_check.py',
      '--', JSON.stringify({ samples, ...models }), mechanism], { encoding: 'utf8', timeout: 55_000 })
  expect(result.status, [result.error?.message, result.stdout, result.stderr].join('\n')).toBe(0)
  return result.stdout.split('\n').filter(line => line.startsWith('{"pose"')).map(line => JSON.parse(line))
}

it('压杆、挂钩、载板与插槽框在各端点及拖动行程中没有网格穿插', () => {
  const strokes = [
    ['lever.press', 'pressed/flat'], ['lever.unhook', 'released/flat'], ['lever.raise', 'open/flat'],
    ['plate.open', 'open/open'], ['plate.closeOnCpu', 'open/resting'],
    ['lever.pushDown.flatten', 'down/flat'], ['lever.tuck.popCover', 'relocked/flat'],
  ] as const
  const angles: Record<string, number> = { [leverSwingNode]: 0, [leverHingeNode]: 0, [plateHingeNode]: 0 }
  const samples: Sample[] = [{ pose: 'locked/flat', yaw: 0, pitch: 0, plate: 0 }]
  for (const [stage, end] of strokes) {
    for (let percent = 5; percent <= 100; percent += 5) {
      for (const track of socketStages[stage].live) {
        angles[track.node] = trackPose(track, percent / 100).rot![0].deg
      }
      samples.push({ pose: percent === 100 ? end : stage + '@' + percent, yaw: angles[leverSwingNode],
        pitch: angles[leverHingeNode], plate: angles[plateHingeNode] })
    }
  }
  const expected = samples.flatMap(({ pose }) =>
    ['lever/plate', 'lever/catch', 'plate/frame'].map(pair => ({ pose, pair, overlaps: 0 })))
  expect(check(samples)).toEqual(expected)
}, 60_000)

it('锁定压杆直接抬起会碰到钩顶，直接外拨会碰到钩唇', () => {
  const rows = check([
    { pose: 'lift against hook', yaw: 0, pitch: 1, plate: 0 },
    { pose: 'push against lip', yaw: -2, pitch: 0, plate: 0 },
  ])
  const blocked = rows.filter(row => row.pair === 'lever/catch')
  expect(blocked.map(row => row.pose)).toEqual(['lift against hook', 'push against lip'])
  for (const row of blocked) expect(row.overlaps).toBeGreaterThan(0)
}, 60_000)

it('压杆压过平放的载板、载板翻进插槽框时，分别检出穿插', () => {
  const rows = check([
    { pose: 'lever past flat plate', yaw: -5, pitch: -6, plate: 0 },
    { pose: 'plate past frame', yaw: -5, pitch: 110, plate: 3 },
  ])
  expect(rows.find(row => row.pose === 'lever past flat plate' && row.pair === 'lever/plate')?.overlaps).toBeGreaterThan(0)
  expect(rows.find(row => row.pose === 'plate past frame' && row.pair === 'plate/frame')?.overlaps).toBeGreaterThan(0)
}, 60_000)

it('松手回弹与从半开位重新压平载板时，凸轮给舌片留出空间', () => {
  const samples: Sample[] = []
  for (const base of ['s.lockLever', 's.storeCover', 's.glassOn']) {
    const closing = base === 's.lockLever' ? [] : ['lever.press', 'lever.unhook', 'lever.raise', 'plate.open', 'plate.closeOnCpu']
    const down = demoState(am5Content, { base, actions: [...(base === 's.glassOn' ? removeCooler : []), ...[...closing, 'lever.pushDown.flatten'].map(action => ({ type: 'do' as const, action }))] })
    const release = releaseActions(am5Content, down)
    expect(release).toEqual(['lever.release.toResting'])
    const sprung = applyAction(am5Content, down, { type: 'do', action: release[0] }).state
    const poses = targetPoses(am5Content, sprung)
    const retry = eligibleStages(am5Content, sprung, leverHandle).find(stage => stage.action === 'lever.pushDown.retry')!
    const tracks = startTracks(retry, poses)
    const restingDeg = poses['motherboard:' + plateHingeNode].rot![0].deg
    const cover = { coverLift: poses['motherboard:PIVOT_' + coverRaised].pos![1], coverStored: sprung.flags[coverStored] }
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      samples.push({ pose: base + '/spring/' + i, yaw: -5, pitch: -2 + 20 * t, plate: restingDeg * t, ...cover })
      const pose = { ...poses }
      for (const track of tracks) pose[track.key] = trackPose(track, t)
      samples.push({ pose: base + '/retry/' + i, yaw: pose['motherboard:' + leverSwingNode].rot![0].deg,
        pitch: pose['motherboard:' + leverHingeNode].rot![0].deg,
        plate: pose['motherboard:' + plateHingeNode].rot![0].deg, ...cover })
    }
  }
  const rows = check(samples)
  expect(rows).toHaveLength(samples.length * 3)
  expect(rows.filter(row => row.overlaps)).toEqual([])
}, 60_000)

it('卡爪在手动合扣、压入与顶出的行程中均避开内存网格', () => {
  const samples: DimmSample[] = []
  for (const fixedDown of [false, true]) {
    const state = demoState(am5Content, { base: 's.ram', actions: [
      { type: 'do', action: 'latch.A2.open' }, { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 },
      ...(fixedDown ? [
        { type: 'do' as const, action: 'dimm.A2.press' }, { type: 'do' as const, action: 'latch.A2.open.eject' },
      ] : []),
    ] })
    const closing = pickStage(am5Content, state, 'HANDLE_mb.dimm.A2.latch')!
    const press = pickStage(am5Content, state, 'HANDLE_dimm.body', 'end-a', 'ram1')!
    const down = applyAction(am5Content, state, { type: 'do', action: press.action! }).state
    const eject = pickStage(am5Content, down, 'HANDLE_mb.dimm.A2.latch')!
    for (const stage of [closing, press, eject]) {
      const poses = targetPoses(am5Content, stage === eject ? down : state)
      for (let i = 0; i <= 20; i++) {
        for (const track of stage.live) poses[(track.part ?? stage.part) + ':' + track.node] = trackPose(track, i / 20)
        samples.push({ pose: (fixedDown ? 'fixed-down/' : 'fixed-up/') + stage.id + '/' + i,
          latch: poses['motherboard:PIVOT_mb.dimm.A2.latchOpen'].rot![0].deg,
          lift: poses['ram1:' + dimmLiftNode].pos![1],
          tiltA: poses['ram1:' + tiltNode('a')]?.rot?.[0].deg ?? 0, tiltB: poses['ram1:' + tiltNode('b')]?.rot?.[0].deg ?? 0,
        })
      }
    }
  }
  const rows = check(samples, 'dimm')
  expect(rows).toEqual(samples.map(({ pose }) => ({ pose, pair: 'latch/dimm', overlaps: 0 })))
}, 60_000)

it('卡扣强行合到 0° 时会穿入抬高 4 mm 的内存', () => {
  const rows = check([{ pose: 'forced closed', latch: 0, lift: 0.004, tiltA: 0, tiltB: 0 }], 'dimm')
  expect(rows.map(row => row.pair)).toEqual(['latch/dimm'])
  expect(rows[0].overlaps).toBeGreaterThan(0)
}, 60_000)

const m2Pairs = ['fingers/housing', 'ssd/housing', 'ssd/connector', 'ssd/board', 'ssd/pad', 'ssd/latch', 'ssd/heatsink',
  'heatsink/latch', 'heatsink/board', 'heatsink/housing', 'heatsink/connector', 'heatsink/pad', 'heatsink/cpu',
  'heatsink/dimms', 'latch/board']

it('斜插推进、压平、转扣、落回散热片和拧紧的行程均无穿插', () => {
  const samples: M2Sample[] = []
  const returning = am5Content.gestures.find(stage => stage.action === 'm2.heatsink.return')!.live[0]
  // Fractions scale the actual tilt, slide, latch and screw travel stored in the GLBs.
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    samples.push(
      { pose: 'insert/' + i, tilt: 1, mouth: 1 - t, open: 1, desk: true },
      { pose: 'insert with closed latch/' + i, tilt: 1, mouth: 1 - t, open: 0, desk: true },
      { pose: 'flatten/' + i, tilt: 1 - t, open: 1, desk: true },
      { pose: 'latch/' + i, tilt: 0, open: 1 - t, desk: true },
      { pose: 'return heatsink/' + i, tilt: 0, open: 0, peeled: true, loose: 1, coverPose: trackPose(returning, t) },
      { pose: 'tighten/' + i, tilt: 0, open: 0, peeled: true, loose: 1 - t },
    )
  }
  // Forgetting the liner is a physically possible assembly mistake.
  samples.push({ pose: 'film left on', tilt: 0, open: 0 })
  const rows = check(samples, 'm2')
  expect(rows).toEqual(samples.flatMap(({ pose }) => m2Pairs.map(pair => ({ pose, pair, overlaps: 0 }))))
}, 60_000)

it('空槽且卡扣打开时可把两端螺丝全松的散热片放回螺柱', () => {
  const sample = { pose: 'empty slot with latch open', emptySlot: true, tilt: 0, open: 1, loose: 1 }
  const pairs = m2Pairs.filter(pair => pair.startsWith('heatsink/') || pair === 'latch/board')
  expect(check([sample], 'm2')).toEqual(pairs.map(pair => ({ pose: sample.pose, pair, overlaps: 0 })))
}, 60_000)

it('斜盘顶住散热片、闭扣阻挡压平行程、横偏 2 mm 撞到槽壳', () => {
  const samples: M2Sample[] = [
    { pose: 'cover on inclined drive', tilt: 1, open: 1, peeled: true },
    { pose: 'misaligned tongue', tilt: 0, open: 1, desk: true, offsetMm: 2 },
  ]
  // Once flat, the correctly fitted card already lies under the lip. Check the path
  // down to that endpoint, including the last degree where the tail crosses the lip.
  for (let i = 0; i <= 200; i++) {
    samples.push({ pose: 'lower through latch/' + i, tilt: 1 - i / 200, open: 0, desk: true })
  }
  const rows = check(samples, 'm2')
  expect(rows.find(r => r.pose === 'cover on inclined drive' && r.pair === 'ssd/heatsink')?.overlaps).toBeGreaterThan(0)
  expect(rows.find(r => r.pose === 'misaligned tongue' && r.pair === 'fingers/housing')?.overlaps).toBeGreaterThan(0)
  const sweep = rows.filter(r => r.pose.startsWith('lower through latch/') && r.pair === 'ssd/latch')
  expect(sweep).toHaveLength(201)
  expect(sweep.some(r => r.overlaps > 0)).toBe(true)
}, 60_000)

it('越过安装高度时同一批 BVH 能检出固态、橡胶、散热片和底座之间的穿插', () => {
  const samples: M2Sample[] = []
  for (let i = 1; i <= 40; i++) {
    const below = -i / 5
    samples.push(
      { pose: 'drive below seat/' + i, tilt: 0, open: 1, desk: true, driveLiftMm: below },
      { pose: 'sink below seat/' + i, tilt: 0, open: 0, coverLiftMm: below },
      { pose: 'collar below shoulder/' + i, tilt: 0, open: 1, desk: true, latchLiftMm: below },
    )
  }
  const rows = check(samples, 'm2')
  for (const [stroke, pairs] of [
    ['drive', ['ssd/connector', 'ssd/board', 'ssd/pad']],
    ['sink', ['heatsink/latch', 'heatsink/board', 'heatsink/housing', 'heatsink/connector', 'heatsink/pad']],
    ['collar', ['latch/board']],
  ] as const) {
    for (const pair of pairs) {
      expect(rows.some(r => r.pose.startsWith(stroke) && r.pair === pair && r.overlaps > 0), pair).toBe(true)
    }
  }
}, 60_000)


it('原装挂钩、AM5 扣具、正反塔体、风扇线扣和三个 PWM 接口使用导出网格校验', () => {
  const rows = check([], 'cooler')
  const clear = (pose: string, pairs: string[]) => {
    expect(rows.filter(row => row.pose === pose && row.overlaps !== undefined))
      .toEqual(pairs.map(pair => ({ pose, pair, overlaps: 0 })))
  }
  clear('stock', ['hooks/board', 'hooks/cpu'])
  clear('kit', ['spacers/board', 'spacers/cpu', 'brackets/board', 'brackets/cpu', 'brackets/spacers'])
  clear('hooks on desk', ['hooks/board', 'hooks/tower'])
  for (const pose of ['tower 0', 'tower 180']) {
    clear(pose, ['board', 'cpu', 'spacers', 'brackets', 'A1', 'A2', 'B2'].map(group => 'tower/' + group))
    for (const clips of ['loose', 'latched', 'fan reversed loose', 'fan reversed latched']) {
      clear(pose + ' ' + clips, ['clips/frame',
        ...['tower', 'board', 'brackets', 'spacers', 'A1', 'A2', 'B2'].map(group => 'fan/' + group)])
    }
  }
  for (const where of ['hanging', 'CPU_FAN', 'CPU_OPT', 'AIO_PUMP']) {
    clear(where, ['board', 'tower', 'fan', 'A2', 'B2'].map(group => 'plug/' + group))
  }
  for (const [bank, gap] of [['A2', 19.93], ['B2', 38.93]] as const) {
    expect(rows.find(row => row.pose === 'tower 180' && row.pair === 'clearance/' + bank)?.clearanceMm).toBeCloseTo(gap, 2)
  }
  const hits = (pose: string, pair: string) => rows.find(row => row.pose === pose && row.pair === pair)?.overlaps
  expect(hits('stock hooks present', 'tower/hooks')).toBe(0)
  expect(hits('stock hooks present', 'spacers/hooks')).toBeGreaterThan(0)
  expect(hits('without mounting height', 'tower/socket frame')).toBeGreaterThan(0)
  expect(hits('fan 3 mm inward', 'fan/tower')).toBeGreaterThan(0)
}, 60_000)

it('入箱推进和落平时检查板、塔、箱体与正反后扇的装配及行程', () => {
  const all = check([], 'case')
  const rows = all.filter(row => !row.pair.startsWith('rearFan'))
  for (const flip of [0, 180]) {
    const fan = all.filter(row => row.pair.startsWith('rearFan' + flip + '/'))
    const stroke = ['staged', ...Array.from({ length: 9 }, (_, i) => 'sweep/push/' + (i + 1)), 'pushed',
      ...Array.from({ length: 19 }, (_, i) => 'sweep/lower/' + (i + 1)), 'seated']
    for (const group of ['board', 'tower']) {
      expect(fan.filter(row => row.pair === 'rearFan' + flip + '/' + group).map(row => row.pose)).toEqual(stroke)
    }
    for (const group of ['chassis', 'closed glass', 'seated psu', 'seated gpu', 'screws']) {
      expect(fan.find(row => row.pose === 'seated' && row.pair === 'rearFan' + flip + '/' + group)?.overlaps).toBe(0)
    }
    expect(fan.filter(row => row.overlaps > 0)).toEqual([])
  }
  const screws = all.filter(row => row.pair === 'rearFanScrews/chassis')
  expect(screws.find(row => row.pose === 'seated')?.overlaps).toBe(0)
  expect(screws.find(row => row.pose === 'overdriven 0.2 mm')?.overlaps).toBeGreaterThan(0)
  for (const pose of ['staged', 'pushed', 'seated']) {
    for (const pair of ['board/case', 'tower/case', 'pcb/posts']) {
      expect(rows.find(row => row.pose === pose && row.pair === pair)).toEqual({ pose, pair, overlaps: 0 })
    }
  }
  for (const phase of ['staged', 'pushed']) {
    const closed = rows.find(row => row.pose === phase + '/closed' && row.pair === 'glass/assembly')
    expect(closed?.overlaps, phase).toBeGreaterThan(0)
    expect(closed?.clearanceMm, phase).toBeCloseTo(-2.02, 2)
  }
  const seated = rows.find(row => row.pose === 'seated/closed' && row.pair === 'glass/assembly')
  expect(seated?.overlaps).toBe(0)
  expect(seated?.clearanceMm).toBeCloseTo(21.975, 2)
  expect(rows.filter(row => row.pose.startsWith('sweep/'))).toHaveLength(28 * 3)
  for (const pair of ['screws/board', 'screws/posts']) {
    expect(rows.find(row => row.pose === 'seated' && row.pair === pair)?.overlaps).toBe(0)
  }
  for (const pair of ['glass/case', 'glass/tower']) {
    expect(rows.filter(row => row.pair === pair)).toHaveLength(26)
  }
  const interferences = new Set(['staged/closed', 'pushed/closed', 'seated -1 mm'])
  expect(rows.filter(row => !interferences.has(row.pose) && row.overlaps > 0)).toEqual([])
  for (const hole of 'FJMCLHAGK') {
    expect(rows.find(row => row.pose === 'seated -1 mm' && row.pair === 'pcb/' + hole)?.overlaps)
      .toBeGreaterThan(0)
  }
}, 60_000)

it.each(['psu_rm850x', 'psu_rm1000x'])('%s 的 EPS 接头在两端无穿插，错开半个针距撞壁', psu => {
  const rows = check([], 'eps', { psu })
  const pairs = ['eps/board', 'eps/tower', 'eps/A2', 'eps/B2', 'eps/M.2 heatsink']
  expect(rows.filter(row => row.pose === 'seated')).toEqual(pairs.map(pair => ({ pose: 'seated', pair, overlaps: 0 })))
  expect(rows.find(row => row.pose === 'offset' && row.pair === 'eps/board')?.overlaps).toBeGreaterThan(0)
  expect(rows.filter(row => row.pair === 'eps/psu')).toEqual((psu === 'psu_rm1000x' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]).map(i =>
    ({ pose: 'SLOT_psu.cpuPcie' + i, pair: 'eps/psu', overlaps: 0 })))
}, 60_000)

it.each(['psu_rm850x', 'psu_rm1000x'])('%s 的 ATX 24 针两端能插到底并避开整机', psu => {
  const rows = check([], 'atx24', { psu })
  const pairs = ['atx24/board', 'atx24/tower', 'atx24/A2', 'atx24/B2', 'atx24/M.2 heatsink', 'atx24/glass']
  expect(rows.filter(row => row.pose === 'seated')).toEqual(pairs.map(pair => ({ pose: 'seated', pair, overlaps: 0 })))
  expect(rows.find(row => row.pose === 'offset' && row.pair === 'atx24/board')?.overlaps).toBeGreaterThan(0)
  expect(rows.filter(row => row.pair === 'atx24/psu')).toEqual(['mb18', 'mb10'].map(slot =>
    ({ pose: 'SLOT_psu.' + slot, pair: 'atx24/psu', overlaps: 0 })))
}, 60_000)

it.each(['psu_rm850x', 'psu_rm1000x'])('%s 装框入仓能避开箱体、托架和主板，过推 0.2 mm 碰到机箱', psu => {
  const rows = check([], 'psu', { psu })
  const pairs = ['psu/case', 'psu/shroud', 'psu/tray A', 'psu/board']
  for (const pose of ['staged', 'seated', 'staged flipped', 'seated flipped']) {
    expect(rows.filter(row => row.pose === pose)).toEqual(pairs.map(pair => ({ pose, pair, overlaps: 0 })))
  }
  for (const orientation of ['fan down', 'fan up']) {
    for (const pair of ['screws/frame', 'screws/housing', 'frame/housing']) {
      expect(rows.find(r => r.pose === orientation && r.pair === pair)?.overlaps, orientation + ' ' + pair).toBe(0)
    }
    expect(rows.find(r => r.pose === orientation + ' offset' && r.pair === 'screws/frame')?.overlaps).toBeGreaterThan(0)
  }
  for (const pose of ['seated +0.2 mm', 'seated +0.2 mm flipped']) {
    expect(rows.find(row => row.pose === pose && row.pair === 'psu/case')?.overlaps, pose).toBeGreaterThan(0)
  }
  for (const pose of ['seated +5 mm', 'seated +5 mm flipped']) {
    const over = rows.filter(row => row.pose === pose)
    expect(over.map(row => row.pair)).toEqual(pairs)
    expect(over[0].overlaps).toBeGreaterThan(0)
    expect(over[1].overlaps).toBeGreaterThan(0)
    expect(over.slice(2).map(row => row.overlaps)).toEqual([0, 0])
  }
}, 60_000)

it.each(['gpu_dual5060ti', 'gpu_pulse9060xt'])('%s 落座和入槽时留出空间，M.2 散热片可往返', async gpu => {
  const [chassis, board] = await Promise.all(['case_north', 'motherboard_am5_atx'].map(loadModel))
  chassis.scene.position.set(...caseModel.position)
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.scene.updateMatrixWorld(true)
  const sink = board.node('PIVOT_mb.m2_1.heatsink')
  const binding = bindPose(sink, { root: board.node('PART_ROOT'), homeWorld: new Matrix4() })
  const samples: PoseSample[] = []
  for (const move of ['lift', 'return']) {
    const track = am5Content.gestures.find(stage => stage.id === 'm2.heatsink.' + move + '.inCase')!.live[0]
    for (let i = 0; i <= 30; i++) {
      binding.overrideTrack(track, i / 30)
      samples.push({ pose: move + '/' + i, pos: sink.position.toArray(), quat: sink.quaternion.toArray() })
    }
  }
  const rows = check(samples, 'gpu', { gpu })
  for (const pose of ['seated', 'raised']) {
    expect(rows.filter(row => row.pose === pose)).toEqual(
      ['slot', 'board', 'M.2 heatsink', 'tower', 'A2', 'B2', 'glass', 'shroud', 'chassis'].map(group =>
        ({ pose, pair: 'gpu/' + group, overlaps: 0 })))
  }
  for (const stage of ['press', 'unlock', 'withdraw']) {
    expect(rows.filter(row => row.pair === 'gpu/latch' && row.pose.startsWith(stage + '/'))).toEqual(Array.from({ length: 21 },
      (_, i) => ({ pose: stage + '/' + i, pair: 'gpu/latch', overlaps: 0 })))
  }
  expect(rows.filter(row => row.pair === 'gpu/front I/O').map(row => [row.pose, row.overlaps])).toEqual(
    Array.from({ length: 21 }, (_, i) => ['press/' + i, 0]))
  expect(rows.find(row => row.pose === 'lift against closed latch')?.overlaps).toBeGreaterThan(0)
  expect(rows.filter(row => row.pair === 'gpu/M.2 heatsink' && row.pose.includes('/'))).toEqual(
    samples.map(({ pose }) => ({ pose, pair: 'gpu/M.2 heatsink', overlaps: 0 })))
  expect(rows.find(row => row.pose === 'seated -1 mm' && row.pair === 'gpu/slot')?.overlaps).toBeGreaterThan(0)
}, 60_000)

const nativeMounts = [
  { gpu: 'gpu_rtx5090_fe', case: 'case_north_xl', board: 'motherboard_z790_atx' },
  ...['case_north','case_north_xl'].flatMap(chassis => ['motherboard_am5_atx','motherboard_z790_atx']
    .map(board => ({ gpu: 'gpu_rtx_pro6000', case: chassis, board }))),
]
it.each(nativeMounts)('$gpu 进入 $board 时避开 $case 挡片、横梁与主板', models => {
  const rows = check([], 'feSlot', models)
  expect(rows).toEqual(['raised', 'entering', 'seated'].flatMap(pose => ['card/case', 'card/board']
    .map(pair => ({ pose, pair, overlaps: 0 }))))
}, 60_000)

it.each(['gpu_rtx5090_fe','gpu_rtx_pro6000'])('%s 斜口与 RM1000x 的原生插头在座口和锁定位置均避开实物表面，错开 1 mm 会碰壁', gpu => {
  const rows = check([], 'nativePower', { gpu })
  for (const end of ['gpu', 'psu']) {
    const count = (pose: string) => rows.find(row => row.pose === pose && row.pair === end + '/12V-2x6')?.overlaps
    expect(count('mouth')).toBe(0)
    expect(count('seated')).toBe(0)
    expect(count('offset key')).toBeGreaterThan(0)
  }
}, 60_000)

it.each(['gpu_dual5060ti', 'gpu_pulse9060xt'])('%s 的 PCIe 6+2 避开显卡和闭合玻璃，EPS、PCIe 互换键柱撞壁', gpu => {
  const rows = check([], 'pciePower', { gpu })
  for (const pose of ['six only', 'seated']) {
    expect(rows.filter(row => row.pose === pose)).toEqual(['gpu', 'glass'].map(group =>
      ({ pose, pair: 'pcie/' + group, overlaps: 0 })))
  }
  expect(rows.filter(row => row.pair === 'two/six')).toEqual(Array.from({ length: 11 }, (_, i) =>
    ({ pose: 'slide/' + i, pair: 'two/six', overlaps: 0 })))
  for (const pair of ['eps/EPS keys', 'pcie/PCIe keys']) {
    expect(rows.find(row => row.pose === 'matching key' && row.pair === pair)?.overlaps, pair).toBe(0)
  }
  for (const pair of ['eps/PCIe keys', 'pcie/EPS keys']) {
    expect(rows.find(row => row.pose === 'wrong key' && row.pair === pair)?.overlaps, pair).toBeGreaterThan(0)
  }
}, 60_000)

it('前面板五个插头在板座上落座，PANEL 允许掉头，其余三个接口会挡住反插', () => {
  const rows = check([], 'frontPanel')
  for (const slot of ['panel.pwr', 'panel.pled', 'panel.reset', 'panel.hdd', 'usb3', 'usbc', 'aafp']) {
    const hits = (pose: string) => rows.find(r => r.pose === pose && r.pair === slot)?.overlaps
    expect(hits('seated'), slot).toBe(0)
    if (slot.startsWith('panel.')) {
      expect(hits('reversed'), slot).toBe(0)
      expect(hits('half pitch'), slot).toBeGreaterThan(0)
    } else {
      expect(hits('reversed'), slot).toBeGreaterThan(0)
    }
  }
  expect(rows.find(r => r.pair === 'adjacent plugs')?.overlaps).toBe(0)
}, 60_000)

it('四针插头插到底时避开七个板座和下扇串接座，错开半个针距会碰到接头', () => {
  const rows = check([], 'frontFans')
  for (const slot of ['mb.fan.CPU_FAN', 'mb.fan.CPU_OPT', 'mb.fan.AIO_PUMP', 'mb.fan.CHA_FAN1', 'mb.fan.CHA_FAN2', 'mb.fan.CHA_FAN3', 'mb.fan.CHA_FAN4', 'case.frontFan.chain']) {
    expect(rows.find(r => r.pose === 'seated' && r.pair === slot)?.overlaps, slot).toBe(0)
    expect(rows.find(r => r.pose === 'half pitch' && r.pair === slot)?.overlaps, slot).toBeGreaterThan(0)
  }
}, 60_000)

it.each([
  ['gpu_dual5060ti', 'psu_rm850x'], ['gpu_pulse9060xt', 'psu_rm1000x'],
])('%s / %s 的前面板及风扇接头停放后避开主板与显卡装入路径', async (gpu, psu) => {
  const [chassis, board] = await Promise.all(['case_north', 'motherboard_am5_atx'].map(loadModel))
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.scene.updateMatrixWorld(true)
  const pcbRight = new Box3().setFromObject(board.node('ATX PCB'), true).max.x
  const samples: (PoseSample & { model: string })[] = []
  const state = createInitialState(am5Content)
  const fan = await loadModel('fan_aspect12')
  chassis.node('SLOT_case.rearFan').add(fan.scene)
  state.placements.rearFan = { slot: 'case.rearFan', rotation: 0 }
  const leads = ['fpPwr', 'fpPled', 'fpHda', 'fpUsb3', 'fpUsbc', 'frontFanUpperPlug', 'frontFanLowerPlug', 'rearFanPlug']
    .map(id => am5Content.parts.find(part => part.id === id)!)
  const plugBounds: Box3[] = []
  for (const { id, model, tether } of leads) {
    const { host, node, route, lengthMm, routeRest } = tether!
    const plug = await loadModel(model), outlet = (host === 'rearFan' ? fan : chassis).node(node)
    const via = activeRoute(tether, state, new Map(route!.map(p => [p.part + ':' + p.node, (p.part === 'rearFan' ? fan : chassis).node(p.node)])))
    expect(outlet, node).toBeDefined()
    outlet.add(plug.scene)
    const reach = outletReach(outlet, via, lengthMm / 1000)
    setHangingPose(plug.scene, outlet, reach, routeRest, chassis.scene, CASE_TRAY_Y_M, via.at(-1))
    plug.scene.updateWorldMatrix(true, true)
    const box = new Box3().setFromObject(plug.scene, true)
    plugBounds.push(box)
    if (host === 'case') expect(box.min.x, id).toBeGreaterThan(pcbRight)
    samples.push({ pose: id, model, pos: plug.scene.getWorldPosition(new Vector3()).toArray(),
      quat: plug.scene.getWorldQuaternion(new Quaternion()).toArray() })
  }
  // Both rear fan orientations use the same parking anchor on the case.
  for (const rotation of [0, Math.PI]) {
    fan.scene.rotation.y = rotation
    fan.scene.updateWorldMatrix(true, true)
    const frame = new Box3().setFromObject(fan.node('HANDLE_rearFan.frame'), true)
    for (const box of plugBounds) expect(frame.intersectsBox(box)).toBe(false)
  }
  const rows = check(samples, 'frontPark', { gpu, psu })
  const parked = leads.flatMap(({ id }, index) =>
    ['case', 'closed glass', 'seated psu', ...leads.slice(index + 1).map(lead => lead.id)]
      .map(pair => ({ pose: id, pair, overlaps: 0 })))
  const installation = [...Array.from({ length: 11 }, (_, i) => 'push/' + i + ' board'),
    ...Array.from({ length: 20 }, (_, i) => 'lower/' + (i + 1) + ' board'), ...Array.from({ length: 21 }, (_, i) => 'gpu/' + i)]
  expect(rows).toEqual([...parked, ...installation.map(pair => ({ pose: 'parked', pair, overlaps: 0 }))])
}, 60_000)

it.each([
  ['gpu_rtx_pro6000', 'psu_rm1000x', ['gpu.dp1','gpu.dp2','gpu.dp3','gpu.dp4']],
  ['gpu_dual5060ti', 'psu_rm850x', ['gpu.hdmi']],
  ['gpu_pulse9060xt', 'psu_rm1000x', ['gpu.hdmi', 'gpu.hdmi2']],
] as const)('%s 和 %s 开机插头到底和翘板两端的实际网格穿插检查', (gpu, psu, displayPorts) => {
  const rows = check([], 'powerOn', { gpu, psu })
  for (const port of ['psu.ac', 'psu.ac flipped', ...displayPorts, gpu === 'gpu_rtx_pro6000' ? 'mb.dp' : 'mb.hdmi']) {
    expect(rows.find(row => row.pose === port && row.pair === 'plug/assembly')?.overlaps).toBe(0)
    expect(rows.find(row => row.pose === port + ' offset' && row.pair === 'plug/assembly')?.overlaps).toBeGreaterThan(0)
  }
  for (const pos of ['off', 'on', 'off flipped', 'on flipped']) {
    expect(rows.find(row => row.pose === pos && row.pair === 'rocker/assembly')?.overlaps).toBe(0)
  }
  for (const pose of ['rocker offset', 'rocker offset flipped']) {
    expect(rows.find(row => row.pose === pose && row.pair === 'rocker/assembly')?.overlaps).toBeGreaterThan(0)
  }
}, 60_000)
