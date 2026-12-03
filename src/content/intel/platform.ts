import type { Content, StepDef, StepShot, Transform } from '../../engine/types'
import { all, doAction, not } from '../am5/cooler'
import { rearFanHeaderBody } from '../am5/fans'
import { isSet, lever } from '../am5/flags'
import { PLATE_RESTING_DEG } from '../am5/poses'
import { intelPower } from './power'
import { intelReferences } from './sources'

const sleeveRemoved = 'mb.socket.leverSleeveRemoved'
const sleeveHandle = 'HANDLE_mb.socket.leverSleeve'
const cpuRefs = [{ id: 'z790.cpuLock' }, { id: 'intel.14700k' }]
const cpuShot: StepShot = {
  kind: 'board',
  anchor: 'mb.cpuSocket',
  offset: [0.005, 0.021, 0],
  lens: { span: 0.16, polar: 0.83, azimuth: 0.2 },
}
const m2Shot: StepShot = {
  kind: 'board',
  anchor: 'mb.m2_1',
  offset: [0, 0, -0.05],
  narrow: true,
  lens: { span: 0.178, polar: 0.72, azimuth: 0.1 },
}
const heatNode = 'PIVOT_mb.m2_1.heatsink'

function setDeskPose(pose: Transform): Transform {
  if (pose.anchor !== 'home' || !pose.pos) return pose
  // The Z790 connector and both mounting screws face the other way. Desk parking
  // remains beyond the board's EPS edge, in this cover's rotated local frame.
  return {
    ...pose,
    pos: [-0.042, pose.pos[1] < 0 ? -0.0029661 : pose.pos[1], 0.183],
    rot: [
      { axis: 'x', deg: 171.41869 },
      { axis: 'z', deg: 0.27668 },
    ],
  }
}

function adaptMechanics(c: Content) {
  c.initialFlags[sleeveRemoved] = false
  const removed = isSet(sleeveRemoved)
  c.poses.push({
    part: 'motherboard',
    node: 'PIVOT_mb.socket.leverSleeve',
    rules: [
      { when: removed, pose: { visible: false } },
      { when: all(), pose: { visible: true } },
    ],
  })
  c.actions.push({
    id: 'intel.removeLeverSleeve',
    host: 'motherboard',
    handle: sleeveHandle,
    label: '取下压杆护套',
    requires: all(isSet(lever.open), not(removed)),
    blockedReason: '扶住抬起的压杆，从侧面取下中段护套。',
    sound: 'place',
    set: { [sleeveRemoved]: true },
    sources: cpuRefs,
  })
  for (const action of c.actions) {
    if (action.id.startsWith('lever.pushDown') || action.id.startsWith('lever.tuck')) {
      action.blockers = [
        ...(action.blockers ?? []),
        { when: all(not(removed), { placed: 'cpu' }), reason: '扶住抬起的压杆，先从侧面取下中段护套。', sources: cpuRefs },
      ]
    }
    if (action.id === 'pcieLatch.open') {
      action.handle = 'HANDLE_mb.pcieRelease'
      action.label = '按下 PCIe Slot Q-Release 按钮'
      action.sources = [{ id: 'z790.qrelease' }]
    }
  }
  // The rod and catch are mirrored across the Intel motion frame. Its local
  // yaw and sideways gesture must mirror together to clear the physical catch.
  function leverPose(node: string, pose: Transform): Transform {
    if (!pose.rot) return pose
    if (node === 'PIVOT_mb.socket.leverUnhook') {
      return { ...pose, rot: pose.rot.map((turn) => ({ ...turn, deg: -turn.deg })) }
    }
    if (node === 'PIVOT_mb.socket.plateOpen' && pose.rot[0]?.deg === PLATE_RESTING_DEG) {
      // Fitted contact of the cover underside with the near edge of the longer Intel IHS.
      return { ...pose, rot: [{ axis: 'x', deg: -6.4 }] }
    }
    return pose
  }
  for (const pivot of c.poses) {
    for (const rule of pivot.rules) {
      rule.pose = pivot.node === heatNode ? setDeskPose(rule.pose) : leverPose(pivot.node, rule.pose)
    }
  }
  for (const stage of c.gestures) {
    if (stage.id.startsWith('lever.pushDown') || stage.id.startsWith('lever.tuck')) {
      stage.when = all(stage.when, not(all(not(removed), { placed: 'cpu' })))
    }
    if (stage.id.startsWith('lever.tuck') || stage.id === 'lever.unhook')
      stage.axis = [-stage.axis[0], stage.axis[1], stage.axis[2]]
    for (const track of stage.live) {
      const adapt = (pose: Transform) =>
        track.node === heatNode ? setDeskPose(pose) : leverPose(track.node, pose)
      track.from = adapt(track.from)
      track.to = adapt(track.to)
      if (track.via) track.via = track.via.map(adapt)
    }
    if (stage.id.startsWith('m2.heatsink.') && (stage.id.endsWith('.inCase') || !stage.id.endsWith('.lift'))) {
      stage.axis = [-stage.axis[0], stage.axis[1], -stage.axis[2]]
    }
  }
}

function platformSteps(steps: StepDef[]): StepDef[] {
  return steps.flatMap((step) => {
    if (
      ['s.openLever', 's.openPlate', 's.placeCpu', 's.closePlate', 's.lockLever', 's.storeCover'].includes(step.id)
    )
      step.shot = cpuShot
    if (step.id === 's.openPlate') step.title = '抬起靠电源插座一侧的板边，翻开载板'
    if (step.id === 's.placeCpu') {
      step.body =
        '先目视检查插座触点和 CPU 接触面。发现歪针、异物或损伤就停手，勿碰针脚。捏住处理器边缘，对准左下角三角和短边的四处定位缺口。从正上方轻放。检查四角是否平稳，有翘起就垂直提起重对。勿平推、摇晃或按压 CPU。'
      step.variantNote = '华硕自 BIOS 1205 起验证 i7-14700K。真机先核对主板完整型号和当前 BIOS，再按本型号支持页选用含后续稳定性更新的正式版。'
      step.sources = [...cpuRefs, { id: 'z790.socket' }, { id: 'z790.support' }, { id: 'z790.updates' }]
    }
    if (step.id === 's.closePlate')
      return [
        step,
        {
          id: 's.intelLeverSleeve',
          title: '取下压杆中段的保护套',
          shot: cpuShot,
          after: ['s.closePlate'],
          body: '扶住抬起的压杆，从侧面取下细长的塑料护套并收好。留在载板上的方形插座保护盖会在首次锁紧时顶出。',
          done: isSet(sleeveRemoved),
          solution: [doAction('intel.removeLeverSleeve')],
          sources: cpuRefs,
        },
      ]
    if (step.id === 's.lockLever') {
      step.after = ['s.intelLeverSleeve']
      step.guidedSolution = [
        { when: all(isSet(lever.open), not(isSet(sleeveRemoved))), action: doAction('intel.removeLeverSleeve') },
        ...(step.guidedSolution ?? []),
      ]
    }
    if (step.id.startsWith('s.m2') && step.shot && !['s.m2Film', 's.m2Return'].includes(step.id))
      step.shot = m2Shot
    if (step.id === 's.m2Insert') {
      step.variantNote =
        '本板的 M.2_1 由处理器提供 PCIe 4.0 ×4。接口在靠后置 I/O 的一端，2280 固定点位于接口朝内存方向 80 mm 处。'
    }
    if (step.id === 's.gpuSeat') {
      step.title = '按下 Q-Release，装入顶部长 PCIe 插槽'
      step.body =
        '在 U32G1_78 内侧、DIMM 外侧找到 Q-Release 按钮。按下按钮，让顶部长槽的槽尾卡扣打开。托住卡身，对齐金手指、挡板和插槽，垂直压入直到卡扣自动扣紧。'
      step.variantNote =
        '拆卸时先断电并解除显示线、供电线与挡板螺丝。托住显卡轻轻抬起，同时按 Q-Release，再垂直取出。'
      step.sources = [...(step.sources ?? []), { id: 'z790.qrelease' }]
    }
    if (step.id === 's.storeCover') step.sources.push({ id: 'z790.socket' })
    if (step.id === 's.rearFanPlug')
      step.body = rearFanHeaderBody('在 CPU 插座左下方、M.2_1 散热片上方找到印有 CHA_FAN1 的四针座。')
    if (step.id === 's.hdmi')
      step.body = '本次装机使用独显作为主显示设备。将显示器的 HDMI 线接入显卡挡板的 HDMI 口，核对显示器输入源。'
    return [step]
  })
}

function usbLabel(text: string): string {
  return text.replaceAll('U32G1_89', 'U32G1_78').replaceAll('U32_C10', 'U32G2_C9')
}

export function withIntelPlatform(content: Content): Content {
  const c = structuredClone(content)
  const board = c.parts.find((part) => part.id === 'motherboard')!
  board.name = '华硕 TUF GAMING Z790-PLUS WIFI（DDR5）'
  board.model = 'motherboard_z790_atx'
  board.gripPoints = {
    'HANDLE_mb.m2_1.heatsink': [0.032, 0.0018, 0.00025],
    'HANDLE_mb.socket.lever': [-0.027, -0.0006, -0.055],
    'HANDLE_mb.socket.plate': [0.003, 0.00055, 0.0605],
  }
  const ssd = c.parts.find((part) => part.id === 'm2ssd')!
  ssd.gripPoints = { 'HANDLE_ssd.body': [-0.003, 0.0024, -0.065] }
  const cpu = c.parts.find((part) => part.id === 'cpu')!
  cpu.name = 'Intel Core i7-14700K'
  cpu.model = 'cpu_i7_14700k'
  const socket = c.slots.find((slot) => slot.id === 'mb.cpuSocket')!
  socket.marker = { center: [0, 0, 0], size: [0.0375, 0.045] }
  socket.rotationReason = '让处理器的金色三角对准插座三角，两个短边上的四处缺口应与定位键吻合。'
  if (c.bios) {
    c.bios.board = 'TUF GAMING Z790-PLUS WIFI'
    c.bios.cpu = cpu.name
    c.bios.integratedGraphics = true
  }
  adaptMechanics(c)
  c.steps = platformSteps(c.steps)
  for (const step of c.steps) {
    step.title = usbLabel(step.title)
    step.body = usbLabel(step.body)
  }
  for (const rule of c.postRules) {
    rule.explanation = usbLabel(rule.explanation)
    if (rule.id === 'post.cpuNotLocked' && Array.isArray(rule.repairStep)) {
      rule.repairStep = rule.repairStep.flatMap((row) =>
        row.step === 's.lockLever'
          ? [{ when: all(isSet(lever.open), not(isSet(sleeveRemoved))), step: 's.intelLeverSleeve' }, row]
          : [row],
      )
    }
    if (rule.id === 'post.displayOnBoard')
      rule.explanation =
        '本演练将独显设为主显示设备。把 HDMI 线移到显卡挡板。本处理器另带 UHD Graphics 770，主板输出受固件显示设置影响。'
  }
  intelPower(c)
  return intelReferences(c)
}
