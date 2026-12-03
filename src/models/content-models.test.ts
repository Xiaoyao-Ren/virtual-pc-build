/// <reference types="node" />
import { existsSync } from 'node:fs'
import { Box3, type Curve, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D, PerspectiveCamera, Quaternion, Raycaster, Triangle, TubeGeometry, Vector2, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { buildContent } from '../content/builds'
import { graphicsCards, powerSupplies, legacySelections } from '../content/catalog'
import { gpuSlot, pciScrew, seatFlag } from '../content/am5/flags'
import { atxHoles, boardGrips, boardScrew, caseModel, extraHoles, extraHolesUnderBoard, screwHoles, thumbScrews } from '../content/am5/case'
import { coolerModel, doAction, put, towerDesk, turns } from '../content/am5/cooler'
import { psuScrewIds, psuThumbIds } from '../content/am5/psu'
import { demoState, stateForStep } from '../engine/presets'
import { applyAction, createInitialState } from '../engine/apply'
import { evalCond } from '../engine/cond'
import { nextStep } from '../engine/guide'
import type { Action, GestureStage, Vec3 } from '../engine/types'
import { hangCableEnd, loadBuild, loadModel } from './build-fixture'
import { targetPoses } from '../engine/poses'
import { MIN_TURN_RADIUS_PX, TURN_GUIDE_RADIUS_PX } from '../interaction/turn'
import { MIN_AXIS_PX } from '../interaction/gesture'
import { m2Model } from '../content/am5/m2'
import { dimmTilt, PLATE_RESTING_BARE_DEG, PLATE_RESTING_DEG } from '../content/am5/poses'
import { handleNode } from '../engine/handles'
import { readGlbNodeNames } from './glbNodes'
import { benchCamera, benchZoom, chooseFraming, createFramingMotion, frameFor, initialOrbitTarget, MAX_POLAR, psuWorkArea, viewingRearFanMount, type PsuWorkArea, type FramingKind } from '../scene/bench-camera'
import { gripPoint, screenAxis, turnCenter, turnPivot } from '../scene/gesture-geometry'
import { createAirflowArrow } from '../scene/airflow-arrow'
import { stepGuidance } from '../scene/step-guidance'
import { activeRoute, BOARD_SURFACE_Y_M, CASE_TRAY_Y_M, outletReach, plugCableSpec, restOffset, routedCurves, setHangingPose } from '../scene/cable'
import { bindPose } from '../scene/pose-node'
import { dropRadius, findSnap } from '../scene/snap'

const benchCanvases = [[900, 700], [1136, 760], [1500, 900], [390, 844], [375, 667], [320, 300]]

const catalogBuilds = legacySelections

it.each(catalogBuilds)('$platform + $gpu + $psu 的 GLB 包含内容使用的安装位、抓取面与活动节点', async selection => {
  const { parts, slots, actions, poses, gestures } = buildContent(selection)
  const missing: string[] = []
  for (const model of new Set(parts.map(part => part.model))) {
    const owners = new Set(parts.filter(part => part.model === model).map(part => part.id))
    const stages = gestures.filter(stage => owners.has(stage.part))
    const expected = new Set([
      'PART_ROOT',
      ...parts.filter(part => part.model === model).flatMap(part => part.grips ?? []),
      ...slots.filter(slot => owners.has(slot.host)).map(slot => 'SLOT_' + slot.id),
      ...actions.filter(action => owners.has(action.host)).map(handleNode).filter(node => node !== null),
      ...stages.map(stage => stage.handle),
      ...gestures.flatMap(stage => stage.live.filter(track => owners.has(track.part ?? stage.part)).map(track => track.node)),
      ...poses.filter(pivot => owners.has(pivot.part)).map(pivot => pivot.node),
      ...parts.flatMap(part => part.tether?.route?.filter(point => owners.has(point.part)).map(point => point.node) ?? []),
    ])
    const path = `public/models/${model}.glb`
    const names = new Set(existsSync(path) ? await readGlbNodeNames(path) : [])
    for (const node of expected) {
      if (!names.has(node)) missing.push(`${model}.glb + ${node}`)
    }
  }
  expect(missing, missing.join('\n')).toEqual([])
})

it('开机交流面按实装机尾投影排列，桌面与机仓翻转时标记随翘板走', async () => {
  const [bench, chassis, psu] = await Promise.all(['bench', 'case_north', 'psu_rm850x'].map(loadModel))
  const pivot = psu.node('PIVOT_psu.rocker')
  const inlet = psu.node('SLOT_psu.ac')
  const knob = psu.node('Knurled fan control')
  const on = psu.node('HANDLE_psu.rocker.on'), off = psu.node('HANDLE_psu.rocker.off')
  for (const [end, mark] of [[on, 'On mark'], [off, 'Off mark']] as const) {
    expect(end).toBeInstanceOf(Mesh)
    expect(end.parent).toBe(pivot)
    expect(psu.node(mark).parent).toBe(end)
  }
  for (const [seat, up] of [
    [bench.node('SLOT_bench.psuDesk'), new Vector3(0, 1, 0)],
    [chassis.node('SLOT_case.psu'), new Vector3(0, 0, -1)],
  ] as const) {
    seat.add(psu.scene)
    for (const flip of [0, 1]) {
      psu.scene.rotation.y = flip * Math.PI
      seat.updateWorldMatrix(true, true)
      const normal = new Vector3(0, 1, 0).transformDirection(inlet.matrixWorld)
      expect(normal.dot(new Vector3(0, 1, 0).transformDirection(seat.matrixWorld))).toBeCloseTo(1, 6)
      const right = up.clone().cross(normal)
      const installed = flip ? -1 : 1
      expect(worldPoint(inlet).sub(worldPoint(pivot)).dot(right) * installed).toBeLessThan(-.018)
      expect(worldBox(knob).getCenter(new Vector3()).sub(worldPoint(pivot)).dot(up) * installed).toBeGreaterThan(.016)
      expect(worldPoint(psu.node('On mark')).sub(worldPoint(psu.node('Off mark'))).dot(right) * installed).toBeLessThan(-.006)
      for (const [end, sign] of [['offDeg', 1], ['onDeg', -1]] as const) {
        pivot.rotation.z = MathUtils.degToRad(pivot.userData[end])
        seat.updateWorldMatrix(true, true)
        expect(worldPoint(on).sub(worldPoint(off)).dot(normal) * sign).toBeGreaterThan(.0006)
      }
    }
  }
})

it('开机键、指示灯可独立活动，HDMI 槽跟随显卡落座', async () => {
  const [chassis, board, gpu] = await Promise.all(['case_north', 'motherboard_am5_atx', 'gpu_dual5060ti'].map(loadModel))
  const button = chassis.node('HANDLE_case.powerButton')
  expect(button).toBeInstanceOf(Mesh)
  expect(button.parent).toBe(chassis.node('PIVOT_case.powerButton'))
  expect(chassis.node('LED_case.power')).toBeInstanceOf(Mesh)
  const window = chassis.node('LED_case.power')
  expect(window.userData.certainty).toBe('hint')
  const windowRest = worldPoint(window), buttonRest = worldPoint(button)
  const io = chassis.node('Top I-O module')
  // The front-facing North has the glass on the left. The light continues past USB-C.
  const strip = worldBox(window), bezels = worldBox(chassis.node('Top I-O module.Folded steel'))
  expect(buttonRest.y).toBeCloseTo(.172, 5)
  expect(strip.max.y).toBeLessThan(bezels.min.y)
  expect(strip.getSize(new Vector3()).y).toBeGreaterThan(.025)
  expect(strip.getSize(new Vector3()).x).toBeLessThan(.002)
  expect(windowRest.x).toBeCloseTo(buttonRest.x, 5)

  // The headset mark has two ear cups and an open centre. The microphone has a solid capsule.
  function audioMark(height: number, across: number) {
    const origin = io.localToWorld(new Vector3(.4057, -.010, (across - height) / 1000))
    return new Raycaster(origin, new Vector3(0, 0, 1), 0, .0101)
      .intersectObject(chassis.node('Top I-O module.Folded steel')).length > 0
  }
  expect([audioMark(150, -1.5), audioMark(150, 0), audioMark(150, 1.5)]).toEqual([true, false, true])
  expect(audioMark(135, 0)).toBe(true)
  const press = button.parent!
  press.translateY(press.userData.travelMm / 1000)
  expect(worldPoint(button).sub(buttonRest).toArray()).toEqual([0, 0, .0011].map(n => expect.closeTo(n, 6)))
  expect(worldPoint(window)).toEqual(windowRest)
  const lights = ['CPU', 'DRAM', 'VGA', 'BOOT'].map(id => board.node('LED_mb.qled.' + id) as Mesh)
  for (const [i, light] of lights.entries()) {
    expect(light).toBeInstanceOf(Mesh)
    const material = light.material as MeshStandardMaterial
    expect(material.emissive.getHex()).toBe(0)
    expect(material.userData.litColor).toBe(['#ff3024', '#ffc600', '#ffffff', '#baff32'][i])
    if (i) expect(worldPoint(light).z).toBeGreaterThan(worldPoint(lights[i - 1]).z)
  }
  expect(new Set(lights.map(light => light.material)).size).toBe(4)
  const slot = gpu.node('SLOT_gpu.hdmi')
  expect(slot.parent).toBe(gpu.node('PIVOT_gpu.seat'))
  for (const port of [slot, board.node('SLOT_mb.hdmi')]) {
    expect(new Vector3(0, 1, 0).transformDirection(port.matrixWorld).x).toBeCloseTo(-1, 6)
  }
})

it('三份交付 GLB 的四个叶轮都有有限的局部单位转轴，方向与扇面一致', async () => {
  const [fan, rear, chassis] = await Promise.all(['fan_tlc12c', 'fan_aspect12', 'case_north'].map(loadModel))
  for (const [model, name, axis] of [
    [fan, 'fan', new Vector3(1, 0, 0)], [rear, 'rearFan', new Vector3(0, 0, 1)],
    [chassis, 'case.frontFanUpper', new Vector3(-1, 0, 0)],
    [chassis, 'case.frontFanLower', new Vector3(-1, 0, 0)],
  ] as const) {
    const rotor = model.node('PIVOT_' + name + '.rotor')
    expect(rotor).toBeDefined()
    const localAxis = rotor.userData.axis
    expect(Array.isArray(localAxis)).toBe(true)
    expect(localAxis).toHaveLength(3)
    expect(localAxis.every(Number.isFinite)).toBe(true)
    expect(new Vector3(...localAxis).lengthSq()).toBeCloseTo(1, 6)
    expect(rotor.children.some(n => n instanceof Mesh)).toBe(true)
    const rotorAxis = new Vector3(...localAxis).transformDirection(rotor.matrixWorld)
    expect(rotorAxis.dot(axis)).toBeCloseTo(1, 6)
    const size = worldBox(rotor).getSize(new Vector3())
    expect(size.length()).toBeGreaterThan(.15)
    expect(Math.abs(size.dot(axis))).toBeLessThan(.026)
  }
})

it('开机外设挂在桌面定位点，屏面铺满单张 UV，两只插头线尾均在接合面外', async () => {
  const [bench, outlet, monitor, ac, hdmi] = await Promise.all(
    ['bench', 'ac_outlet', 'monitor', 'ac_plug_c13', 'hdmi_plug'].map(loadModel))
  bench.node('ANCHOR_monitor').add(monitor.scene)
  bench.node('ANCHOR_outlet').add(outlet.scene)
  bench.scene.updateMatrixWorld(true)
  const screen = monitor.node('SCREEN_monitor') as Mesh
  expect(screen).toBeInstanceOf(Mesh)
  expect(worldBox(screen).getCenter(new Vector3()).distanceTo(new Vector3(.29, .30, -.38))).toBeLessThan(.015)
  const uv = screen.geometry.getAttribute('uv'), vertices = screen.geometry.getAttribute('position')
  expect(uv.count).toBe(4)
  expect(new Set(Array.from({ length: 4 }, (_, i) => [uv.getX(i), uv.getY(i)].join(','))))
    .toEqual(new Set(['0,0', '1,0', '0,1', '1,1']))
  const normal = new Vector3().fromBufferAttribute(screen.geometry.getAttribute('normal'), 0)
  const first = new Vector3().fromBufferAttribute(vertices, 0)
  for (let i = 1; i < vertices.count; i++) {
    expect(new Vector3().fromBufferAttribute(vertices, i).sub(first).dot(normal)).toBeCloseTo(0, 6)
  }
  for (let i = 0; i < vertices.count; i++) {
    expect(uv.getX(i)).toBe(vertices.getX(i) > 0 ? 1 : 0)
    expect(uv.getY(i)).toBe(vertices.getY(i) > 0 ? 0 : 1)
  }
  const behind = worldPoint(monitor.node('CABLE_monitor.hdmi')).sub(worldBox(screen).getCenter(new Vector3()))
  expect(behind.dot(normal.transformDirection(screen.matrixWorld))).toBeLessThan(-.01)
  expect(worldPoint(outlet.node('CABLE_outlet.out')).distanceTo(new Vector3(-.94, .02, -.48))).toBeLessThan(.07)
  for (const plug of [ac, hdmi]) {
    expect(plug.node('HANDLE_plug.body')).toBeInstanceOf(Mesh)
    expect(worldBox(plug.scene).min.y).toBeLessThan(-.004)
    expect(worldPoint(plug.node('CABLE_plug.out')).y).toBeGreaterThan(.015)
  }
})

it('preserves the original tower desk frame on the bench and the board mounting datum', async () => {
  const [bench, board] = await Promise.all(['bench', 'motherboard_am5_atx'].map(loadModel))
  // Captured from the released motherboard GLB at f852c9e, before re-export.
  const previous = [
    -1.3435885648505064e-7, 4.3711397083446137e-8, -1.0000001343588565, 0,
    -4.3711397083446137e-8, -1.000000268717713, -4.3711397083446137e-8, 0,
    -1.0000001343588565, 4.3711397083446137e-8, -1.3435885648505064e-7, 0,
    -0.08500000089406967, 0.1477999985218048, -0.23499999940395355, 1,
  ]
  const frame = bench.node('SLOT_mb.cooler.towerDesk').matrixWorld.elements
  previous.forEach((value, i) => expect(Math.abs(frame[i] - value)).toBeLessThanOrEqual(1e-6))
  expect(board.node('SLOT_mb.cooler.towerDesk')).toBeUndefined()
  expect(bench.node('SLOT_desk.board').matrixWorld.elements).toEqual(new Group().matrix.elements)
})

it('hits both transparent 4 mm PCB edge grips without overlapping another handle', async () => {
  const { scene, node } = await loadModel('motherboard_am5_atx')
  for (const side of ['W', 'E']) {
    const grip = node('HANDLE_mb.grip' + side)
    expect(grip).toBeInstanceOf(Mesh)
    const material: MeshStandardMaterial = (grip as Mesh).material as MeshStandardMaterial
    expect(material.opacity).toBe(0)
    expect(material.transparent || material.alphaTest > 0).toBe(true)
    const bounds = new Box3().setFromObject(grip, true)
    const size = bounds.getSize(new Vector3())
    expect(size.x).toBeCloseTo(0.004, 6)
    expect(size.y).toBeCloseTo(0.0016, 6)
    const center = bounds.getCenter(new Vector3())
    const ray = new Raycaster(center.clone().setY(0.4), new Vector3(0, -1, 0))
    expect(ray.intersectObject(scene)[0]?.object).toBe(grip)
    scene.traverse(n => {
      if (n === grip || !n.userData.name?.startsWith('HANDLE_')) return
      const b = new Box3().setFromObject(n, true)
      expect(b.max.x <= bounds.min.x || b.min.x >= bounds.max.x ||
        b.max.z <= bounds.min.z || b.min.z >= bounds.max.z, n.userData.name).toBe(true)
    })
  }
})

it('keeps both parked hooks, the M.2 cover and the tower desk frame on the bench as the board moves', async () => {
  const [bench, board] = await Promise.all(['bench', 'motherboard_am5_atx'].map(loadModel))
  const socket = bench.node('SLOT_desk.board')
  socket.add(board.scene)
  bench.scene.updateMatrixWorld(true)
  const home = { root: board.node('PART_ROOT'), homeWorld: socket.matrixWorld.clone() }
  const parked = [
    { node: board.node('PIVOT_mb.cooler.hookN'), pose: coolerModel.desk.N },
    { node: board.node('PIVOT_mb.cooler.hookS'), pose: coolerModel.desk.S },
    { node: board.node('PIVOT_mb.m2_1.heatsink'), pose: m2Model.desk },
  ].map(({ node, pose }) => {
    const binding = bindPose(node, home)
    expect(pose.anchor).toBe('home')
    binding.setTarget(pose, true)
    node.updateWorldMatrix(true, false)
    return { node, binding, before: node.matrixWorld.clone() }
  })
  const towerDesk = bench.node('SLOT_mb.cooler.towerDesk'), towerBefore = towerDesk.matrixWorld.clone()
  board.scene.position.set(0.38, 0.07, -0.02)
  board.scene.rotation.z = 8 * Math.PI / 180
  for (const { node, binding, before } of parked) {
    binding.refresh()
    node.updateWorldMatrix(true, false)
    node.matrixWorld.elements.forEach((value, i) => expect(Math.abs(value - before.elements[i])).toBeLessThan(1e-6))
  }
  bench.scene.updateMatrixWorld(true)
  expect(towerDesk.matrixWorld).toEqual(towerBefore)
})

it('收起保护盖后，射线能穿过金属载板的窗口到达 CPU 接合面', async () => {
  const { scene, node } = await loadModel('motherboard_am5_atx')
  const slot = node('SLOT_mb.cpuSocket')
  const seat = slot.getWorldPosition(new Vector3())
  const ray = new Raycaster(seat.clone().add(new Vector3(0, 0.03, 0)), new Vector3(0, -1, 0))
  const cover = handleNode(am5Content.actions.find(action => action.id === 'mb.socket.storeCover')!)
  // Test at rest with the cover stored, so both the plate and socket frame must be open-centred.
  const hits = ray.intersectObject(scene).filter(hit => hit.object.userData.name !== cover)
  expect(hits[0].point.y).toBeLessThanOrEqual(seat.y + 1e-6)
  expect(hits[0].point.y).toBeGreaterThan(seat.y - 0.001)
})

it('载板接触角与导出值一致，压杆的外拨轴带动抬杆轴和把手', async () => {
  const { node } = await loadModel('motherboard_am5_atx')
  const { restingDeg, restingBareDeg } = node('PIVOT_mb.socket.plateOpen').userData
  expect(restingDeg).toBeLessThan(0)
  expect(Math.abs(restingDeg - PLATE_RESTING_DEG)).toBeLessThanOrEqual(0.5)
  expect(restingBareDeg).toBeGreaterThan(-0.5)
  expect(restingBareDeg).toBeLessThanOrEqual(0)
  expect(Math.abs(restingBareDeg)).toBeLessThan(Math.abs(restingDeg))
  expect(Math.abs(restingBareDeg - PLATE_RESTING_BARE_DEG)).toBeLessThan(0.5)
  expect(node('HANDLE_mb.socket.lever').parent).toBe(node('PIVOT_mb.socket.leverOpen'))
  expect(node('PIVOT_mb.socket.leverOpen').parent).toBe(node('PIVOT_mb.socket.leverUnhook'))
  for (const slot of am5Content.slots.filter(slot => slot.kind === 'dimm')) {
    const pivot = node('PIVOT_' + slot.id + '.latchOpen')
    expect(node('SLOT_' + slot.id).worldToLocal(pivot.getWorldPosition(new Vector3())).x).toBeGreaterThan(0)
  }
})

it('压平载板时，两侧金属压边均高于就位 CPU 的 IHS 凸缘', async () => {
  const [board, cpu] = await Promise.all([loadModel('motherboard_am5_atx'), loadModel('cpu_am5')])
  const slot = board.node('SLOT_mb.cpuSocket')
  slot.add(cpu.scene)
  board.scene.updateMatrixWorld(true)
  // Both retaining ears overlap the flange at x = ±18.5 mm along the package centreline.
  for (const x of [-0.0185, 0.0185]) {
    const below = slot.localToWorld(new Vector3(x, 0, 0))
    const above = slot.localToWorld(new Vector3(x, 0.01, 0))
    const [underside] = new Raycaster(below, new Vector3(0, 1, 0)).intersectObject(board.node('HANDLE_mb.socket.plate'))
    const [flange] = new Raycaster(above, new Vector3(0, -1, 0)).intersectObject(cpu.node('IHS flange'))
    expect(underside.point.y).toBeGreaterThan(flange.point.y)
  }
})

it('内存绕到底的一端转动，另一端升高 4 mm；两端均松时整体抬起', async () => {
  const { node } = await loadModel('dimm_ddr5')
  const body = node('HANDLE_dimm.body')
  const lift = node('PIVOT_dimm.lift')
  // At each third the frontmost surface must be hittable through the body handle.
  for (const x of [-0.05, 0, 0.05]) {
    const ray = new Raycaster(new Vector3(x, 0.02, 0.02), new Vector3(0, 0, -1))
    const visible = ray.intersectObject(node('PART_ROOT'))[0]
    expect(visible).toBeDefined()
    expect(ray.intersectObject(body)[0]?.object).toBe(visible.object)
  }
  const half = 0.13335 / 2
  const endPoint = (x: number) => body.localToWorld(new Vector3(x, 0, 0))
  for (const end of ['a', 'b'] as const) {
    const x = end === 'a' ? half : -half
    const pivot = node('PIVOT_dimm.tilt' + end.toUpperCase())
    expect(pivot.getWorldPosition(new Vector3()).distanceTo(new Vector3(x, 0, 0))).toBeLessThan(1e-7)
    pivot.rotation.z = dimmTilt[end].rot![0].deg * Math.PI / 180
    expect(endPoint(x).distanceTo(new Vector3(x, 0, 0))).toBeLessThan(1e-7)
    expect(endPoint(-x).y).toBeCloseTo(0.004, 7)
    pivot.rotation.z = 0
  }
  lift.position.y += 0.004
  expect(endPoint(half).y).toBeCloseTo(0.004, 7)
  expect(endPoint(-half).y).toBeCloseTo(0.004, 7)
})

it('M.2_1 的转轴、螺丝、保护膜、固态和橡胶垫保留安装层级与姿态参数', async () => {
  const [board, ssd, pad] = await Promise.all([
    loadModel('motherboard_am5_atx'), loadModel('ssd_m2_2280'), loadModel('m2_rubber_pad'),
  ])
  const cover = board.node('PIVOT_mb.m2_1.heatsink')
  expect(cover.position.length()).toBeLessThan(1e-7)
  expect(cover.quaternion.w).toBeCloseTo(1)
  expect(cover.userData.desk.pos).toHaveLength(3)
  for (const id of ['latch', 'heatsink', 'screwA', 'screwB', 'film']) {
    const pivot = board.node('PIVOT_mb.m2_1.' + id)
    const handle = board.node('HANDLE_mb.m2_1.' + id)
    expect(handle.parent).toBe(pivot)
    if (['screwA', 'screwB', 'film'].includes(id)) expect(pivot.parent).toBe(cover)
    if (id.startsWith('screw')) {
      expect(pivot.userData.turns).toBe(3)
      expect(pivot.userData.pitchMm).toBeGreaterThan(0)
      const axis = new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld)
      expect(axis.y).toBeCloseTo(1)
    }
  }
  expect(board.node('SLOT_mb.m2_1.pad')).toBeDefined()
  expect(pad.node('HANDLE_pad.body').parent).toBe(pad.node('PART_ROOT'))
  const tilt = ssd.node('PIVOT_ssd.tilt'), slide = ssd.node('PIVOT_ssd.slide')
  expect(tilt.parent).toBe(ssd.node('PART_ROOT'))
  expect(slide.parent).toBe(tilt)
  expect(ssd.node('HANDLE_ssd.body').parent).toBe(slide)
  expect(tilt.userData.insertDeg).toBeGreaterThanOrEqual(15)
  expect(tilt.userData.insertDeg).toBeLessThanOrEqual(30)
  expect(slide.userData.mouthMm).toBeGreaterThan(0)
  const tail = new Vector3(0, 0, 0.08)
  const flat = slide.localToWorld(tail.clone())
  tilt.rotateX(tilt.userData.insertDeg * Math.PI / 180)
  const raised = slide.localToWorld(tail.clone())
  expect(raised.y - flat.y).toBeCloseTo(0.08 * Math.sin(tilt.userData.insertDeg * Math.PI / 180), 6)
  board.node('SLOT_mb.m2_1').add(ssd.scene)
  board.scene.updateMatrixWorld(true)
  const housing = board.node('M.2_1 housing')
  const edge = () => slide.getWorldPosition(new Vector3())
  const inHousing = (point: Vector3) => new Raycaster(point.clone().setY(0.03), new Vector3(0, -1, 0))
    .intersectObject(housing).length > 0
  const inserted = edge()
  expect(inHousing(inserted)).toBe(true)
  slide.position.z += slide.userData.mouthMm / 1000
  const withdrawn = edge()
  expect(withdrawn.distanceTo(inserted)).toBeCloseTo(slide.userData.mouthMm / 1000, 7)
  // M.2_1 opens towards board −X. A positive slide must move the gold edge out of the housing.
  expect(withdrawn.x).toBeLessThan(inserted.x)
  expect(withdrawn.y).toBeGreaterThan(inserted.y)
  expect(inHousing(withdrawn)).toBe(false)
})

it('落座时金手指在槽腔内，闭合卡扣压在盘尾缺口边，打开后让开', async () => {
  const [board, ssd] = await Promise.all([loadModel('motherboard_am5_atx'), loadModel('ssd_m2_2280')])
  const slot = board.node('SLOT_mb.m2_1')
  slot.add(ssd.scene)
  board.scene.updateMatrixWorld(true)
  const at = (x: number, z: number) => slot.localToWorld(new Vector3(x, 0.03, z))
  const down = new Vector3(0, -1, 0)
  const datum = slot.getWorldPosition(new Vector3())
  expect(datum.x).toBeCloseTo(0.031, 4)
  expect(datum.z).toBeCloseTo(0.0085, 4)
  const housing = board.node('M.2_1 housing')
  const fingers = ssd.node('Gold fingers')
  // Probe the actual plated tongue in both banks, with the housing above and below it.
  for (const x of [-0.00825, 0.00825]) {
    const ray = new Raycaster(at(x, -0.001), down)
    const contact = ray.intersectObject(fingers)[0]
    expect(contact).toBeDefined()
    expect(ray.intersectObject(housing)[0].point.y).toBeGreaterThan(contact.point.y)
    const below = contact.point.clone().addScaledVector(down, 0.00085)
    expect(new Raycaster(below, down).intersectObject(housing).length).toBeGreaterThan(0)
  }
  const latch = board.node('PIVOT_mb.m2_1.latch')
  // Just inside the plated rim, outside the 1.75 mm radius cutout on the slot side.
  const rim = new Raycaster(at(0.001, -0.0778), down)
  const body = rim.intersectObject(ssd.node('HANDLE_ssd.body'))[0]
  expect(body).toBeDefined()
  expect(rim.intersectObject(latch)[0].point.y).toBeGreaterThan(body.point.y)
  expect(latch.userData.openDeg).toBeGreaterThan(0)
  latch.rotateY(latch.userData.openDeg * Math.PI / 180)
  board.scene.updateMatrixWorld(true)
  expect(rim.intersectObject(latch)).toHaveLength(0)
})

function placeCoverOnDesk(board: Awaited<ReturnType<typeof loadModel>>) {
  const cover = board.node('PIVOT_mb.m2_1.heatsink')
  bindPose(cover).setTarget(m2Model.desk, true)
  for (const id of ['screwA', 'screwB']) {
    const screw = board.node('PIVOT_mb.m2_1.' + id)
    const { turns, pitchMm } = screw.userData
    bindPose(screw).setTarget({ pos: [0, turns * pitchMm / 1000, 0], rot: [{ axis: 'y', deg: turns * 360 }] }, true)
  }
  board.scene.updateMatrixWorld(true)
  return cover
}

it('附加橡胶叠在默认橡胶上，翻到桌面后能抓到膜角，剥膜后能碰到导热垫', async () => {
  const [board, pad] = await Promise.all([loadModel('motherboard_am5_atx'), loadModel('m2_rubber_pad')])
  const padSlot = board.node('SLOT_mb.m2_1.pad')
  const seat = padSlot.getWorldPosition(new Vector3())
  const down = new Vector3(0, -1, 0)
  const ray = new Raycaster(seat.clone().add(new Vector3(0, 0.001, 0)), down)
  expect(ray.intersectObject(board.scene)[0].point.y).toBeCloseTo(seat.y, 6)
  padSlot.add(pad.scene)
  board.scene.updateMatrixWorld(true)
  const top = new Raycaster(seat.clone().add(new Vector3(0, 0.003, 0)), down).intersectObject(pad.scene)[0].point.y
  expect(board.node('SLOT_mb.m2_1').getWorldPosition(new Vector3()).y - top).toBeCloseTo(0, 4)

  const boardBounds = new Box3().setFromObject(board.scene, true)
  const cover = placeCoverOnDesk(board)
  expect(new Box3().setFromObject(cover, true).max.z).toBeLessThan(boardBounds.min.z)
  const film = board.node('HANDLE_mb.m2_1.film')
  const feet = ['screwA', 'screwB', 'heatsink'].map(id => board.node('HANDLE_mb.m2_1.' + id))
  const floor = -0.0002
  const contacts = new Map<Object3D, Vector3>()
  cover.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return
    const vertices = mesh.geometry.getAttribute('position')
    const vertex = new Vector3(), lowest = new Vector3(0, Infinity, 0)
    for (let i = 0; i < vertices.count; i++) {
      mesh.localToWorld(vertex.fromBufferAttribute(vertices, i))
      if (vertex.y < lowest.y) lowest.copy(vertex)
    }
    expect(lowest.y, mesh.name).toBeGreaterThanOrEqual(floor - 1e-8)
    if (feet.includes(mesh)) {
      expect(lowest.y, mesh.name).toBeCloseTo(floor, 8)
      contacts.set(mesh, lowest.setY(floor))
    }
  })
  const [a, b, c] = feet.map(foot => contacts.get(foot)!)
  const support = new Triangle(a, b, c)
  // Volume-weighted estimate in cover coordinates (aluminium plate, steel screws and soft layers).
  const gravity = cover.localToWorld(new Vector3(-0.001400, 0.001550, 0.000111)).setY(floor)
  expect(support.getArea()).toBeGreaterThan(0.0004)
  expect(support.containsPoint(gravity)).toBe(true)
  const above = (x: number, z: number) => cover.localToWorld(new Vector3(x, -0.02, z))
  expect(new Raycaster(above(-0.040, -0.011), down).intersectObject(board.scene)[0].object).toBe(film)
  const inward = new Vector3(0, 1, 0).transformDirection(cover.matrixWorld)
  const center = new Raycaster(above(-0.008, 0), inward)
  const [liner] = center.intersectObject(board.scene)
  expect(liner.object).toBe(film)
  const padHit = center.intersectObject(cover).find(hit => hit.object !== film)!
  expect(padHit.object.userData.name).toContain('Thermal compound')
  const metal = center.intersectObject(board.node('HANDLE_mb.m2_1.heatsink'))[0]
  expect(metal.distance - padHit.distance).toBeCloseTo(0.00125, 7)
})

it('桌面上的整片散热片在宽窄默认视野内，能抓到膜角并朝螺柱拖回', async () => {
  const [board, cpu, ram] = await Promise.all(['motherboard_am5_atx', 'cpu_am5', 'dimm_ddr5'].map(loadModel))
  board.node('SLOT_mb.cpuSocket').add(cpu.scene)
  board.node('SLOT_mb.dimm.A2').add(ram.scene)
  board.node('SLOT_mb.dimm.B2').add(ram.scene.clone(true))
  const seat = board.node('PIVOT_mb.m2_1.heatsink').getWorldPosition(new Vector3())
  const cover = placeCoverOnDesk(board)
  const bounds = new Box3().setFromObject(cover, true)
  const film = board.node('HANDLE_mb.m2_1.film'), metal = board.node('HANDLE_mb.m2_1.heatsink')
  const hit = (eye: Vector3, local: Vector3) => new Raycaster(eye, cover.localToWorld(local).sub(eye).normalize()).intersectObject(board.scene)[0]
  const peel = am5Content.gestures.find(s => s.id === 'm2.film.peel')!
  const back = am5Content.gestures.find(s => s.id === 'm2.heatsink.return')!
  const toSeat = seat.sub(cover.getWorldPosition(new Vector3())).normalize()
  expect(new Vector3(...back.axis).transformDirection(metal.matrixWorld).dot(toSeat)).toBeGreaterThan(0.999)
  for (const [width, height] of benchCanvases) {
    const camera = framedCamera(width, height, false)
    expect(hit(camera.position, new Vector3(-0.040, -0.0013, -0.011))?.object).toBe(film)
    expect(hit(camera.position, new Vector3(0.038, 0, 0))?.object).toBe(metal)
    // Project all eight corners of the world-space bounds, including both loose screws and the liner tab.
    const ndc = bounds.clone().applyMatrix4(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse))
    const size = width + '×' + height
    expect(ndc.min.toArray().every(n => n >= -1), size + ' min ' + ndc.min.toArray()).toBe(true)
    expect(ndc.max.toArray().every(n => n <= 1), size + ' max ' + ndc.max.toArray()).toBe(true)
    const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
    for (const [stage, handle] of [[peel, film], [back, metal]] as const) {
      expect(screenAxis(stage, handle, gripPoint(handle), camera, canvas), size + ' ' + stage.id).not.toBeNull()
    }
  }
})

it('揭膜后检查导热垫至 SSD 两个贴纸区域的模型余隙', async () => {
  const [board, ssd] = await Promise.all([loadModel('motherboard_am5_atx'), loadModel('ssd_m2_2280')])
  const slot = board.node('SLOT_mb.m2_1')
  slot.add(ssd.scene)
  board.scene.updateMatrixWorld(true)
  const thermalPad = board.node('PIVOT_mb.m2_1.heatsink.Thermal compound')
  for (const x of [-0.004, 0.004]) {
    const base = slot.localToWorld(new Vector3(x, 0, -0.04))
    const fromAbove = new Raycaster(base.clone().setY(0.03), new Vector3(0, -1, 0))
    const label = fromAbove.intersectObject(ssd.scene)[0]
    const underside = new Raycaster(base, new Vector3(0, 1, 0)).intersectObject(thermalPad)[0]
    const gap = underside.point.y - label.point.y
    expect(gap).toBeGreaterThanOrEqual(-1e-8)
    expect(gap).toBeLessThanOrEqual(0.00007001)
  }
})

it('M.2 内容使用导出的装配姿态，每个转圈把手最近的转轴与实时轨道一致', async () => {
  const [board, ssd] = await Promise.all([loadModel('motherboard_am5_atx'), loadModel('ssd_m2_2280')])
  expect(m2Model.desk).toEqual({ ...board.node('PIVOT_mb.m2_1.heatsink').userData.desk, anchor: 'home' })
  expect(board.node('PIVOT_mb.m2_1.latch').userData.openDeg).toBe(m2Model.openDeg)
  expect(ssd.node('PIVOT_ssd.tilt').userData.insertDeg).toBe(m2Model.insertDeg)
  expect(ssd.node('PIVOT_ssd.slide').userData.mouthMm).toBe(m2Model.mouthMm)
  for (const id of ['A', 'B']) {
    expect(board.node('PIVOT_mb.m2_1.screw' + id).userData).toMatchObject({ pitchMm: m2Model.pitchMm, turns: m2Model.turns })
  }
  for (const part of am5Content.parts) {
    const stages = am5Content.gestures.filter(s => s.part === part.id && s.turn)
    if (!stages.length) continue
    const model = part.model === 'motherboard_am5_atx' ? board : await loadModel(part.model)
    for (const stage of stages) {
      const handle = model.node(stage.handle)
      const nearest = turnPivot(handle)
      expect(nearest, stage.id).not.toBe(handle)
      if (stage.action) expect(nearest.userData.name, stage.id).toBe(stage.live[0].node)
      else expect(stage.live, stage.id).toEqual([]) // An end-stop hint leaves the screw at rest.
    }
  }
})

it('AM5 散热安装孔、左右支架、螺丝与风扇接口共用实际装配基准', async () => {
  const board = await loadModel('motherboard_am5_atx')
  const position = (name: string) => board.node(name).getWorldPosition(new Vector3())
  const posts = await loadModel('cooler_spacers')
  board.node('SLOT_mb.cooler.spacers').add(posts.scene)
  board.scene.updateMatrixWorld(true)
  const spacer = position('SLOT_mb.cooler.spacers')
  const socket = position('SLOT_mb.cpuSocket')
  // Four disjoint cylinders share one exported mesh. Partition its world-space
  // vertices by quadrant and measure each cylinder independently of the screw axes.
  const postBounds = new Map<string, Box3>()
  posts.scene.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return
    const vertices = mesh.geometry.getAttribute('position')
    const world = new Vector3()
    for (let i = 0; i < vertices.count; i++) {
      mesh.localToWorld(world.fromBufferAttribute(vertices, i))
      const key = (world.x > spacer.x ? 'E' : 'W') + (world.z < spacer.z ? 'N' : 'S')
      if (!postBounds.has(key)) postBounds.set(key, new Box3())
      postBounds.get(key)!.expandByPoint(world)
    }
  })
  expect(postBounds.size).toBe(4)
  for (const [side, x] of [['E', 27], ['W', -27]] as const) {
    const slot = board.node('SLOT_mb.cooler.bracket' + side)
    const bracket = await loadModel('cooler_bracket')
    slot.add(bracket.scene)
    for (const [end, z] of [['N', -45], ['S', 45]] as const) {
      const center = postBounds.get(side + end)!.getCenter(new Vector3()).sub(socket).multiplyScalar(1000)
      expect(Math.abs(center.x - x)).toBeLessThanOrEqual(.5)
      expect(Math.abs(center.z - z)).toBeLessThanOrEqual(.5)
      const origin = spacer.clone().add(new Vector3(x / 1000, .02, z / 1000))
      const ray = new Raycaster(origin, new Vector3(0, -1, 0))
      expect(ray.intersectObject(posts.scene)).toHaveLength(0)
      ray.ray.origin.x += .0036
      expect(ray.intersectObject(posts.scene)[0].point.y).toBeCloseTo(spacer.y + .0085, 6)
      const hook = 'mb.cooler.hook' + end
      const pivot = board.node('PIVOT_' + hook)
      expect(board.node('HANDLE_' + hook).parent).toBe(pivot)
      const screw = board.node('PIVOT_' + hook + '.screw' + side)
      expect(screw.parent).toBe(pivot)
      expect(board.node('HANDLE_' + hook + '.screw' + side).parent).toBe(screw)
      const localEnd = side === 'E' ? end : end === 'N' ? 'S' : 'N'
      const fixing = bracket.node('PIVOT_bracket.screw' + localEnd)
      expect(bracket.node('HANDLE_bracket.screw' + localEnd).parent).toBe(fixing)
      for (const p of [fixing, screw]) {
        const offset = p.getWorldPosition(new Vector3()).sub(spacer).multiplyScalar(1000)
        expect(Math.abs(offset.x - x)).toBeLessThan(0.25)
        expect(Math.abs(offset.z - z)).toBeLessThan(0.25)
        expect(p.userData.turns).toBe(2)
        expect(p.userData.pitchMm).toBeCloseTo(25.4 / 32, 6)
        expect(new Vector3(0, 1, 0).transformDirection(p.matrixWorld).y).toBeCloseTo(1)
      }
    }
  }
  for (const [header, x, row] of [['CPU_FAN', 172, 18], ['CPU_OPT', 172, 26], ['AIO_PUMP', 179, 4]] as const) {
    const p = position('SLOT_mb.fan.' + header)
    expect(p.x * 1000).toBeCloseTo(x - 122, 2)
    expect(p.z * 1000).toBeCloseTo(row - 152.5, 2)
  }
})

it('塔底接触面与 CPU 顶盖在中心及四角贴合，安装把手与出线点都保留', async () => {
  const [board, cpu, tower, fan] = await Promise.all(
    ['motherboard_am5_atx', 'cpu_am5', 'cooler_ba120se', 'fan_tlc12c'].map(loadModel))
  board.node('SLOT_mb.cpuSocket').add(cpu.scene)
  const seat = board.node('SLOT_mb.cooler.tower')
  seat.add(tower.scene)
  const tilt = tower.node('PIVOT_cooler.tilt')
  expect(tilt.parent).toBe(tower.node('PART_ROOT'))
  expect(tower.node('HANDLE_cooler.body').parent).toBe(tilt)
  expect(tilt.userData.tiltDegPerTurn).toBeGreaterThan(0)
  for (const id of ['film', 'springE', 'springW']) {
    const pivot = tower.node('PIVOT_cooler.' + id)
    expect(tower.node('HANDLE_cooler.' + id).parent).toBe(pivot)
    if (id !== 'film') {
      expect(pivot.userData.turns).toBe(4)
      expect(pivot.userData.pitchMm).toBeGreaterThan(0)
    }
  }
  tower.node('SLOT_cooler.fan').add(fan.scene)
  board.scene.updateMatrixWorld(true)
  for (const end of ['E', 'W']) {
    const p = fan.node('PIVOT_fan.clip' + end)
    expect(fan.node('HANDLE_fan.clip' + end).parent).toBe(p)
    expect(Math.abs(p.userData.closedDeg)).toBeGreaterThan(0)
  }
  const fanBounds = new Box3().setFromObject(fan.node('HANDLE_fan.body'), true).getSize(new Vector3())
  expect(fanBounds.x).toBeCloseTo(.025, 5)
  expect(fanBounds.z).toBeCloseTo(.120, 5)
  expect(fan.node('CABLE_fan.out')).toBeDefined()
  expect(fan.node('HANDLE_fan.body').parent).toBe(fan.node('PART_ROOT'))
  for (const id of ['stroke1', 'stroke2', 'used']) expect(cpu.node('PIVOT_cpu.paste.' + id).children.length).toBeGreaterThan(0)
  for (const [file, id] of [['cooler_spacers', 'spacers'], ['cooler_bracket', 'bracket'],
    ['paste_tube', 'paste'], ['fan_plug_4pin', 'plug']]) {
    const model = await loadModel(file)
    expect(model.node('HANDLE_' + id + '.body').parent).toBe(model.node('PART_ROOT'))
    if (id === 'plug') expect(model.node('CABLE_plug.out')).toBeDefined()
  }
  for (const [x, z] of [[0, 0], [-9, -11], [9, -11], [-9, 11], [9, 11]]) {
    const p = seat.localToWorld(new Vector3(x / 1000, 0, z / 1000))
    const top = new Raycaster(p.clone().add(new Vector3(0, .002, 0)), new Vector3(0, -1, 0))
      .intersectObject(cpu.node('Integrated heat spreader'))[0]
    const base = new Raycaster(p.clone().sub(new Vector3(0, .002, 0)), new Vector3(0, 1, 0))
      .intersectObject(tower.node('Direct contact lands'))[0]
    expect(base.point.y - top.point.y).toBeCloseTo(0, 6)
  }
})

function framedCamera(width: number, height: number, towerOut: boolean, kind: FramingKind = 'board', trayOrigin?: Vec3, glassMounted = false, psuArea?: PsuWorkArea, rearFanMount = false) {
  const camera = new PerspectiveCamera(benchCamera.fov, width / height, benchCamera.near, benchCamera.far)
  const target = new Vector3(...initialOrbitTarget(width, height))
  camera.position.set(...benchCamera.position)
  camera.lookAt(target)
  camera.zoom = benchZoom(height)
  camera.updateProjectionMatrix()
  const motion = createFramingMotion(camera, target)
  const frame = frameFor(kind, width, height, { towerOut, boardOrigin: trayOrigin ?? [0, 0, 0], boardInCase: !!trayOrigin, glassMounted, psuArea, rearFanMount })
  motion.retarget(frame.target, frame.fov, 0, frame.distance, frame.polarOffset, frame.azimuthOffset, frame.alignment)
  motion.advance(Infinity) // Projection checks use the settled framing.
  camera.lookAt(target)
  camera.updateMatrixWorld()
  return camera
}

function expectInFrame(box: Box3, camera: PerspectiveCamera, label: string) {
  const ndc = box.clone().applyMatrix4(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse))
  expect([...ndc.min.toArray(), ...ndc.max.toArray()].every(n => Math.abs(n) <= 1),
    label + ' ' + ndc.min.toArray() + ' ' + ndc.max.toArray()).toBe(true)
}

it('倒置塔体和两条卸下的挂钩座落在桌面，六种画布下完整可见', async () => {
  const [bench, board, tower] = await Promise.all(['bench', 'motherboard_am5_atx', 'cooler_ba120se'].map(loadModel))
  bench.node('SLOT_desk.board').add(board.scene)
  const desk = bench.node('SLOT_mb.cooler.towerDesk')
  desk.add(tower.scene)
  const items: Object3D[] = [tower.scene]
  for (const end of ['N', 'S']) {
    const p = board.node('PIVOT_mb.cooler.hook' + end)
    for (const side of ['E', 'W']) {
      const s = board.node('PIVOT_mb.cooler.hook' + end + '.screw' + side)
      s.position.y += s.userData.turns * s.userData.pitchMm / 1000
    }
    bindPose(p).setTarget(p.userData.desk, true)
    items.push(p)
  }
  bench.scene.updateMatrixWorld(true)
  expect(new Vector3(0, -1, 0).transformDirection(desk.matrixWorld).y).toBeCloseTo(1)
  const m2 = new Box3().setFromObject(placeCoverOnDesk(board), true)
  const bounds = items.map(item => new Box3().setFromObject(item, true))
  for (const [i, box] of bounds.entries()) {
    expect(box.min.y).toBeCloseTo(-.0002, 7)
    expect(box.max.z < -.1525 || box.min.x > .122 || box.min.z > .1525 || box.max.x < -.122).toBe(true)
    expect(bounds.slice(i + 1).some(other => box.intersectsBox(other))).toBe(false)
    expect(box.intersectsBox(m2)).toBe(false)
    // The estimated centre of gravity projects inside the support footprint. Require
    // floor vertices in every quadrant around the fin centre or the hook centre.
    const item = items[i]
    const center = item.localToWorld(new Vector3(i === 0 ? -.003 : 0, 0, 0))
    const quadrants = new Set<string>()
    item.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return
      const vertices = mesh.geometry.getAttribute('position')
      const vertex = new Vector3()
      for (let j = 0; j < vertices.count; j++) {
        mesh.localToWorld(vertex.fromBufferAttribute(vertices, j))
        if (vertex.y > -.0002 + 1e-7 || Math.abs(vertex.x - center.x) < .001 || Math.abs(vertex.z - center.z) < .001) continue
        quadrants.add([Math.sign(vertex.x - center.x), Math.sign(vertex.z - center.z)].join(','))
      }
    })
    expect(quadrants.size).toBe(4)
  }
  const eye = new Vector3(...benchCamera.position)
  const tab = tower.scene.localToWorld(new Vector3(.013, -.0008, -.022))
  expect(new Raycaster(eye, tab.sub(eye).normalize()).intersectObject(bench.scene)[0]?.object)
    .toBe(tower.node('HANDLE_cooler.film'))
  for (const [width, height] of benchCanvases) {
    for (const towerOut of [false, true]) {
      const camera = framedCamera(width, height, towerOut)
      if (towerOut) {
        const towardTab = tower.scene.localToWorld(new Vector3(.013, -.0008, -.022)).sub(camera.position).normalize()
        expect(new Raycaster(camera.position, towardTab).intersectObject(bench.scene)[0]?.object)
          .toBe(tower.node('HANDLE_cooler.film'))
      }
      for (const box of towerOut ? bounds : bounds.slice(1)) expectInFrame(box, camera, width + '×' + height)
    }
  }
})

it('塔体桌面落点标识平铺在桌面上，覆盖倒置塔顶并在广角下完整可见', async () => {
  const [bench, tower] = await Promise.all(['bench', 'cooler_ba120se'].map(loadModel))
  const slot = am5Content.slots.find(candidate => candidate.id === 'mb.cooler.towerDesk')!
  const { center: [cx, cy, cz], size: [w, d] } = slot.marker!
  const desk = bench.node('SLOT_mb.cooler.towerDesk')
  desk.add(tower.scene)
  bench.scene.updateMatrixWorld(true)
  const corners = [-1, 1].flatMap(sx => [-1, 1].map(sz => desk.localToWorld(new Vector3(cx + sx * w / 2, cy, cz + sz * d / 2))))
  // Flat on the desk, not at the inverted base 148 mm up.
  for (const corner of corners) expect(corner.y).toBeGreaterThan(-.0002 - 1e-6)
  for (const corner of corners) expect(corner.y).toBeLessThan(.001)
  const marker = new Box3().setFromPoints(corners)
  expect(marker.max.x - marker.min.x).toBeGreaterThan(.05)
  expect(marker.max.z - marker.min.z).toBeGreaterThan(.05)
  const fins = new Box3().setFromObject(tower.scene, true)
  expect(fins.min.x >= marker.min.x && fins.max.x <= marker.max.x && fins.min.z >= marker.min.z && fins.max.z <= marker.max.z,
    fins.min.toArray() + ' ' + fins.max.toArray() + ' in ' + marker.min.toArray() + ' ' + marker.max.toArray()).toBe(true)
  for (const [width, height] of benchCanvases) expectInFrame(marker, framedCamera(width, height, true), width + '×' + height)
})

it('塔体落座后，整塔、风扇及两侧线扣完整处于宽取景内', async () => {
  const [board, tower, fan] = await Promise.all(['motherboard_am5_atx', 'cooler_ba120se', 'fan_tlc12c'].map(loadModel))
  board.node('SLOT_mb.cooler.tower').add(tower.scene)
  tower.node('SLOT_cooler.fan').add(fan.scene)
  for (const angle of [0, Math.PI]) {
    tower.scene.rotation.y = angle
    board.scene.updateMatrixWorld(true)
    const assembly = new Box3().setFromObject(tower.scene, true)
    for (const [width, height] of benchCanvases) {
      const camera = framedCamera(width, height, true)
      expect(camera.fov).toBe(55)
      const label = width + '×' + height
      expectInFrame(assembly, camera, label)
      for (const side of ['E', 'W']) {
        const pivot = fan.node('PIVOT_fan.clip' + side)
        const clip = new Box3().setFromObject(pivot, true)
        clip.expandByPoint(pivot.getWorldPosition(new Vector3()))
        expectInFrame(clip, camera, label + ' clip' + side)
      }
    }
  }
})

it('核对散热扣具的圈数、螺距、倾角、扣线角度和桌面位', async () => {
  const [board, bar, tower, fan] = await Promise.all(['motherboard_am5_atx', 'cooler_bracket', 'cooler_ba120se', 'fan_tlc12c'].map(loadModel))
  for (const end of ['N', 'S'] as const) {
    const desk = board.node('PIVOT_mb.cooler.hook' + end).userData.desk
    coolerModel.desk[end].pos.forEach((n, i) => expect(n).toBeCloseTo(desk.pos[i], 9))
    expect(desk.rot).toEqual(coolerModel.desk[end].rot)
    expect(bar.node('PIVOT_bracket.screw' + end).userData).toMatchObject(coolerModel.mount)
    for (const side of ['E', 'W']) {
      expect(board.node('PIVOT_mb.cooler.hook' + end + '.screw' + side).userData).toMatchObject(coolerModel.mount)
    }
  }
  for (const side of ['E', 'W'] as const) {
    expect(tower.node('PIVOT_cooler.spring' + side).userData).toMatchObject(coolerModel.spring)
    expect(fan.node('PIVOT_fan.clip' + side).userData.closedDeg).toBe(coolerModel.closedDeg[side])
  }
  expect(tower.node('PIVOT_cooler.tilt').userData.tiltDegPerTurn).toBeCloseTo(coolerModel.tiltDegPerTurn, 12)
})

// Attach the released GLBs to their SLOTs and apply the same local poses and visibility as PartModel.
function checkRouteBudget(outlet: Object3D, via: Object3D[], lengthMm: number) {
  const path = [outlet, ...via].map(node => node.userData.name).join(' → ')
  expect(outletReach(outlet, via, lengthMm / 1000), `${path} 必须留有自由线长（总长 ${lengthMm} mm）`).toBeGreaterThan(0)
}

it('checks the fixed spans of declared routes against their cable lengths in the installed GLBs', async () => {
  const tethers = am5Content.parts.flatMap(part => part.tether?.route?.length ? [part.tether] : [])
  const declared = tethers.flatMap(tether => tether.route!)
  const checked = new Set<typeof declared[number]>()
  let state = createInitialState(am5Content)
  const check = async (sample = state) => {
    let build: Awaited<ReturnType<typeof loadBuild>> | undefined
    for (const tether of tethers) {
      if (!sample.placements[tether.host] && !am5Content.parts.find(p => p.id === tether.host)?.fixed) continue
      const active = tether.route!.filter(point => evalCond(point.when, sample))
      if (!active.length) continue
      build ??= await loadBuild(sample)
      const { node } = build
      const via = active.map(point => node(point.part, point.node))
      checkRouteBudget(node(tether.host, tether.node), via, tether.lengthMm)
      for (const point of active) checked.add(point)
    }
  }
  await check()
  for (const step of am5Content.steps) for (const action of step.solution) {
    const result = applyAction(am5Content, state, action)
    if (!result.ok) throw new Error(step.id + ' ' + result.reason)
    state = result.state
    await check()
  }
  const fanUp = { ...state, placements: { ...state.placements, psu: { ...state.placements.psu, rotation: 180 as const } } }
  await check(fanUp)
  // Exercise the optional board-header routes beyond the two guided fan connections.
  for (const header of ['CPU_OPT', 'CHA_FAN3']) {
    for (const part of ['frontFanLowerPlug', 'frontFanUpperPlug']) {
      await check(demoState(am5Content, { base: 's.glassOn', actions: [put(part, 'mb.fan.' + header)] }))
    }
  }
  await check(demoState(am5Content, { base: 's.glassOn', actions: [put('rearFanPlug', 'mb.fan.CHA_FAN4')] }))
  for (const rotation of [0, 180] as const) {
    const alternate = stateForStep(am5Content, 's.coolerPlug')
    alternate.placements.cooler = { ...alternate.placements.cooler, rotation }
    for (const header of [1, 2, 3, 4]) {
      const result = applyAction(am5Content, alternate, put('coolerFanPlug', 'mb.fan.CHA_FAN' + header))
      if (!result.ok) throw new Error(result.reason)
      await check(result.state)
    }
  }
  expect(declared.filter(point => !checked.has(point))).toEqual([])
}, 60_000)

it('rejects an exhausted route budget measured between two mounted GLB nodes', async () => {
  const { node } = await loadBuild(stateForStep(am5Content, 's.casePanelScrews'))
  const fan = am5Content.parts.find(p => p.id === 'coolerFanPlug')!.tether!
  const header = am5Content.slots.find(slot => slot.kind === 'fanPlug')!
  const outlet = node(fan.host, fan.node)
  const via = [node(header.host, 'SLOT_' + header.id)]
  checkRouteBudget(outlet, via, fan.lengthMm)
  expect(() => checkRouteBudget(outlet, via, 1)).toThrow(/必须留有自由线长/)
})

// Cast the same longitudinal segments as the rendered tube, plus its centre line.
function cableIntersections(curve: Curve<Vector3>, radius: number, meshes: Mesh[]) {
  const segments = 32, sides = 6
  const tube = new TubeGeometry(curve, segments, radius, sides)
  const vertices = tube.getAttribute('position')
  tube.computeBoundingBox()
  const bounds = new Box3()
  const nearby = meshes.filter(mesh => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    return bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).intersectsBox(tube.boundingBox!)
  })
  const ray = new Raycaster()
  const hits = new Set<string>()
  for (let side = 0; side <= sides; side++) {
    const point = (i: number) => side === sides ? curve.getPointAt(i / segments)
      : new Vector3().fromBufferAttribute(vertices, i * (sides + 1) + side)
    let previous = point(0)
    for (let i = 1; i <= segments; i++) {
      const next = point(i), delta = next.clone().sub(previous)
      ray.far = delta.length()
      ray.set(previous, delta.normalize())
      for (const hit of ray.intersectObjects(nearby, false)) hits.add(hit.object.name)
      previous = next
    }
  }
  tube.dispose()
  return [...hits]
}

const cableMounts = ([0, 180] as const).flatMap(tower => ([0, 180] as const).flatMap(fan =>
  [[4, 4], [0, 4], [4, 0]].map(([east, west]) => ({ tower, fan, east, west }))))

it.each(cableMounts.flatMap(mount => [false, true].map(withGpu => ({ ...mount, withGpu }))))(
  '塔体 $tower°、风扇 $fan°、弹簧 $east/$west 圈（装卡=$withGpu）时悬垂与七个风扇接口的线束避开已装零件', async ({ tower, fan, east, west, withGpu }) => {
    const state = withGpu ? demoState(am5Content, { base: 's.glassOn', actions: [{ type: 'remove', part: 'frontFanLowerPlug' }, { type: 'remove', part: 'rearFanPlug' }] })
      : stateForStep(am5Content, 's.casePanelScrews')
    state.placements.cooler.rotation = tower
    state.placements.coolerFan.rotation = fan
    delete state.placements.coolerFanPlug
    // Also probe the two extremes of tower tilt with the nearer A1 slot populated.
    if (east !== west) {
      state.placements.ram1.slot = 'mb.dimm.A1'
      for (const end of ['a', 'b'] as const) {
        state.flags[seatFlag('A1', end)] = true
        state.flags[seatFlag('A2', end)] = false
      }
      for (const [side, level] of [['E', east], ['W', west]] as const) {
        for (let k = 0; k <= 4; k++) state.flags['cooler.spring' + side + '.turn' + k] = level === k
      }
    }
    const { scene, node } = await loadBuild(state)
    if (withGpu) {
      await hangCableEnd('frontFanLowerPlug', state, node)
      await hangCableEnd('rearFanPlug', state, node)
      // Express both builds in board coordinates, the runtime's support frame for this cable.
      scene.position.sub(worldPoint(node('motherboard', 'PART_ROOT')))
      scene.updateMatrixWorld(true)
    }
    const plug = await loadModel('fan_plug_4pin')
    const tether = am5Content.parts.find(p => p.id === 'coolerFanPlug')!.tether!
    const spec = plugCableSpec(tether.lengthMm)
    const outlet = node(tether.host, tether.node), start = outlet.getWorldPosition(new Vector3())
    const meshes: Mesh[] = []
    scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
    const mount = new Group()
    outlet.add(mount)
    mount.add(plug.scene)
    setHangingPose(mount, outlet, spec.lengthM, restOffset(tether, 'outlet', fan))
    const routes = new Map(tether.route!.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
    const checkRoute = (label: string, approach?: Vector3) => {
      const end = plug.node('CABLE_plug.out').getWorldPosition(new Vector3())
      const via = activeRoute(tether, state, routes)
      const curves = routedCurves([start.toArray(), ...via.map(n => worldPoint(n).toArray()), end.toArray()], spec, approach?.toArray())
      expect(curves.reduce((length, curve) => length + curve.getLength(), 0), label).toBeLessThanOrEqual(spec.lengthM)
      for (const curve of curves) {
        expect(curve.getSpacedPoints(32).every(p => p.y >= BOARD_SURFACE_Y_M + spec.radiusM)).toBe(true)
        expect(cableIntersections(curve, spec.radiusM, meshes), label).toEqual([])
      }
    }
    const housing = new Box3().setFromObject(mount, true)
    expect(housing.min.y).toBeCloseTo(BOARD_SURFACE_Y_M, 7)
    const center = housing.getCenter(new Vector3())
    for (const x of [housing.min.x, center.x, housing.max.x]) for (const z of [housing.min.z, center.z, housing.max.z]) {
      const support = new Raycaster(new Vector3(x, housing.max.y, z), new Vector3(0, -1, 0)).intersectObjects(meshes, false)[0]
      expect(support?.point.y, '插头底面净空').toBeCloseTo(BOARD_SURFACE_Y_M, 4)
    }
    expect(plug.node('CABLE_plug.out').getWorldPosition(new Vector3()).y).toBeLessThan(start.y)
    checkRoute('悬垂')
    for (const slot of am5Content.slots.filter(s => s.kind === 'fanPlug')) {
      const socket = node(slot.host, 'SLOT_' + slot.id)
      socket.add(plug.scene)
      state.placements.coolerFanPlug = { slot: slot.id, rotation: 0 }
      const approach = socket.localToWorld(new Vector3(...slot.cableApproach!)).sub(socket.getWorldPosition(new Vector3()))
      checkRoute(slot.id, approach)
    }
  }, 15_000)

function assertGuideMargin(handle: Object3D, wide: boolean, label: string) {
  for (const [width, height] of benchCanvases) {
    const camera = framedCamera(width, height, wide)
    const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) } as HTMLCanvasElement
    const [x, y] = turnCenter(turnPivot(handle), camera, canvas)
    const margin = Math.min(x, width - x, y, height - y)
    expect(margin, `${label} ${width}×${height} ${camera.fov}° (${x}, ${y})`).toBeGreaterThanOrEqual(TURN_GUIDE_RADIUS_PX)
  }
}

it('四颗挂钩座和四颗支架螺丝的整圈提示在两种取景下均位于画布内', async () => {
  const hookStates = await Promise.all(['s.coolerHookScrews', 's.coolerHooks'].map(id => loadBuild(stateForStep(am5Content, id))))
  const barStates = await Promise.all(['s.coolerBracketScrews', 's.coolerPaste'].map(id => loadBuild(stateForStep(am5Content, id))))
  for (const side of ['E', 'W']) for (const end of ['N', 'S']) {
    const localEnd = side === 'E' ? end : end === 'N' ? 'S' : 'N'
    const handles = [
      ...hookStates.map(build => build.node('motherboard', 'HANDLE_mb.cooler.hook' + end + '.screw' + side)),
      ...barStates.map(build => build.node('coolerBracket' + side, 'HANDLE_bracket.screw' + localEnd)),
    ]
    for (const handle of handles) for (const wide of [false, true]) assertGuideMargin(handle, wide, side + end + ' ' + handle.name)
  }
})

it('揭膜、涂膏、擦拭与扣线在六种画布的 39° 和 55° 取景下均有至少 24 px 行程', async () => {
  const [bench, board, cpu, tower, fan] = await Promise.all(['bench', 'motherboard_am5_atx', 'cpu_am5', 'cooler_ba120se', 'fan_tlc12c'].map(loadModel))
  board.node('SLOT_mb.cpuSocket').add(cpu.scene)
  tower.node('SLOT_cooler.fan').add(fan.scene)
  const clipPivots = new Map(['E', 'W'].map(side => [side, bindPose(fan.node('PIVOT_fan.clip' + side))]))
  function check(id: string, handle: Object3D) {
    const stage = am5Content.gestures.find(s => s.id === id)!
    const point = stage.tool ? new Vector3(...stage.tool.start) : gripPoint(handle)
    for (const [width, height] of benchCanvases) for (const wide of [false, true]) {
      const camera = framedCamera(width, height, wide)
      const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
      if (wide && stage.part === 'coolerFan') {
        const ndc = handle.localToWorld(point.clone()).project(camera)
        const margin = Math.min((1 - Math.abs(ndc.x)) * width / 2, (1 - Math.abs(ndc.y)) * height / 2)
        expect(margin, id + ' 抓取点 ' + width + '×' + height).toBeGreaterThanOrEqual(TURN_GUIDE_RADIUS_PX)
      }
      expect(screenAxis(stage, handle, point, camera, canvas)?.lengthPx, id + ' ' + width + '×' + height + ' ' + camera.fov)
        .toBeGreaterThanOrEqual(MIN_AXIS_PX)
    }
  }
  for (const t of [0, 180] as const) {
    bench.node('SLOT_mb.cooler.towerDesk').add(tower.scene)
    tower.scene.rotation.y = t * Math.PI / 180
    check('cooler.film.peel', tower.node('HANDLE_cooler.film'))
    board.node('SLOT_mb.cooler.tower').add(tower.scene)
    for (const f of [0, 180] as const) {
      fan.scene.rotation.y = f * Math.PI / 180
      for (const closed of [false, true]) {
        const placed = demoState(am5Content, { base: 's.coolerTower', actions: [
          { type: 'place', part: 'cooler', slot: 'mb.cooler.tower', rotation: t },
          { type: 'place', part: 'coolerFan', slot: 'cooler.fan', rotation: f },
          ...(closed ? ['E','W'].map(side => ({ type: 'do' as const, action: 'cooler.fan.clip' + side + '.close' + (f ? '.reversed' : '') })) : []),
        ] })
        for (const side of ['E', 'W']) {
          const node = 'PIVOT_fan.clip' + side
          clipPivots.get(side)!.setTarget(targetPoses(am5Content, placed)['coolerFan:' + node], true)
          const handle = fan.node('HANDLE_fan.clip' + side)
          assertGuideMargin(handle, true, handle.name + ' tower ' + t + ' fan ' + f)
          check('cooler.fan.clip' + side + (closed ? '.open' : '.close') + (f ? '.reversed' : ''), handle)
        }
      }
    }
  }
  for (const stage of am5Content.gestures.filter(s => s.id.startsWith('cooler.paste.'))) {
    check(stage.id, stage.tool ? board.node('SLOT_' + stage.tool.surface) : cpu.node(stage.handle))
  }
})

it('两种塔向下，弹簧从松到紧和塔体倾斜时，两侧转圈提示均完整入镜', async () => {
  for (const angle of [0, 180] as const) {
    const state = stateForStep(am5Content, 's.casePanelScrews')
    state.placements.cooler.rotation = angle
    const build = await loadBuild(state)
    const pivots = ['tilt', 'springE', 'springW'].map(piece => {
      const name = 'PIVOT_cooler.' + piece
      return { name, pivot: bindPose(build.node('cooler', name)) }
    })
    for (let east = 0; east <= 4; east++) for (let west = 0; west <= 4; west++) {
      for (const [side, level] of [['E', east], ['W', west]] as const) {
        for (let k = 0; k <= 4; k++) state.flags['cooler.spring' + side + '.turn' + k] = level === k
      }
      const targets = targetPoses(am5Content, state)
      for (const { name, pivot } of pivots) pivot.setTarget(targets['cooler:' + name], true)
      for (const side of ['E', 'W']) {
        assertGuideMargin(build.node('cooler', 'HANDLE_cooler.spring' + side), true, `塔 ${angle}°, 弹簧 ${side}, 圈数 ${east}/${west}`)
      }
    }
  }
})

it('实测装有风扇时从相机到两颗弹簧螺丝头的首个可见交点', async () => {
  for (const t of [0, 180] as const) for (const f of [0, 180] as const) {
    const state = stateForStep(am5Content, 's.casePanelScrews')
    state.placements.cooler.rotation = t
    state.placements.coolerFan.rotation = f
    const { scene, node } = await loadBuild(state)
    const meshes: Mesh[] = []
    scene.traverseVisible(child => { if (child instanceof Mesh) meshes.push(child) })
    for (const side of ['E', 'W']) {
      const head = node('cooler', 'HANDLE_cooler.spring' + side) as Mesh
      head.geometry.computeBoundingBox()
      const box = head.geometry.boundingBox!
      // Aim at the head's top face near its rim, clear of the recessed Phillips cross.
      const point = head.localToWorld(new Vector3(box.max.x * .52, box.max.y, box.max.z * .52))
      // A straight driver needs clearance along the screw axis regardless of which camera can see the head.
      const fanBody = node('coolerFan', 'HANDLE_fan.body')
      const driver = new Raycaster(point, new Vector3(0, 1, 0), 0, .2)
      expect(driver.intersectObject(fanBody).length > 0, `塔 ${t}°, 扇 ${f}°, 螺丝 ${side}`).toBe(side === 'E')
      function firstHit(camera: PerspectiveCamera) {
        const ndc = point.clone().project(camera)
        expect([ndc.x, ndc.y, ndc.z].every(n => Math.abs(n) <= 1)).toBe(true)
        const ray = new Raycaster()
        ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
        expect(ray.intersectObject(head, false)[0]?.object).toBe(head)
        return ray.intersectObjects(meshes, false)[0].object
      }
      for (const [w, h] of benchCanvases) {
        const camera = framedCamera(w, h, true)
        const first = firstHit(camera)
        const label = `${w}×${h}, 塔 ${t}°, 扇 ${f}°, 弹簧 ${side}`
        // The reversed tower exposes W. Elsewhere allow a clear ray or the measured obstruction.
        if (t === 180 && side === 'W') expect(first, label).toBe(head)
        else if (first !== head) {
          const clip = side === 'W' && w < 640
          const obstruction = t === 180 ? node('cooler', 'HANDLE_cooler.body') :
            node('coolerFan', clip ? 'HANDLE_fan.clip' + (f === 180 ? 'E' : 'W') : 'HANDLE_fan.body')
          expect(obstruction.getObjectById(first.id), label + ' 命中 ' + first.name).toBe(first)
        }

        // From the socket's +Z side, 15° above the board, both heads are pickable with the fan clipped on.
        const center = node('cooler', 'PIVOT_cooler.tilt').getWorldPosition(new Vector3())
        camera.position.setFromSphericalCoords(.32, 75 * Math.PI / 180, 0).add(center)
        camera.lookAt(center)
        camera.updateMatrixWorld()
        expect(firstHit(camera), label + ' 侧视').toBe(head)
      }
    }
  }
})

// Board drawing coordinates (mm), measured from its upper-left corner.
const caseDrills = { F: [32.5, 6], J: [165.1, 6], M: [237.5, 6], C: [9.6, 164], H: [165.1, 164],
  L: [237.5, 164], A: [9.6, 288], G: [165.1, 288], K: [237.5, 288] }
const worldBox = (object: Object3D) => new Box3().setFromObject(object, true)
const worldPoint = (object: Object3D) => object.getWorldPosition(new Vector3())

it('机箱装配节点、玻璃下沿转轴和防脱螺丝使用导出的局部轴', async () => {
  const [chassis, glass, board, screws] = await Promise.all(
    ['case_north', 'case_glass_panel', 'motherboard_am5_atx', 'mb_screws'].map(loadModel))
  const adapter = await loadModel('psu_bracket')
  chassis.node('SLOT_case.psuBracket').add(adapter.scene)
  const size = worldBox(chassis.scene).getSize(new Vector3())
  expect(size.toArray()).toEqual([expect.closeTo(.447, 6), expect.closeTo(.215, 6), expect.closeTo(.469, 6)])
  const carrier = chassis.node('PIVOT_case.boardCarrier')
  expect(carrier.parent).toBe(chassis.node('PIVOT_case.storageStand'))
  const tray = chassis.node('SLOT_case.tray')
  expect(tray.parent).toBe(carrier)
  const seated = seatedBoardState()
  bindPose(carrier).setTarget(targetPoses(am5Content, seated)['case:PIVOT_case.boardCarrier'], true)
  expect(worldPoint(tray).distanceTo(new Vector3(...caseModel.trayOrigin))).toBeLessThanOrEqual(1e-6)
  expect(tray.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion())).toBeLessThanOrEqual(1e-6)
  const side = chassis.node('SLOT_case.side')
  expect(side.parent).toBe(chassis.node('PIVOT_case.storageStand'))
  for (const name of ['Chassis', 'Rear bulkhead', 'PCI covers', 'Rear fan mount', 'PSU shroud',
    'Drive tray A', 'Front fan upper', 'Front fan lower']) {
    expect(worldBox(chassis.node(name)).isEmpty(), name).toBe(false)
  }
  expect(chassis.node('PSU adapter')).toBeUndefined()
  expect(chassis.node('SLOT_case.psu').parent).toBe(chassis.node('PIVOT_case.psuCarrier'))
  expect(board.node('SLOT_mb.screws').matrixWorld).toEqual(board.node('PART_ROOT').matrixWorld)
  expect(screws.node('PIVOT_mbScrew.H')).toBeUndefined()
  expect(screws.node('HANDLE_mbScrew.H')).toBeUndefined()
  const panel = glass.node('PIVOT_glass.panel'), pane = glass.node('HANDLE_glass.panel')
  expect(panel.parent).toBe(glass.node('PART_ROOT'))
  expect(pane.parent).toBe(panel)
  expect(worldPoint(panel).z).toBeCloseTo(worldBox(pane).max.z, 5)
  expect(worldBox(pane).getSize(new Vector3()).toArray()).toEqual([
    expect.closeTo(.333, 5), expect.closeTo(.003, 6), expect.closeTo(.420, 5)])
  for (const end of ['T', 'B']) {
    const pivot = glass.node('PIVOT_glass.screw' + end), handle = glass.node('HANDLE_glass.screw' + end)
    expect(panel.getObjectById(pivot.id)).toBe(pivot)
    expect(handle.parent).toBe(pivot)
    expect(pivot.userData.turns).toBe(2)
    expect(pivot.userData.pitchMm).toBeGreaterThan(0)
    expect(new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).x).toBeCloseTo(-1, 6)
    const seated = worldPoint(pivot), travel = pivot.userData.pitchMm * pivot.userData.turns / 1000
    bindPose(pivot).setTarget({ pos: [0, travel, 0], rot: [{ axis: 'y', deg: 720 }] }, true)
    expect(worldPoint(pivot).distanceTo(seated.add(new Vector3(-travel, 0, 0)))).toBeLessThan(1e-7)
  }
  for (const hole of Object.keys(caseDrills).filter(id => id !== 'H')) {
    const pivot = screws.node('PIVOT_mbScrew.' + hole), handle = screws.node('HANDLE_mbScrew.' + hole)
    expect(handle.parent).toBe(pivot)
    expect(pivot.userData).toMatchObject({ pitchMm: .79375, turns: 2 })
    expect(new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).y).toBeCloseTo(1, 6)
  }
})

it('后扇 GLB 保留安装、抓取、出线和四颗螺丝的原始节点名', async () => {
  const screws = [1, 2, 3, 4].flatMap(i => ['PIVOT_', 'HANDLE_'].map(prefix => prefix + 'rearFan.screw' + i))
  for (const [model, names] of Object.entries({
    case_north: ['SLOT_case.rearFan', 'SLOT_case.rearFan.screws', 'ROUTE_case.rearFanLower', 'ROUTE_case.rearFanGpu'],
    fan_aspect12: ['PART_ROOT', 'CABLE_rearFan.out', 'HANDLE_rearFan.frame', 'ROUTE_rearFan.exit'],
    rear_fan_screws: ['PART_ROOT', ...screws],
  })) {
    expect(await readGlbNodeNames(`public/models/${model}.glb`), model).toEqual(expect.arrayContaining(names))
  }
})

it.each([0, 180])('后扇 %i° 的出风方向、实际孔壁、螺杆与钢板承压面对齐', async rotation => {
  const [chassis, fan, screws] = await Promise.all(['case_north', 'fan_aspect12', 'rear_fan_screws'].map(loadModel))
  const frame = fan.node('HANDLE_rearFan.frame') as Mesh, outlet = fan.node('CABLE_rearFan.out')
  expect(frame).toBeInstanceOf(Mesh)
  const box = worldBox(fan.scene)
  expect(box.getSize(new Vector3()).toArray()).toEqual([.120, .120, .025].map(n => expect.closeTo(n, 5)))
  expect(box.getCenter(new Vector3()).length()).toBeLessThan(1e-6)
  // At mid-span the same structural ray hits each strut on the outlet side only.
  const z = new Vector3(0, 0, 1)
  for (let quarter = 0; quarter < 4; quarter++) {
    const point = new Vector3(-.013, .031, 0).applyAxisAngle(z, quarter * Math.PI / 2)
    expect(new Raycaster(point, z).intersectObject(frame)).toHaveLength(0)
    expect(new Raycaster(point, z.clone().negate()).intersectObject(frame).length).toBeGreaterThan(0)
  }
  const exit = worldPoint(outlet)
  expect(Math.min(Math.abs(exit.x), Math.abs(exit.y))).toBeGreaterThan(.045)
  expect(outlet.userData.certainty).toBe('hint')

  chassis.node('SLOT_case.rearFan').add(fan.scene)
  chassis.node('SLOT_case.rearFan.screws').add(screws.scene)
  fan.scene.rotation.y = MathUtils.degToRad(rotation)
  chassis.scene.updateMatrixWorld(true)
  const rear = chassis.node('Rear bulkhead') as Mesh, sheet = worldBox(rear)
  const exhaust = new Vector3(0, 0, -1).transformDirection(fan.scene.matrixWorld)
  expect(exhaust.x).toBeCloseTo(rotation === 0 ? -1 : 1, 6)
  expect(new Vector3(0, 1, 0).transformDirection(fan.scene.matrixWorld).x).toBeCloseTo(0, 6)
  expect(worldBox(frame).min.x).toBeCloseTo(sheet.max.x, 6)

  const corners = new Set<string>()
  for (let i = 1; i <= 4; i++) {
    const pivot = screws.node('PIVOT_rearFan.screw' + i), head = screws.node('HANDLE_rearFan.screw' + i) as Mesh
    expect(head.parent).toBe(pivot)
    expect(pivot.userData).toMatchObject({ pitchMm: .79375, turns: 2 })
    expect(new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).x).toBeCloseTo(-1, 6)
    const axis = worldPoint(pivot)
    const offset = am5Content.slots.find(s => s.id === 'case.rearFan.screws')!.snapOffsets![i - 1]
    expect(axis.distanceTo(chassis.node('SLOT_case.rearFan.screws').localToWorld(new Vector3(...offset)))).toBeLessThan(1e-6)
    const center = worldPoint(fan.scene)
    for (const dim of ['y', 'z'] as const) expect(Math.abs(axis[dim] - center[dim])).toBeCloseTo(.0525, 5)
    corners.add([Math.sign(axis.y - center.y), Math.sign(axis.z - center.z)].join(','))
    const shank = new Box3(), bearing = new Box3()
    const vertices = head.geometry.getAttribute('position')
    for (let j = 0; j < vertices.count; j++) {
      const p = head.localToWorld(new Vector3().fromBufferAttribute(vertices, j))
      if (p.x > sheet.max.x) shank.expandByPoint(p)
      if (Math.hypot(p.y - axis.y, p.z - axis.z) > .0025) bearing.expandByPoint(p)
    }
    expect(bearing.max.x).toBeCloseTo(sheet.min.x, 6)
    expect(shank.max.x).toBeGreaterThan(worldBox(frame).min.x)
    const shaft = shank.getCenter(new Vector3())
    expect(Math.hypot(shaft.y - axis.y, shaft.z - axis.z)).toBeLessThanOrEqual(.0005)
    const rims = [rear, frame].map(mesh => {
      const rim = new Box3(), positions = mesh.geometry.getAttribute('position')
      for (let j = 0; j < positions.count; j++) {
        const p = mesh.localToWorld(new Vector3().fromBufferAttribute(positions, j))
        if (Math.hypot(p.y - axis.y, p.z - axis.z) < .003) rim.expandByPoint(p)
      }
      const diameter = rim.getSize(new Vector3())
      expect(diameter.y).toBeGreaterThan(.0035)
      expect(diameter.z).toBeCloseTo(diameter.y, 5)
      const ray = new Raycaster(axis.clone().setX(sheet.min.x - .01), new Vector3(1, 0, 0))
      expect(ray.intersectObject(mesh)).toHaveLength(0)
      const hole = rim.getCenter(new Vector3())
      expect(Math.hypot(hole.y - shaft.y, hole.z - shaft.z)).toBeLessThanOrEqual(.0005)
      return hole
    })
    expect(Math.hypot(rims[0].y - rims[1].y, rims[0].z - rims[1].z)).toBeLessThanOrEqual(.0005)
  }
  expect(corners.size).toBe(4)
})

it('电源 AC 安装面、四颗螺丝与两层实孔同轴，误差不超过 0.2 mm', async () => {
  const [psu, bracket, screws] = await Promise.all(['psu_rm850x', 'psu_bracket', 'psu_screws'].map(loadModel))
  const ac = psu.node('PSU AC plate') as Mesh
  const frame = bracket.node('HANDLE_psuBracket.frame') as Mesh
  expect(worldBox(ac).max.y).toBeCloseTo(0, 6)
  for (const [slot, model] of [['SLOT_psu.bracket', bracket], ['SLOT_psu.screws', screws]] as const) {
    psu.node(slot).add(model.scene)
    expect(psu.node(slot).matrixWorld).toEqual(psu.node('PART_ROOT').matrixWorld)
  }
  psu.scene.updateMatrixWorld(true)
  for (const [i, [u, v]] of [[6, 6], [144, 6], [6, 70], [120, 80]].entries()) {
    const pivot = screws.node('PIVOT_psuScrew.' + (i + 1))
    const screw = screws.node('HANDLE_psuScrew.' + (i + 1)) as Mesh
    expect(screw.parent).toBe(pivot)
    expect(pivot.userData).toMatchObject({ pitchMm: 0.79375, turns: 2 })
    expect(new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).y).toBeCloseTo(1, 6)
    const axis = worldPoint(pivot)
    expect(Math.hypot(axis.x - (u-75)/1000, axis.z - (v-43)/1000)).toBeLessThanOrEqual(.0002)
    const snap = am5Content.slots.find(slot => slot.id === 'psu.screws')!.snapOffsets![i]
    expect(axis.distanceTo(new Vector3(...snap))).toBeLessThan(.0002)
    const shank = new Box3(), shaftVertices = screw.geometry.getAttribute('position')
    for (let j = 0; j < shaftVertices.count; j++) {
      const p = screw.localToWorld(new Vector3().fromBufferAttribute(shaftVertices, j))
      if (p.y < 0) shank.expandByPoint(p)
    }
    expect(shank.getSize(new Vector3()).x).toBeCloseTo(.003505, 5)
    const shaftCenter = shank.getCenter(new Vector3())
    expect(Math.hypot(axis.x-shaftCenter.x, axis.z-shaftCenter.z)).toBeLessThanOrEqual(.0002)
    for (const mesh of [ac, frame]) {
      const rim = new Box3(), vertices = mesh.geometry.getAttribute('position')
      for (let j = 0; j < vertices.count; j++) {
        const p = mesh.localToWorld(new Vector3().fromBufferAttribute(vertices, j))
        if (Math.hypot(p.x-axis.x, p.z-axis.z) < .0025) rim.expandByPoint(p)
      }
      const diameter = rim.getSize(new Vector3())
      expect(diameter.x).toBeGreaterThan(.003)
      expect(diameter.z).toBeCloseTo(diameter.x, 5)
      const center = rim.getCenter(new Vector3())
      expect(Math.hypot(axis.x-center.x, axis.z-center.z)).toBeLessThanOrEqual(.0002)
      expect(new Raycaster(axis.clone().setY(.01), new Vector3(0, -1, 0)).intersectObject(mesh)).toHaveLength(0)
    }
  }
  for (const end of ['T', 'B']) {
    const pivot = bracket.node('PIVOT_psuBracket.thumb' + end)
    expect(bracket.node('HANDLE_psuBracket.thumb' + end).parent).toBe(pivot)
    expect(pivot.userData.turns).toBe(2)
    expect(pivot.userData.pitchMm).toBeGreaterThan(0)
    expect(new Vector3(0, 1, 0).transformDirection(pivot.matrixWorld).y).toBeCloseTo(1, 6)
  }
})

it('电源两侧抓取条透明可拾取，风扇格栅在桌面与侧放机箱内朝向正确', async () => {
  const [bench, chassis, psu] = await Promise.all(['bench', 'case_north', 'psu_rm850x'].map(loadModel))
  for (const side of ['N', 'S']) {
    const grip = psu.node('HANDLE_psu.grip' + side) as Mesh
    expect(grip).toBeInstanceOf(Mesh)
    expect(grip.visible).toBe(true)
    const material = grip.material as MeshStandardMaterial
    expect(material.opacity).toBe(0)
    expect(material.transparent || material.alphaTest > 0).toBe(true)
    const bounds = worldBox(grip), center = bounds.getCenter(new Vector3())
    expect(bounds.getSize(new Vector3()).y).toBeGreaterThan(.08)
    const direction = new Vector3(-Math.sign(center.x), 0, 0)
    const ray = new Raycaster(center.clone().addScaledVector(direction, -.02), direction)
    expect(ray.intersectObject(psu.scene)[0]?.object).toBe(grip)
  }
  const carrier = chassis.node('PIVOT_case.psuCarrier'), seat = chassis.node('SLOT_case.psu')
  expect(carrier.parent).toBe(chassis.node('PIVOT_case.storageStand'))
  const grille = psu.node('PSU fan grille') as Mesh
  expect(grille).toBeInstanceOf(Mesh)
  // Use the production grille's exterior cap, including its actual surface normal.
  const normals = grille.geometry.getAttribute('normal'), vertices = grille.geometry.getAttribute('position')
  let face = -1
  for (let i = 0; i < normals.count; i++) {
    const normal = new Vector3().fromBufferAttribute(normals, i).transformDirection(grille.matrixWorld)
    if (normal.z < -.999 && grille.localToWorld(new Vector3().fromBufferAttribute(vertices, i)).z < -.042) { face = i; break }
  }
  expect(face).toBeGreaterThanOrEqual(0)
  for (const [slot, host, fanDirection] of [
    [bench.node('SLOT_bench.psuDesk'), bench, new Vector3(0, -1, 0)],
    [seat, chassis, new Vector3(0, 0, 1)],
  ] as const) {
    slot.add(psu.scene)
    for (const flip of [0, 1]) {
      psu.scene.rotation.y = flip * Math.PI
      host.scene.updateMatrixWorld(true)
      const normal = new Vector3().fromBufferAttribute(normals, face).transformDirection(grille.matrixWorld)
      expect(normal.dot(fanDirection)).toBeCloseTo(flip ? -1 : 1, 6)
    }
    expect(new Vector3(0, 1, 0).transformDirection(slot.matrixWorld).y).toBeCloseTo(0, 6)
  }
  expect(new Vector3(0, 1, 0).transformDirection(seat.matrixWorld).x).toBeCloseTo(-1, 6)
  expect(seat.matrixWorld.elements).toEqual(chassis.node('SLOT_case.psuBracket').matrixWorld.elements)
  expect(carrier.userData.stagedMm).toBe(180)
  bindPose(carrier).setTarget({ pos: [-carrier.userData.stagedMm / 1000, 0, 0] }, true)
  chassis.scene.updateMatrixWorld(true)
  expect(worldBox(psu.scene).max.x).toBeLessThan(worldBox(chassis.node('Chassis')).min.x)
})

const cpuPcieCenters = [[99, 22], [116, 22], [135, 22], [116, 43], [135, 43]]
const rmxPanels = [
  { model: 'psu_rm850x', shared: cpuPcieCenters, sata: [13, 27, 42] },
  { model: 'psu_rm1000x', shared: [[99, 22], [116, 22], [135, 22], [99, 43], [116, 43], [135, 43]], sata: [13, 27, 42, 57, 72] },
]

it.each(rmxPanels)('$model 模组面距 AC 面 160 mm，每个座的端子按实物正视图排列', async ({ model, shared, sata }) => {
  const psu = await loadModel(model)
  const grilleSize = worldBox(psu.node('PSU fan grille')).getSize(new Vector3())
  expect([grilleSize.x, grilleSize.y]).toEqual([expect.closeTo(.140, 6), expect.closeTo(.140, 6)])
  const acSize = worldBox(psu.node('PSU AC plate')).getSize(new Vector3())
  expect([acSize.x, acSize.z]).toEqual([expect.closeTo(.150, 6), expect.closeTo(.086, 6)])
  const sockets = [psu.node('Modular panel.Black connector housing'), psu.node('Native socket datum.Black connector housing')]
  const cast = (u: number, v: number) =>
    new Raycaster(new Vector3((u-75)/1000, -.18, (43-v)/1000), new Vector3(0, 1, 0)).intersectObjects(sockets)
  // Probe the moulded rim and each open pin cavity on the actual DC face.
  for (const [u, v, w, cols, rows] of [
    [27,23,40,9,2], [59,23,23,5,2], [81,22,20,6,2],
    ...shared.map(([x,y]) => [x,y,11,2,4]),
    ...sata.map(x => [x,41,14,3,2]),
  ]) {
    expect(cast(u-w/2+.25, v)[0]?.point.y).toBeCloseTo(-.160, 6)
    const pitch = cols === 6 ? 3.0 : 4.2
    for (let col = 0; col < cols; col++) for (let row = 0; row < rows; row++) {
      expect(cast(u+(col-(cols-1)/2)*pitch, v+(row-(rows-1)/2)*pitch)).toHaveLength(0)
    }
  }
  for (let i = 0; i < 4; i++) expect(cast(81+(i-1.5)*2, 22+3.65)).toHaveLength(0)
})

it.each([
  ['eps_psu_8pin', 'HANDLE_epsPsu.body', 'CABLE_epsPsu.out'],
  ['eps_cpu_4p4', 'HANDLE_epsCpu.body', 'CABLE_plug.out'],
  ['pcie_psu_8pin', 'HANDLE_pciePsu.body', 'CABLE_pciePsu.out'],
])('%s 插头的壳体、出线点与八个对插孔', async (name, handle, outlet) => {
  const { node } = await loadModel(name)
  const body = node(handle)
  expect(body).toBeInstanceOf(Mesh)
  expect(body.parent).toBe(node('PART_ROOT'))
  const bounds = worldBox(body)
  expect(worldPoint(node(outlet)).y).toBeCloseTo(bounds.max.y, 5)
  const fromTip = (x: number, z: number) =>
    new Raycaster(new Vector3(x, bounds.min.y - .002, z), new Vector3(0, 1, 0)).intersectObject(body)[0]?.point.y
  for (const x of [-.0063, -.0021, .0021, .0063]) for (const z of [-.0021, .0021]) {
    expect(fromTip(x + .00135, z)).toBeCloseTo(bounds.min.y, 4)
    expect(fromTip(x, z) ?? Infinity).toBeGreaterThan(bounds.min.y + .001)
    // Pin-side view with the latch up, from the reference cable photograph.
    const square = (x === -.0021 && z > 0) || (x === -.0063 && z < 0)
    const corner = fromTip(x + .00145, z - .00145) ?? Infinity
    expect(corner < bounds.min.y + .0001).toBe(square)
  }
  // The CPU end has a continuous split between columns 2/3, the PSU end a solid shoulder.
  expect(fromTip(0, 0) === undefined).toBe(name === 'eps_cpu_4p4')
  for (const x of name === 'eps_cpu_4p4' ? [-.003, .003] : [0]) {
    expect(fromTip(x, .0067)).toBeDefined()
    expect(fromTip(x, -.0067)).toBeUndefined()
  }
})

it.each([
  { id: 'atx12v1', x: 59, row: 8, xSpan: 18, zSpan: 10, latch: new Vector3(0, 0, -1) },
  { id: 'atxPwr', x: 236.5, row: 83, xSpan: 10, zSpan: 51.4, latch: new Vector3(1, 0, 0) },
])('主板 $id 安装位与外壳及座底中心的偏差不超过 0.5 mm，凸缘与图 1-2 同向', async ({ id, x, row, xSpan, zSpan, latch }) => {
  const board = await loadModel('motherboard_am5_atx')
  const seat = board.node('SLOT_mb.' + id)
  expect(seat).toBeDefined()
  // Probe all four actual walls above the latch and the contact pins.
  const center = new Vector3((x - 122) / 1000, .0115, (row - 152.5) / 1000)
  const wall = (axis: Vector3, span: number) =>
    new Raycaster(center.clone().addScaledVector(axis, span / 2000 + .001), axis.clone().negate())
      .intersectObject(board.scene)[0].point
  const sides = [wall(new Vector3(1, 0, 0), xSpan), wall(new Vector3(-1, 0, 0), xSpan)]
  const ends = [wall(new Vector3(0, 0, 1), zSpan), wall(new Vector3(0, 0, -1), zSpan)]
  expect(sides[0].x - sides[1].x).toBeCloseTo(xSpan / 1000, xSpan === 10 ? 4 : 3)
  expect(ends[0].z - ends[1].z).toBeCloseTo(zSpan / 1000, zSpan === 10 ? 4 : 3)
  const floor = new Raycaster(center.clone().add(new Vector3(.0031, 0, .0021)), new Vector3(0, -1, 0))
    .intersectObject(board.scene)[0].point.y
  const measured = new Vector3((sides[0].x + sides[1].x) / 2, floor, (ends[0].z + ends[1].z) / 2)
  expect(worldPoint(seat).distanceTo(measured)).toBeLessThanOrEqual(.0005)
  expect(new Vector3(0, 1, 0).transformDirection(seat.matrixWorld).y).toBeCloseTo(1, 6)
  expect(new Vector3(0, 0, 1).transformDirection(seat.matrixWorld).dot(latch)).toBeCloseTo(1, 6)
  const lip = center.clone().addScaledVector(latch, .0056)
  expect(new Raycaster(lip, new Vector3(0, -1, 0)).intersectObject(board.scene)[0].point.y).toBeCloseTo(.009875, 4)
})

it('ATX_PWR 的两排金属针与 4.2 mm 孔距对中', async () => {
  const board = await loadModel('motherboard_am5_atx'), socket = board.node('SLOT_mb.atxPwr')
  const metal = board.node('PART_ROOT.Stamped steel')
  for (let i = 0; i < 12; i++) for (const row of [-.0021, .0021]) {
    const faces = [-1, 1].map(side => {
      const start = socket.localToWorld(new Vector3((i - 5.5) * .0042, .003, row + side * .001))
      const ray = new Raycaster(start, new Vector3(0, 0, -side).transformDirection(socket.matrixWorld))
      return socket.worldToLocal(ray.intersectObject(metal)[0].point).z
    })
    expect((faces[0] + faces[1]) / 2).toBeCloseTo(row, 6)
  }
})

it.each([
  { model: 'atx24_psu_18', handle: 'HANDLE_atx24Psu.body', outlet: 'CABLE_atx24Psu.out', cols: 9 },
  { model: 'atx24_psu_10', handle: 'HANDLE_atx10.body', outlet: 'CABLE_plug.out', cols: 5 },
  { model: 'atx24_mb', handle: 'HANDLE_atx24Mb.body', outlet: 'CABLE_plug.out', cols: 12 },
])('ATX 线的 $model 有两排对插孔、长边卡扣和出线点', async ({ model, handle, outlet, cols }) => {
  const { node } = await loadModel(model)
  const body = node(handle)
  expect(body).toBeInstanceOf(Mesh)
  expect(body.parent).toBe(node('PART_ROOT'))
  const bounds = worldBox(body)
  expect(worldPoint(node(outlet)).y).toBeCloseTo(bounds.max.y, 5)
  const fromTip = (x: number, z: number) => new Raycaster(
    new Vector3(x, bounds.min.y - .002, z), new Vector3(0, 1, 0)).intersectObject(body)[0]?.point.y ?? Infinity
  for (let col = 0; col < cols; col++) for (const z of [-.0021, .0021]) {
    const x = (col - (cols - 1) / 2) * .0042
    expect(fromTip(x + .00135, z)).toBeCloseTo(bounds.min.y, 4)
    expect(fromTip(x, z)).toBeGreaterThan(bounds.min.y + .001)
    // Pin-side view with the latch up. On the ASUS board count from the bottom,
    // on the upright RM panel count from the right (mirrored mating faces).
    const nearLatchSquare = [1, 2].includes(col % 4)
    expect(fromTip(x + .00145, z - .00145) < bounds.min.y + .0001).toBe(z > 0 ? nearLatchSquare : !nearLatchSquare)
  }
  expect(fromTip(0, .0067)).toBeLessThan(Infinity)
  expect(fromTip(0, -.0067)).toBe(Infinity)
  if (cols === 9) {
    const split = worldPoint(node('CABLE_atx24Psu.split'))
    expect(split.y).toBeCloseTo(bounds.max.y, 5)
    expect(split.distanceTo(worldPoint(node(outlet)))).toBeGreaterThan(.001)
  }
})

it('MOTHERBOARD 区的两个 ATX 安装位朝模组面外，插到底后彼此及与五个共用插头均无重叠', async () => {
  const [psu, main, branch, eps] = await Promise.all(['psu_rm850x', 'atx24_psu_18', 'atx24_psu_10', 'eps_psu_8pin'].map(loadModel))
  const fitted: Box3[] = []
  for (const [slot, u, plug] of [['mb18', 27, main], ['mb10', 59, branch]] as const) {
    const seat = psu.node('SLOT_psu.' + slot)
    expect(worldPoint(seat).distanceTo(new Vector3((u - 75) / 1000, -.160, .020))).toBeLessThan(.0005)
    expect(new Vector3(0, 1, 0).transformDirection(seat.matrixWorld).y).toBeCloseTo(-1, 6)
    expect(new Vector3(0, 0, 1).transformDirection(seat.matrixWorld).z).toBeCloseTo(1, 6)
    seat.add(plug.scene)
    fitted.push(worldBox(plug.scene))
  }
  expect(fitted[0].intersectsBox(fitted[1])).toBe(false)
  for (let i = 1; i <= 5; i++) {
    psu.node('SLOT_psu.cpuPcie' + i).add(eps.scene)
    for (const box of fitted) expect(worldBox(eps.scene).intersectsBox(box)).toBe(false)
  }
})

it('ATX 线经板外右缘上护孔，在两种电源朝向下均有足够的自由线长插到底', async () => {
  const [chassis, board, psu, main, plug] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', 'psu_rm850x', 'atx24_psu_18', 'atx24_mb'].map(loadModel))
  const via = ['ROUTE_case.shroud', 'ROUTE_case.grommetUpper'].map(chassis.node)
  const hole = worldPoint(via[1])
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.node('SLOT_case.psu').add(psu.scene)
  psu.node('SLOT_psu.mb18').add(main.scene)
  board.node('SLOT_mb.atxPwr').add(plug.scene)
  chassis.scene.updateMatrixWorld(true)
  const pcb = worldBox(board.node('ATX PCB'))
  expect(hole.x).toBeGreaterThan(pcb.max.x)
  expect(hole.x - pcb.min.x).toBeCloseTo(.280, 3)
  expect(hole.z - pcb.min.z).toBeCloseTo(.086, 3)
  expect(hole.y).toBeLessThan(CASE_TRAY_Y_M)
  expect(hole.y).toBeGreaterThan(CASE_TRAY_Y_M - .010)
  const probe = (x: number) => new Raycaster(new Vector3(x, .040, hole.z), new Vector3(0, -1, 0))
    .intersectObject(chassis.node('Chassis'))[0].point.y
  expect(probe(hole.x)).toBeLessThan(.005)
  expect(probe(hole.x - .022)).toBeCloseTo(CASE_TRAY_Y_M, 5)
  const end = worldPoint(plug.node('CABLE_plug.out')), outlet = main.node('CABLE_atx24Psu.out')
  const spec = { ...plugCableSpec(610, 8), floorY: CASE_TRAY_Y_M }
  const sheets = ['Shroud roof datum.Charcoal panels', 'Chassis.Graphite powder coat', 'Chassis.Grommet rubber']
    .map(name => chassis.node(name) as Mesh)
  for (const angle of [0, Math.PI]) {
    psu.scene.rotation.y = angle
    expect(outletReach(outlet, via, spec.lengthM)).toBeGreaterThan(hole.distanceTo(end))
    const points = [worldPoint(outlet), ...via.map(worldPoint), end].map(p => p.toArray())
    for (const curve of routedCurves(points, spec)) expect(cableIntersections(curve, spec.radiusM, sheets)).toEqual([])
  }
})

it.each(rmxPanels)('$model 的每个共用座均可接 EPS 头，卡扣同向，相邻胶壳不重叠', async ({ model, shared }) => {
  const [psu, plug] = await Promise.all([model, 'eps_psu_8pin'].map(loadModel))
  const fitted: Box3[] = []
  for (const [i, [u, v]] of shared.entries()) {
    const seat = psu.node('SLOT_psu.cpuPcie' + (i + 1))
    expect(seat).toBeDefined()
    const center = new Vector3((u - 75) / 1000, -.160, (43 - v) / 1000)
    expect(worldPoint(seat).distanceTo(center)).toBeLessThan(.0005)
    expect(new Vector3(0, 1, 0).transformDirection(seat.matrixWorld).y).toBeCloseTo(-1, 6)
    expect(new Vector3(0, 0, 1).transformDirection(seat.matrixWorld).x).toBeCloseTo(1, 6)
    seat.add(plug.scene)
    const box = worldBox(plug.scene)
    expect(box.min.y).toBeLessThan(center.y)
    expect(box.max.y).toBeGreaterThan(center.y)
    for (const other of fitted) expect(box.intersectsBox(other)).toBe(false)
    fitted.push(box)
  }
})

// Plug-tip view, latch up. The installed slot frame has the same physical axes.
// S = square, D = two chamfers on the edge away from the latch.
const pcieTipRows = ['DDSS', 'SDDD']

it.each([
  ['gpu_dual5060ti', 'SLOT_gpu.pcie8', pcieTipRows],
  ['gpu_pulse9060xt', 'SLOT_gpu.pcie8', pcieTipRows],
  ['motherboard_am5_atx', 'SLOT_mb.atx12v1', ['DSSD', 'SDDS']],
] as const)('%s 的八针座孔按插头对插视图逐格对键', async (model, id, rows) => {
  const { scene, node } = await loadModel(model), slot = node(id)
  const down = new Vector3(0, -1, 0).transformDirection(slot.matrixWorld)
  const depth = (x: number, z: number) => {
    const eye = slot.localToWorld(new Vector3(x, .012, z))
    const hit = new Raycaster(eye, down).intersectObject(scene)[0]
    return slot.worldToLocal(hit.point).y
  }
  for (const [row, keys] of rows.entries()) for (let col = 0; col < 4; col++) {
    const x = (col - 1.5) * .0042, z = (.5 - row) * .0042
    // A bevelled corner hits the rim. A square corner lets the ray reach the floor.
    expect(depth(x + .00149, z - .00149) > .008, `${id} 行 ${row} 列 ${col}`).toBe(keys[col] === 'D')
    expect(depth(x + .00149, z + .00149)).toBeLessThan(.0005)
  }
})

it.each(['gpu_dual5060ti','gpu_pulse9060xt'])('%s 的 6+2 在显卡卡扣侧对键，压下后八个键柱齐平，抬起只移动附加两针', async model => {
  const [gpu, plug] = await Promise.all([model, 'pcie_gpu_6p2'].map(loadModel))
  const socket = gpu.node('SLOT_gpu.pcie8'), root = plug.node('PART_ROOT')
  const six = plug.node('HANDLE_pcieGpu.body'), two = plug.node('HANDLE_pcieGpu.two')
  const pivot = plug.node('PIVOT_pcieGpu.two'), outlet = plug.node('CABLE_plug.out')
  expect(six).toBeInstanceOf(Mesh)
  expect(two).toBeInstanceOf(Mesh)
  expect(six.parent).toBe(root)
  expect(two.parent).toBe(pivot)
  expect(pivot.parent).toBe(root)
  expect(pivot.userData.raisedMm).toBeGreaterThan(0)
  // The tooth projects under the lip on the fan side when the shoulders seat.
  const sideHit = (part: Object3D, height: number, startZ: number, sign: number) => {
    const eye = socket.localToWorld(new Vector3(-.0015, height, startZ))
    const direction = new Vector3(0, 0, sign).transformDirection(socket.matrixWorld)
    const hit = new Raycaster(eye, direction, 0, .010).intersectObject(part)[0]
    return socket.worldToLocal(hit.point).z
  }
  const catchEdge = sideHit(gpu.scene, .006, .009, -1)
  socket.add(plug.scene)
  const bind = bindPose(pivot)
  const fromTip = (part: Object3D, x: number, z: number) => {
    const eye = socket.localToWorld(new Vector3(x, -.002, z))
    const up = new Vector3(0, 1, 0).transformDirection(socket.matrixWorld)
    const hit = new Raycaster(eye, up).intersectObject(part)[0]
    return hit && socket.worldToLocal(hit.point).y
  }
  for (const raised of [0, pivot.userData.raisedMm / 1000, 0]) {
    bind.setTarget({ pos: [0, raised, 0] }, true)
    gpu.scene.updateMatrixWorld(true)
    for (const [row, keys] of pcieTipRows.entries()) for (let col = 0; col < 4; col++) {
      const x = (col - 1.5) * .0042, z = (.5 - row) * .0042
      const part = col === 3 ? two : six, tip = col === 3 ? raised : 0
      expect(fromTip(part, x + .00135, z)).toBeCloseTo(tip, 4)
      expect(fromTip(part, x, z) ?? Infinity).toBeGreaterThan(tip + .0005)
      expect((fromTip(part, x + .00147, z - .00147) ?? Infinity) < tip + .0001).toBe(keys[col] === 'S')
    }
    expect(sideHit(six, .00426, .005, 1)).toBeLessThan(catchEdge)
    expect(fromTip(six, -.0021, .00675)).toBeDefined() // main latch is on the fan side
    expect(fromTip(two, .0063, .00675)).toBeUndefined()
    expect(socket.worldToLocal(worldPoint(outlet)).y).toBeGreaterThan(.019)
  }
})

it.each(catalogBuilds.filter(selection => selection.platform === 'am5'))('$platform + $gpu + $psu 的 650 mm 线可从每个共用座经罩顶走线，在两种电源朝向下接到卡顶', async selection => {
  const content = buildContent(selection)
  const [chassis, board, gpu, psu, head, plug, glass] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', graphicsCards[selection.gpu].model, powerSupplies[selection.psu].model, 'pcie_psu_8pin', 'pcie_gpu_6p2', 'case_glass_panel'].map(loadModel))
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.node('SLOT_case.psu').add(psu.scene)
  board.node('SLOT_mb.pcie16_1').add(gpu.scene)
  const obstacles = [chassis.node('Shroud roof datum.Charcoal panels'), chassis.node('Chassis.Graphite powder coat'),
    board.node('ATX PCB')] as Mesh[]
  gpu.scene.traverse(o => {
    if (o instanceof Mesh && !o.userData.name?.startsWith('HANDLE_gpu.grip')) obstacles.push(o)
  })
  gpu.node('SLOT_gpu.pcie8').add(plug.scene)
  chassis.node('SLOT_case.side').add(glass.scene)
  chassis.scene.updateMatrixWorld(true)
  expect(worldBox(plug.scene).max.y).toBeLessThan(worldBox(glass.node('HANDLE_glass.panel')).min.y)
  obstacles.push(glass.node('HANDLE_glass.panel') as Mesh)
  const route = chassis.node('ROUTE_case.shroudGpu'), hole = worldPoint(route)
  const roof = chassis.node('Shroud roof datum.Charcoal panels')
  // Shoot across the roof thickness. The bundle clears the hole, whose side lip is solid.
  const across = (y: number) => new Raycaster(new Vector3(hole.x, y, hole.z - .010),
    new Vector3(0, 0, 1), 0, .020).intersectObject(roof)
  for (const dy of [-.004, 0, .004]) expect(across(hole.y + dy)).toHaveLength(0)
  expect(across(hole.y + .015).length).toBeGreaterThan(0)
  const end = worldPoint(plug.node('CABLE_plug.out'))
  const socket = gpu.node('SLOT_gpu.pcie8')
  const offset = content.slots.find(s => s.id === 'gpu.pcie8')!.cableApproach!
  const approach = new Vector3(...offset).applyQuaternion(socket.getWorldQuaternion(new Quaternion())).toArray()
  const spec = { ...plugCableSpec(650, 8), floorY: CASE_TRAY_Y_M }
  for (const angle of [0, Math.PI]) {
    psu.scene.rotation.y = angle
    for (const port of content.slots.filter(slot => slot.id.startsWith('psu.cpuPcie'))) {
      psu.node('SLOT_' + port.id).add(head.scene)
      const outlet = head.node('CABLE_pciePsu.out')
      const free = outletReach(outlet, [route], spec.lengthM)
      expect(free).toBeGreaterThan(hole.distanceTo(end))
      const points = [worldPoint(outlet), hole, end].map(p => p.toArray())
      for (const curve of routedCurves(points, spec, approach)) {
        expect(cableIntersections(curve, spec.radiusM, obstacles)).toEqual([])
      }
    }
  }
})

it.each(rmxPanels)('$model 的 750 mm EPS 可从所有共享口经板顶开口接到板座', async ({ model, shared }) => {
  const [chassis, board, psu, plug, cpu] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', model, 'eps_psu_8pin', 'eps_cpu_4p4'].map(loadModel))
  const via = ['ROUTE_case.shroud', 'ROUTE_case.epsTop'].map(chassis.node)
  const hole = worldPoint(via[1])
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.node('SLOT_case.psu').add(psu.scene)
  board.node('SLOT_mb.atx12v1').add(cpu.scene)
  chassis.scene.updateMatrixWorld(true)
  const pcb = worldBox(board.node('ATX PCB'))
  expect(hole.z).toBeLessThan(pcb.min.z)
  expect(hole.x).toBeGreaterThan(pcb.min.x)
  expect(hole.x).toBeLessThan(pcb.getCenter(new Vector3()).x)
  expect(Math.abs(hole.y - CASE_TRAY_Y_M)).toBeLessThan(.010)
  const down = new Vector3(0, -1, 0)
  const probe = (z: number) => new Raycaster(new Vector3(hole.x, .040, z), down).intersectObject(chassis.node('Chassis'))[0].point.y
  expect(probe(hole.z)).toBeLessThan(.005) // through the EPS opening to the right panel
  expect(probe(hole.z + .020)).toBeCloseTo(CASE_TRAY_Y_M, 5)
  const end = worldPoint(cpu.node('CABLE_plug.out'))
  const spec = { lengthM: .750, radiusM: .003, liftM: .004, floorY: CASE_TRAY_Y_M }
  const sheets = ['Shroud roof datum.Charcoal panels', 'Chassis.Graphite powder coat'].map(name => chassis.node(name) as Mesh)
  const originalRotation = psu.scene.rotation.y
  try {
    for (const angle of [0, Math.PI]) {
      psu.scene.rotation.y = angle
      for (const i of shared.keys()) {
        psu.node('SLOT_psu.cpuPcie' + (i + 1)).add(plug.scene)
        const outlet = plug.node('CABLE_epsPsu.out')
        expect(outletReach(outlet, via, spec.lengthM)).toBeGreaterThan(hole.distanceTo(end))
        const points = [worldPoint(outlet), ...via.map(worldPoint), end].map(p => p.toArray())
        const [bay, behind, toBoard] = routedCurves(points, spec)
        for (const curve of [bay, behind, toBoard]) {
          expect(cableIntersections(curve, spec.radiusM, sheets), `座 ${i+1}、电源 ${angle} rad`).toEqual([])
        }
        for (const p of behind.getSpacedPoints(100)) {
          if (p.z >= pcb.min.z && p.z <= pcb.max.z) expect(p.y + spec.radiusM).toBeLessThan(pcb.min.y)
        }
      }
    }
    // With the shroud bend omitted the span from the flipped PSU crosses the mounted PCB.
    psu.scene.rotation.y = Math.PI
    psu.node('SLOT_psu.cpuPcie' + shared.length).add(plug.scene)
    const direct = [worldPoint(plug.node('CABLE_epsPsu.out')), hole, end].map(p => p.toArray())
    const [throughBoard] = routedCurves(direct, spec)
    expect(cableIntersections(throughBoard, spec.radiusM, [board.node('ATX PCB') as Mesh])).not.toHaveLength(0)
  } finally {
    psu.scene.rotation.y = originalRotation
  }
})

it('九柱的支承面、实钻孔的圆心和八颗螺丝在落平姿态对齐', async () => {
  const [chassis, board, screws, plain, locator] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', 'mb_screws', 'standoff', 'standoff_locator'].map(loadModel))
  const tray = chassis.node('SLOT_case.tray')
  tray.add(board.scene)
  board.node('SLOT_mb.screws').add(screws.scene)
  chassis.scene.updateMatrixWorld(true)
  const pcb = board.node('ATX PCB') as Mesh
  const pcbBottom = worldBox(pcb).min.y
  const vertices = pcb.geometry.getAttribute('position')
  for (const [hole, [x, row]] of Object.entries(caseDrills)) {
    const slot = chassis.node('SLOT_case.hole.' + hole), base = worldPoint(slot)
    const drawingPoint = tray.localToWorld(new Vector3((x-122)/1000, 0, (row-152.5)/1000))
    expect(Math.hypot(drawingPoint.x-base.x, drawingPoint.z-base.z), hole).toBeLessThanOrEqual(.0002)
    expect(slot.parent).toBe(chassis.node('PIVOT_case.storageStand'))
    expect(new Vector3(0, 1, 0).transformDirection(slot.matrixWorld).y).toBeCloseTo(1, 6)
    // Measure the hole wall itself. A missing hole or an off-centre rim fails.
    const rim = new Box3()
    for (let i = 0; i < vertices.count; i++) {
      const p = pcb.localToWorld(new Vector3().fromBufferAttribute(vertices, i))
      if (Math.hypot(p.x - base.x, p.z - base.z) < .003) rim.expandByPoint(p)
    }
    const center = rim.getCenter(new Vector3())
    expect(rim.getSize(new Vector3()).x, hole).toBeCloseTo(.0041, 3)
    expect(Math.hypot(center.x - base.x, center.z - base.z), hole).toBeLessThanOrEqual(.0002)
    const post = hole === 'H' ? locator : plain
    const body = post.node('HANDLE_standoff.body')
    const pivot = post.node('PIVOT_standoff.body')
    expect(body.parent).toBe(pivot)
    expect(pivot.parent).toBe(post.node('PART_ROOT'))
    expect(pivot.userData).toMatchObject({ turns: 3, pitchMm: .79375, estimatedStudLengthMm: 3 })
    const height = post.node('PART_ROOT').userData.heightMm / 1000
    expect(Math.abs(base.y + height - pcbBottom), hole).toBeLessThanOrEqual(.00005)
    // Shoot down onto the hex shoulder, outside the pin and the threaded bore.
    const ray = new Raycaster(new Vector3(.00228, .02, 0), new Vector3(0, -1, 0))
    expect(ray.intersectObject(body)[0].point.y).toBeCloseTo(height, 5)
    if (hole === 'H') {
      expect(worldBox(body).max.y).toBeGreaterThan(height)
    } else {
      const screw = worldPoint(screws.node('PIVOT_mbScrew.' + hole))
      expect(Math.hypot(screw.x - center.x, screw.z - center.z), hole).toBeLessThanOrEqual(.0002)
      expect(worldBox(body).max.y).toBeCloseTo(height, 5)
    }
  }
})

it('microATX 三个额外孔的安装面、孔轴与板下标记符合落平的模型', async () => {
  const [chassis, board] = await Promise.all(['case_north', 'motherboard_am5_atx'].map(loadModel))
  const tray = chassis.node('SLOT_case.tray')
  tray.add(board.scene)
  chassis.scene.updateMatrixWorld(true)
  const pcb = board.node('ATX PCB')
  const pcbBounds = worldBox(pcb)
  const steel = chassis.node('Chassis')
  const up = new Vector3(0, 1, 0), down = new Vector3(0, -1, 0)
  // Intel microATX 1.2, figs. 2–3, measured from the PCB's upper-left corner (mm).
  const nominal = { B: [10.16, 209.55], R: [165.10, 229.87], S: [165.10, 209.55] }
  const underBoard: string[] = []
  for (const [hole, [x, row]] of Object.entries(nominal)) {
    const slot = chassis.node('SLOT_case.hole.' + hole)
    expect(slot, hole).toBeDefined()
    expect(slot.parent).toBe(chassis.node('PIVOT_case.storageStand'))
    const base = worldPoint(slot)
    expect(up.clone().transformDirection(slot.matrixWorld).distanceTo(up), hole).toBeLessThan(1e-6)
    expect((base.x - pcbBounds.min.x) * 1000, hole).toBeCloseTo(x, 2)
    expect((base.z - pcbBounds.min.z) * 1000, hole).toBeCloseTo(row, 2)
    for (const id of Object.keys(caseDrills)) {
      const drill = worldPoint(chassis.node('SLOT_case.hole.' + id))
      expect(Math.hypot(base.x - drill.x, base.z - drill.z), hole + '/' + id).toBeGreaterThanOrEqual(.004)
    }
    // Probe the actual case mesh. The stud fits through the bore and its shoulder seats on the lip.
    const above = base.clone().addScaledVector(up, .003)
    const probe = (offset: number) => new Raycaster(above.clone().setX(base.x + offset), down, 0, .006)
    expect(probe(0).intersectObject(steel), hole).toHaveLength(0)
    expect(probe(.0022).intersectObject(steel)[0]?.point.y, hole).toBeCloseTo(base.y, 6)
    const below = base.clone().addScaledVector(down, .003)
    const underside = (offset: number) =>
      new Raycaster(below.clone().setX(base.x + offset), up, 0, .003).intersectObject(steel)[0].point.y
    expect(underside(.0022), hole).toBeLessThan(underside(.004))

    if (new Raycaster(base, up).intersectObject(pcb).length) underBoard.push(hole)
  }
  expect(atxHoles).toEqual([...screwHoles, 'H'])
  expect([...extraHoles].sort()).toEqual(Object.keys(nominal).sort())
  expect(underBoard).toEqual(['B', 'R', 'S'])
  expect([...extraHolesUnderBoard].sort()).toEqual(underBoard)
  const slots = (await readGlbNodeNames('public/models/case_north.glb')).filter(name => name.startsWith('SLOT_case.hole.'))
  expect(slots.sort()).toEqual([...atxHoles, ...extraHoles].map(id => 'SLOT_case.hole.' + id).sort())
})

it('落平的预装 I/O 外框进入真实机尾开口，塔顶离关闭玻璃内面至少 20 mm', async () => {
  const [chassis, board, tower, glass] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', 'cooler_ba120se', 'case_glass_panel'].map(loadModel))
  chassis.node('SLOT_case.tray').add(board.scene)
  board.node('SLOT_mb.cooler.tower').add(tower.scene)
  chassis.node('SLOT_case.side').add(glass.scene)
  chassis.scene.updateMatrixWorld(true)
  const shield = worldBox(board.node('Integrated I-O shield'))
  const rear = chassis.node('Rear bulkhead') as Mesh
  const rearBounds = worldBox(rear)
  expect(shield.min.x).toBeLessThan(rearBounds.max.x)
  expect(shield.max.x).toBeGreaterThan(rearBounds.min.x)
  // Recover the four aperture corners from the stamped rear sheet around the shield.
  const corners = new Box3(), vertices = rear.geometry.getAttribute('position')
  for (const y of [shield.min.y, shield.max.y]) for (const z of [shield.min.z, shield.max.z]) {
    let found = false
    for (let i = 0; i < vertices.count; i++) {
      const p = rear.localToWorld(new Vector3().fromBufferAttribute(vertices, i))
      if (Math.hypot(p.y - y, p.z - z) < .003) { corners.expandByPoint(p); found = true }
    }
    expect(found).toBe(true)
  }
  expect(corners.getSize(new Vector3()).z).toBeCloseTo(.15875, 6)
  expect(corners.getSize(new Vector3()).y).toBeCloseTo(.04445, 6)
  for (const axis of ['y', 'z'] as const) {
    expect(shield.min[axis]).toBeGreaterThan(corners.min[axis])
    expect(shield.max[axis]).toBeLessThan(corners.max[axis])
  }
  expect(worldBox(glass.node('HANDLE_glass.panel')).min.y - worldBox(tower.scene).max.y)
    .toBeGreaterThanOrEqual(.020)
})

it('电源和转接框停在机尾一侧，与机箱、玻璃、主板、挂钩座、M.2 散热片及倒置塔体的桌面范围逐对分离', async () => {
  const [bench, board, tower, chassis, glass] = await Promise.all(
    ['bench', 'motherboard_am5_atx', 'cooler_ba120se', 'case_north', 'case_glass_panel'].map(loadModel))
  chassis.scene.position.set(...caseModel.position)
  bench.node('SLOT_bench.glassDesk').add(glass.scene)
  for (const end of ['T', 'B']) {
    const pivot = glass.node('PIVOT_glass.screw' + end)
    pivot.position.y += pivot.userData.turns * pivot.userData.pitchMm / 1000
  }
  bench.node('SLOT_mb.cooler.towerDesk').add(tower.scene)
  bench.node('SLOT_desk.board').add(board.scene)
  bench.scene.updateMatrixWorld(true)
  const items = [worldBox(chassis.scene), worldBox(glass.scene), worldBox(board.scene), worldBox(tower.scene)]
  expect(items[1].min.y).toBeCloseTo(-.0002, 6)
  for (const end of ['N', 'S']) {
    const hook = board.node('PIVOT_mb.cooler.hook' + end)
    bindPose(hook).setTarget(hook.userData.desk, true)
    items.push(worldBox(hook))
  }
  items.push(worldBox(placeCoverOnDesk(board)))
  for (const [model, socket] of [['psu_rm850x', 'psuDesk'], ['psu_bracket', 'bracketDesk']]) {
    const part = await loadModel(model)
    bench.node('SLOT_bench.' + socket).add(part.scene)
    if (socket === 'bracketDesk') {
      for (const end of ['T', 'B']) {
        const thumb = part.node('PIVOT_psuBracket.thumb' + end)
        thumb.position.y += thumb.userData.turns * thumb.userData.pitchMm / 1000
      }
    }
    const box = worldBox(part.scene)
    expect(box.max.x).toBeLessThan(items[0].min.x)
    expect(box.min.y).toBeCloseTo(-.0002, 5)
    items.push(box)
  }
  for (const index of [2, 3]) {
    const cover = await loadModel('pci_cover')
    bench.node('SLOT_bench.pciCoverDesk' + index).add(cover.scene)
    cover.scene.updateWorldMatrix(true, true)
    const box = worldBox(cover.scene)
    expect(box.min.y).toBeCloseTo(-.0002, 6)
    const landing = worldPoint(bench.node('SLOT_bench.pciCoverDesk' + index))
    const tray = new Vector3(...caseModel.position).add(new Vector3(...caseModel.trayOrigin)).toArray()
    for (const [w, h] of benchCanvases) {
      expectInFrame(box, framedCamera(w, h, true, 'case', tray), '机箱取景 ' + index)
      expectInFrame(w > 640 ? box : new Box3(landing, landing), framedCamera(w, h, false), '默认取景 ' + index)
      expectInFrame(box, framedCamera(w, h, true, 'board', tray), '板已入箱 ' + index)
    }
    items.push(box)
  }
  for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) {
    expect(a.max.x < b.min.x || b.max.x < a.min.x || a.max.z < b.min.z || b.max.z < a.min.z).toBe(true)
  }
})

it('机箱与关闭玻璃让开六种画布下桌面主板把手的视线', async () => {
  const [chassis, glass, board] = await Promise.all(['case_north', 'case_glass_panel', 'motherboard_am5_atx'].map(loadModel))
  chassis.scene.position.set(...caseModel.position)
  chassis.node('SLOT_case.side').add(glass.scene)
  chassis.scene.updateMatrixWorld(true)
  const handles: Object3D[] = []
  board.scene.traverse(node => { if (node.userData.name?.startsWith('HANDLE_')) handles.push(node) })
  expect(handles.length).toBeGreaterThan(0)
  const closedCase = worldBox(chassis.scene)
  for (const [width, height] of benchCanvases) for (const wide of [false, true]) {
    const { position } = framedCamera(width, height, wide)
    expect(closedCase.distanceToPoint(position), width + '×' + height).toBeGreaterThanOrEqual(.05)
    for (const handle of handles) {
      const sight = worldBox(handle).getCenter(new Vector3()).sub(position)
      const ray = new Raycaster(position, sight.clone().normalize(), 0, sight.length())
      expect(ray.intersectObject(chassis.scene), `${width}×${height} ${handle.userData.name}`).toHaveLength(0)
    }
  }
})

it('机箱取景在六种画布内完整展示箱体、停放玻璃及桌面主板', async () => {
  const [bench, board, chassis, glass] = await Promise.all(
    ['bench', 'motherboard_am5_atx', 'case_north', 'case_glass_panel'].map(loadModel))
  chassis.scene.position.set(...caseModel.position)
  bench.node('SLOT_desk.board').add(board.scene)
  bench.node('SLOT_bench.glassDesk').add(glass.scene)
  for (const end of ['T', 'B']) {
    const pivot = glass.node('PIVOT_glass.screw' + end)
    pivot.position.y += pivot.userData.turns * pivot.userData.pitchMm / 1000
  }
  bench.scene.updateMatrixWorld(true)
  const boxes = [worldBox(chassis.scene), worldBox(glass.scene), worldBox(board.scene)]
  for (const [width, height] of benchCanvases) {
    for (const origin of [undefined, worldPoint(chassis.node('SLOT_case.tray')).toArray()]) {
      const camera = framedCamera(width, height, true, 'case', origin)
      expect(camera.fov).not.toBe(55)
      for (const box of boxes) expectInFrame(box, camera, width + '×' + height)
    }
  }
})

function checkArc(stage: GestureStage, handle: Object3D, cameras: { width: number; height: number; camera: PerspectiveCamera }[],
  from = stage.live[0]?.from ?? {}, minRadius = MIN_TURN_RADIUS_PX) {
  const forward = new Vector3(0, 0, 1)
  const pivot = turnPivot(handle)
  const binding = bindPose(pivot)
  binding.setTarget(from, true)
  const center = worldPoint(pivot)
  handle.updateWorldMatrix(true, false)
  const normal = new Vector3(...stage.axis).transformDirection(handle.matrixWorld).multiplyScalar(-stage.turn!)
  const orientation = new Quaternion().setFromUnitVectors(forward, normal)
  for (const { width, height, camera } of cameras) {
    const ndc = center.clone().project(camera)
    const pixel = center.distanceTo(ndc.clone().add(new Vector3(2 / width, 0, 0)).unproject(camera))
    const radius = (stage.turnRadiusPx ?? TURN_GUIDE_RADIUS_PX) * pixel
    let shortest = Infinity, maxNdc = 0
    for (let degree = 0; degree <= 270; degree += 2) {
      const angle = degree * Math.PI / 180
      const p = new Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(radius)
        .applyQuaternion(orientation).add(center).project(camera)
      shortest = Math.min(shortest, Math.hypot((p.x - ndc.x) * width / 2, (p.y - ndc.y) * height / 2))
      maxNdc = Math.max(maxNdc, Math.abs(p.x), Math.abs(p.y))
    }
    const label = stage.id + ' ' + width + '×' + height
    expect(shortest, label).toBeGreaterThanOrEqual(minRadius)
    expect(maxNdc, label).toBeLessThanOrEqual(1)
  }
  binding.setTarget({}, true)
}

it('机箱取景中，手拧螺丝、主板螺丝和螺丝柱的整条引导弧都达到最小转圈半径', async () => {
  const [chassis, board, glass, screws, plain, locator] = await Promise.all(
    ['case_north', 'motherboard_am5_atx', 'case_glass_panel', 'mb_screws', 'standoff', 'standoff_locator'].map(loadModel))
  chassis.scene.position.set(...caseModel.position)
  chassis.node('SLOT_case.tray').add(board.scene)
  chassis.node('SLOT_case.side').add(glass.scene)
  board.node('SLOT_mb.screws').add(screws.scene)
  const trayOrigin = worldPoint(chassis.node('SLOT_case.tray')).toArray()
  for (const stage of am5Content.gestures.filter(s => s.turn && (s.part === 'glassPanel' || s.part === 'mbScrews'))) {
    const isGlass = stage.part === 'glassPanel'
    checkArc(stage, (isGlass ? glass : screws).node(stage.handle), caseCameras(trayOrigin, isGlass))
  }
  const cameras = benchCanvases.flatMap(([width, height]) => [undefined, trayOrigin].map(origin => ({
    width, height, camera: framedCamera(width, height, false, 'case', origin),
  })))
  for (const hole of [...atxHoles, ...extraHoles]) {
    const slot = 'case.hole.' + hole
    for (const part of am5Content.parts.filter(p => p.kind === 'standoff')) {
      const model = part.model === 'standoff_locator' ? locator : plain
      chassis.node('SLOT_' + slot).add(model.scene)
      const strokes = am5Content.gestures.filter(s => s.turn && s.part === part.id && s.action?.startsWith(slot + '.to'))
      expect(strokes, slot + ' ' + part.id).toHaveLength(6)
      for (const stage of strokes) checkArc(stage, model.node(stage.handle), cameras)
    }
  }
})

it('电源装配手势在六种画布达到最小行程和转圈半径', async () => {
  const loosen = psuThumbIds.flatMap(id => turns(id, 1, 0))
  const pull = [...loosen, doAction('psu.bracket.pull')]
  const looseScrews = [...pull, put('psuBracket', 'psu.bracket'), put('psuScrews', 'psu.screws')]
  const startedScrews = [...looseScrews, ...psuScrewIds.flatMap(id => turns(id, 1))]
  const fit = [...startedScrews, ...psuScrewIds.flatMap(id => turns(id, 2))]
  // In the PSU lesson the motherboard is still on the bench.
  const cameras = benchCanvases.map(([width, height]) => ({ width, height, camera: framedCamera(width, height, false, 'case') }))
  const states = [[], psuThumbIds.flatMap(id => turns(id, 1)), loosen, pull, looseScrews, startedScrews, ...([0, 180] as const).flatMap(rotation => {
    const staged = [...fit, put('psu', 'case.psu', rotation)]
    return [[...fit, put('psu', 'bench.psuDesk', rotation)], staged, [...staged, { type: 'do', action: 'case.psu.push' } as const]]
  })]
  for (const actions of states) {
    const state = demoState(am5Content, { base: 's.psuBracketScrews', actions }), build = await loadBuild(state)
    const area = psuWorkArea({ build: state })
    const views = [...cameras, ...benchCanvases.map(([width, height]) => ({
      width, height, camera: framedCamera(width, height, true, 'case', undefined, false, area),
    }))]
    for (const stage of am5Content.gestures.filter(s => ['psu', 'psuBracket', 'psuScrews'].includes(s.part) && evalCond(s.when, state))) {
      const handle = build.node(stage.part, stage.handle)
      if (stage.turn) {
        checkArc(stage, handle, views, {}) // loadBuild applied the current turn pose.
        continue
      }
      const outward = stage.action === 'psu.bracket.pull' || stage.action === 'case.psu.pull'
      if (stage.action) expect(new Vector3(...stage.axis).transformDirection(handle.matrixWorld).x, stage.id).toBeCloseTo(outward ? -1 : 1)
      for (const { width, height, camera } of views) {
        const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
        const axis = screenAxis(stage, handle, gripPoint(handle), camera, canvas)
        expect(axis?.lengthPx ?? 0, stage.id + ' ' + width + '×' + height).toBeGreaterThanOrEqual(MIN_AXIS_PX)
      }
    }
  }
})

function seatedBoardState(base = 'initial', extra: Action[] = []) {
  const docking = ['s.casePanelScrews', 's.casePanelOff', 's.boardIntoCase', 's.boardSeat']
    .flatMap(id => am5Content.steps.find(step => step.id === id)!.solution)
  return demoState(am5Content, { base, actions: [...docking, ...extra] })
}

function caseCameras(trayOrigin: Vec3, glassMounted: boolean) {
  // The glass can be operated before installing the board or after remounting the panel.
  const locations = glassMounted ? [undefined, trayOrigin] : [trayOrigin]
  return benchCanvases.flatMap(([width, height]) => locations.map(origin => ({
    width, height, label: 'case', camera: framedCamera(width, height, false, 'case', origin, glassMounted),
  })))
}

it('侧板、主板和跨桌面手势在可用取景中都有至少 24 px 行程', async () => {
  const stages = am5Content.gestures.filter(s => !s.turn &&
    (s.id.startsWith('case.glass.') || s.id.startsWith('case.board.') || s.id.endsWith('.inCase')))
  const act = (action: string): Action => ({ type: 'do', action })
  const states = [
    stateForStep(am5Content, 's.casePanelScrews'), stateForStep(am5Content, 's.casePanelOff'),
    demoState(am5Content, { base: 's.casePanelOff', actions: [act('case.glass.slide')] }),
    demoState(am5Content, { base: 's.casePanelOff', actions: [act('case.glass.slide'), act('case.glass.tilt')] }),
    stateForStep(am5Content, 's.boardSeat'),
    demoState(am5Content, { base: 's.boardSeat', actions: [act('case.board.push')] }),
    demoState(am5Content, { base: 's.boardIntoCase', actions: [...turns('case.hole.H', 2, 1, 0),
      { type: 'remove', part: 'standoff.H' }, put('motherboard', 'case.tray'), act('case.board.push')] }),
    ...[true, false].map(tight => {
      const state = demoState(am5Content, { base: 's.boardIntoCase', actions: [...turns('case.hole.H', 2, 1, 0),
        { type: 'remove', part: 'standoff.H' }, put('standoff.spare', 'case.hole.H'), ...turns('case.hole.H', 1, 2, 3),
        put('motherboard', 'case.tray'), act('case.board.push')] })
      // Existing links can have a loose support beneath a board.
      if (!tight) Object.assign(state.flags, { 'case.hole.H.turn3': false, 'case.hole.H.turn2': true })
      return state
    }),
    stateForStep(am5Content, 's.mbScrewsPlace'),
    ...['s.coolerHooks', 's.coolerSpacers', 's.m2Heatsink', 's.m2Pad', 's.m2Lock'].map(base => seatedBoardState(base)),
    seatedBoardState('s.m2Insert', [{ type: 'place', part: 'm2ssd', slot: 'mb.m2_1', rotation: 0 }]),
    seatedBoardState('s.m2Lock', [act('m2.ssd.press')]),
  ]
  const measured = new Set<string>()
  for (const state of states) {
    const build = await loadBuild(state)
    const trayOrigin = worldPoint(build.node('case', 'SLOT_case.tray')).toArray()
    for (const stage of stages.filter(s => !measured.has(s.id) && evalCond(s.when, state))) {
      const handle = build.node(stage.part, stage.handle)
      const glass = stage.part === 'glassPanel'
      const cameras = caseCameras(trayOrigin, glass)
      if (!glass) {
        for (const [width, height] of benchCanvases) for (const towerOut of [false, true]) {
          cameras.push({ width, height, label: towerOut ? 'board 55°' : 'board 39°',
            camera: framedCamera(width, height, towerOut, 'board', trayOrigin) })
        }
      }
      for (const { width, height, label, camera } of cameras) {
        const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
        const axis = screenAxis(stage, handle, gripPoint(handle), camera, canvas)
        expect(axis?.lengthPx ?? 0, stage.id + ' ' + label + ' ' + width + '×' + height).toBeGreaterThanOrEqual(MIN_AXIS_PX)
      }
      measured.add(stage.id)
    }
  }
  expect(measured).toEqual(new Set(stages.map(s => s.id)))
})

// A ray through a hollow handle's bounding-box centre can pass through its opening.
// Sample projected points on the actual triangles and require a first hit on the handle.
function reachable(handle: Object3D, meshes: Mesh[], camera: PerspectiveCamera) {
  const ray = new Raycaster(), screen = new Vector2()
  const firstHits = new Set<string>()
  const points = [worldBox(handle).getCenter(new Vector3())]
  handle.traverseVisible(n => {
    if (!(n instanceof Mesh)) return
    const geo = n.geometry, vertices = geo.getAttribute('position'), index = geo.index
    const count = Math.floor((index?.count ?? vertices.count) / 3)
    for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 100))) {
      const center = new Vector3()
      for (let j = 0; j < 3; j++) center.add(new Vector3().fromBufferAttribute(vertices, index?.getX(3 * i + j) ?? 3 * i + j))
      points.push(n.localToWorld(center.divideScalar(3)))
    }
  })
  for (const point of points) {
    const p = point.project(camera)
    if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1) continue
    ray.setFromCamera(screen.set(p.x, p.y), camera)
    const first = ray.intersectObjects(meshes, false)[0]?.object
    let hit = first
    while (hit && hit !== handle && !hit.userData.name?.startsWith('HANDLE_')) hit = hit.parent!
    if (hit === handle) return ''
    if (first) firstHits.add(first.userData.name ?? first.name)
  }
  return [...firstHits].join(', ') || 'no hit within NDC'
}

function pickingObstructions(handles: Object3D[], scene: Object3D, views: { label: string; camera: PerspectiveCamera }[]) {
  const meshes: Mesh[] = [], failures: string[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  for (const { label, camera } of views) for (const handle of handles) {
    const obstruction = reachable(handle, meshes, camera)
    if (obstruction) failures.push(handle.userData.name + ' ' + label + ' → ' + obstruction)
  }
  return failures
}

it.each([0, 180] as const)('桌面取景中，六种画布都完整容纳旋转 %i° 的电源入仓预备位', async rotation => {
  const base = 's.psuInsert'
  const desk = stateForStep(am5Content, base)
  const draggedPart = am5Content.parts.find(p => p.id === 'psu')!
  const area = psuWorkArea({ build: desk, draggedPart })
  expect(area).toBe('desk')
  const staged = await loadBuild(demoState(am5Content, { base, actions: [put('psu', 'case.psu', rotation)] }))
  const box = worldBox(staged.node('psu', 'PART_ROOT'))
  for (const [width, height] of benchCanvases) {
    const camera = framedCamera(width, height, true, 'case', undefined, false, area)
    expectInFrame(box, camera, width + '×' + height)
  }
})

it('电源安装时，六种画布都能看清机尾两个落点并直接点到抓手、转接框和每颗螺丝', async () => {
  const grips = ['psu.gripN', 'psu.gripS']
  const frame = 'psuBracket.frame'
  const fixtures: { base: string; actions?: Action[]; handles: Record<string, string[]> }[] = [
    { base: 's.psuBracketScrews', handles: { psuBracket: psuThumbIds } },
    { base: 's.psuBracketOff', handles: { psuBracket: [frame, ...psuThumbIds] } },
    { base: 's.psuBracketOff', actions: [doAction('psu.bracket.pull')], handles: { psuBracket: [frame] } },
    { base: 's.psuBracketOn', handles: { psuBracket: [frame], psu: grips } },
    { base: 's.psuScrews', actions: [put('psuScrews', 'psu.screws')], handles: { psuScrews: psuScrewIds } },
    { base: 's.psuInsert', handles: { psu: grips, psuScrews: psuScrewIds } },
    { base: 's.psuInsert', actions: [put('psu', 'case.psu')], handles: { psu: grips } },
    { base: 's.psuBracketLock', handles: { psuBracket: psuThumbIds, psu: grips } },
    { base: 's.psuInsert', actions: [put('psu', 'case.psu', 180), doAction('case.psu.push')],
      handles: { psuBracket: psuThumbIds, psu: grips } },
  ]
  const failures: string[] = []
  for (const { base, actions = [], handles } of fixtures) {
    const state = demoState(am5Content, { base, actions })
    const build = await loadBuild(state), meshes: Mesh[] = []
    build.scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
    const psuArea = psuWorkArea({ build: state, step: nextStep(am5Content, state) })
    const parts = ['psu', 'psuBracket', 'case', 'motherboard', 'glassPanel']
    const bounds = parts.map(part => worldBox(build.node(part, 'PART_ROOT')))
    const targets = Object.entries(handles).flatMap(([part, ids]) => ids.map(id => build.node(part, 'HANDLE_' + id)))
    for (const [width, height] of benchCanvases) {
      const camera = framedCamera(width, height, true, 'case', undefined, false, psuArea)
      const label = base + ' ' + width + '×' + height
      bounds.forEach((box, i) => expectInFrame(box, camera, label + ' ' + parts[i]))
      for (const handle of targets) {
        const obstruction = reachable(handle, meshes, camera)
        if (obstruction) failures.push(label + ' ' + handle.name + ' → ' + obstruction)
      }
      // Slot markers do not receive pointer hits. Probe the line of sight to each empty snap origin.
      for (const slot of ['bench.bracketDesk', 'bench.psuDesk']) {
        if (evalCond({ occupied: slot }, state)) continue
        const point = worldPoint(build.node('bench', 'SLOT_' + slot))
        expectInFrame(new Box3(point, point), camera, label + ' ' + slot)
        const ndc = point.clone().project(camera), ray = new Raycaster()
        ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
        ray.far = point.distanceTo(camera.position)
        const first = ray.intersectObjects(meshes, false)[0]
        if (first) failures.push(label + ' ' + slot + ' → ' + first.object.name)
      }
    }
  }
  expect(failures).toEqual([])
})

it.each(extraHoles)('主板仍在桌面时，六种画布的机箱取景都能直接点到九个支点和额外孔 %s 里的柱身', async hole => {
  const slot = 'case.hole.' + hole, extraPart = 'standoff.spare'
  const state = demoState(am5Content, { base: 's.boardIntoCase', actions: [
    put(extraPart, slot), ...turns(slot, 1, 2, 3),
  ] })
  const build = await loadBuild(state)
  const meshes: Mesh[] = []
  build.scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  for (const [width, height] of benchCanvases) {
    // At s.boardIntoCase the tower cooler is already installed on the desk board, so towerOut is true.
    const camera = framedCamera(width, height, true, 'case')
    for (const part of [...atxHoles.map(h => 'standoff.' + h), extraPart]) {
      const handle = build.node(part, 'HANDLE_standoff.body')
      expect(reachable(handle, meshes, camera), part + ' ' + width + '×' + height).toBe('')
    }
  }
})

it('主板落平后，两种取景都能直接点到板上把手、八颗安装螺丝和侧板手拧螺丝', async () => {
  const build = await loadBuild(seatedBoardState())
  const board = build.node('motherboard', 'PART_ROOT'), tray = build.node('case', 'SLOT_case.tray')
  const origin = worldPoint(tray).toArray()
  const cameras = (towerOut: boolean, glassMounted: boolean) => benchCanvases.flatMap(([w, h]) => (['board', 'case'] as const).map(kind => ({
    label: kind + ' ' + w + '×' + h, camera: framedCamera(w, h, towerOut, kind, origin, glassMounted),
  })))
  const failures: string[] = []
  function check(handles: Object3D[], scene: Object3D, towerOut = false, glassMounted = false) {
    failures.push(...pickingObstructions(handles, scene, cameras(towerOut, glassMounted)))
  }
  const handles: Object3D[] = []
  board.traverse(n => { if (n.userData.name?.startsWith('HANDLE_')) handles.push(n) })
  const film = build.node('motherboard', 'HANDLE_mb.m2_1.film'), latch = build.node('motherboard', 'HANDLE_mb.m2_1.latch')
  const cover = build.node('motherboard', 'HANDLE_mb.socket.storeCover')
  check(handles.filter(h => h !== film && h !== latch && h !== cover), build.scene)
  const raised = await loadBuild(seatedBoardState('s.storeCover'))
  check([raised.node('motherboard', cover.userData.name)], raised.scene)
  // Test installed parts before subsequent layers cover their handles.
  for (const [step, parts] of [
    ['s.m2Insert', ['ram1', 'ram2', 'm2pad']],
    ['s.m2Lock', ['m2ssd']],
    ['s.coolerBrackets', ['coolerSpacers']],
    ['s.coolerBracketScrews', ['coolerBracketW', 'coolerBracketE']],
    ['s.coolerSprings', ['cooler']],
    ['s.coolerClips', ['coolerFan']],
  ] as const) {
    const mounted = seatedBoardState(step)
    const fixture = await loadBuild(mounted), targets: Object3D[] = []
    for (const part of parts) fixture.node(part, 'PART_ROOT').traverseVisible(n => {
      if (n.userData.name?.startsWith('HANDLE_')) targets.push(n)
    })
    expect(targets.length, step).toBeGreaterThanOrEqual(parts.length)
    check(targets, fixture.scene, !!mounted.placements.cooler)
  }
  const assembled = await loadBuild(stateForStep(am5Content, 's.mbScrewsTighten'))
  check([...boardGrips.map(id => assembled.node('motherboard', id)), assembled.node('coolerFanPlug', 'HANDLE_plug.body'),
    ...screwHoles.map(h => assembled.node('mbScrews', 'HANDLE_' + boardScrew(h)))], assembled.scene, true)
  // Parking the cover exposes the thermal liner on the desk and the Q-Latch on the board.
  const parked = await loadBuild(seatedBoardState('s.m2Pad'))
  check([parked.node('motherboard', 'HANDLE_mb.m2_1.heatsink'),
    ...[film, latch].map(n => parked.node('motherboard', n.userData.name))], parked.scene)
  const hooks = await loadBuild(seatedBoardState('s.coolerSpacers'))
  check(['N', 'S'].map(end => hooks.node('motherboard', 'HANDLE_mb.cooler.hook' + end)), hooks.scene)
  const bareCpu = await loadBuild(seatedBoardState('s.coolerPaste'))
  check([bareCpu.node('cpu', 'Integrated heat spreader')], bareCpu.scene)
  const usedPaste = await loadBuild(seatedBoardState('s.coolerSprings', [put('cooler', towerDesk)]))
  check([usedPaste.node('cpu', 'PIVOT_cpu.paste.used')], usedPaste.scene, true)
  // Remount the closed glass before testing its captive heads.
  const closed = await loadBuild(demoState(am5Content, { base: 's.glassOn', actions: [
    { type: 'place', part: 'glassPanel', slot: 'case.side', rotation: 0 },
    { type: 'do', action: 'case.glass.flatten' }, { type: 'do', action: 'case.glass.close' },
    ...thumbScrews.flatMap(id => [1, 2].map(k => ({ type: 'do' as const, action: id + '.to' + k }))),
  ] }))
  check(thumbScrews.map(id => closed.node('glassPanel', 'HANDLE_' + id)), closed.scene, true, true)
  expect(failures).toEqual([])
})

const boardCableEnds = [
  { part: 'epsCpu', step: 's.epsCpu', slot: 'mb.atx12v1', halfWidth: .009 },
  { part: 'atx24Mb', step: 's.atx24Mb', slot: 'mb.atxPwr', halfWidth: .026 },
]
it.each(boardCableEnds.flatMap(end => ['hanging', 'connected'].map(pose => ({ ...end, pose }))))(
  '板上线头 $part（$pose）在六种主板取景下均可直接抓取', async ({ part, step, slot, halfWidth, pose }) => {
  const state = demoState(am5Content, { base: step, actions: pose === 'connected' ? [put(part, slot)] : [] })
  const { scene, node } = await loadBuild(state)
  const grip = 'HANDLE_' + part + '.body'
  const handle = pose === 'hanging' ? (await hangCableEnd(part, state, node)).node(grip) : node(part, grip)
  await hangCableEnd('pcieGpu', state, node)
  // The other loose board end remains in the scene during this step, too.
  for (const other of boardCableEnds.filter(end => end.part !== part && !state.placements[end.part])) {
    await hangCableEnd(other.part, state, node)
  }
  if (pose === 'hanging') {
    const housing = worldBox(handle), surface = worldPoint(node('case', 'SLOT_case.hole.F')).y
    expect(housing.min.y).toBeCloseTo(surface, 5)
    expect(housing.getSize(new Vector3()).y).toBeLessThan(.013) // 9.6 mm housing plus its upward-facing latch.
    expect(housing.intersectsBox(worldBox(node('motherboard', 'ATX PCB')))).toBe(false)
  }
  const meshes: Mesh[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  const origin = worldPoint(node('case', 'SLOT_case.tray')).toArray()
  for (const [width, height] of benchCanvases) {
    const camera = framedCamera(width, height, true, 'board', origin)
    expectInFrame(worldBox(handle), camera, pose)
    expect(reachable(handle, meshes, camera), width + '×' + height).toBe('')
    if (pose === 'hanging') {
      const socket = node('motherboard', 'SLOT_' + slot)
      const point = worldPoint(socket), ndc = point.clone().project(camera), ray = new Raycaster()
      ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
      const first = ray.intersectObjects(meshes, false)[0]
      expect(first, slot).toBeDefined()
      const local = socket.worldToLocal(first.point.clone())
      expect(Math.abs(local.x)).toBeLessThan(halfWidth)
      expect(Math.abs(local.z)).toBeLessThan(.005)
      expect(local.y).toBeGreaterThan(-.0005)
      expect(local.y).toBeLessThan(.01)
    }
  }
})

const psuCableMounts = ['bench.psuDesk', 'case.psu'].flatMap(slot => ([0, 180] as const).map(rotation => ({ slot, rotation })))
const psuPickingMounts = psuCableMounts.flatMap(mount => Object.values(powerSupplies).map(psu => ({ ...mount, psu: psu.id })))
it.each(psuPickingMounts)('$psu 在 $slot 旋转 $rotation° 的 EPS 头和所有 CPU / PCIe 口在六种机箱取景下可见', async ({ slot, rotation, psu }) => {
  const content = buildContent({ psu, gpu: 'dual5060ti' })
  const state = demoState(content, { base: 's.epsPsu', actions: [put('psu', slot, rotation)] })
  const { scene, node } = await loadBuild(state, content)
  const part = content.parts.find(p => p.id === 'epsPsu')!, plug = await loadModel(part.model)
  const cpu = content.parts.find(p => p.id === 'epsCpu')!, loose = await loadModel(cpu.model)
  const tether = cpu.tether!, outlet = plug.node(tether.node), hanging = new Group()
  outlet.add(hanging)
  hanging.add(loose.scene)
  const step = content.steps.find(s => s.id === 's.epsPsu')
  const area = psuWorkArea({ build: state, step })
  expect(psuWorkArea({ build: state, draggedPart: part })).toBe(area)
  const housing = node('psu', 'Modular panel.Black connector housing')
  const meshes: Mesh[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  const fitted = [...meshes]
  plug.scene.traverseVisible(n => { if (n instanceof Mesh) fitted.push(n) })
  for (const port of content.slots.filter(slot => slot.id.startsWith('psu.cpuPcie'))) {
    const socket = node('psu', 'SLOT_' + port.id)
    socket.add(plug.scene)
    const desk = slot === 'bench.psuDesk'
    setHangingPose(hanging, outlet, tether.lengthMm / 1000, restOffset(tether, 'outlet', 0),
      node(desk ? 'bench' : 'case', 'PART_ROOT'), desk ? 0 : CASE_TRAY_Y_M)
    scene.updateMatrixWorld(true)
    const handle = plug.node('HANDLE_epsPsu.body')
    for (const [width, height] of benchCanvases) {
      const camera = framedCamera(width, height, true, 'case', undefined, false, area)
      const label = socket.userData.name + ' ' + width + '×' + height
      // The receptors share a mesh. The centre web at this slot's mouth must be the first hit.
      const point = worldPoint(socket)
      expectInFrame(new Box3(point, point), camera, label)
      const ndc = point.clone().project(camera), ray = new Raycaster()
      ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
      const first = ray.intersectObjects(meshes, false)[0]
      expect(first?.object, label + ' → ' + first?.object.name).toBe(housing)
      expect(first.point.distanceTo(point), label).toBeLessThan(.0005)
      expectInFrame(worldBox(handle), camera, label)
      expect(reachable(handle, fitted, camera), label).toBe('')
    }
  }
})

it.each(psuCableMounts)('$slot 旋转 $rotation° 的 ATX 18/10 针头和两个座在六种机箱取景下均可见', async ({ slot, rotation }) => {
  const step = am5Content.steps.find(s => s.id === 's.atx24Psu')!
  for (const count of [0, 1, 2]) {
    const actions = [put('psu', slot, rotation), ...[put('atx24Psu', 'psu.mb18'), put('atx10', 'psu.mb10')].slice(0, count)]
    const state = demoState(am5Content, { base: 's.atx24Psu', actions })
    const { scene, node } = await loadBuild(state)
    const area = slot === 'bench.psuDesk' ? 'deskSockets' : 'baySockets'
    expect(psuWorkArea({ build: state, step })).toBe(area)
    for (const id of ['atx24Psu', 'atx10']) {
      const draggedPart = am5Content.parts.find(p => p.id === id)!
      expect(chooseFraming({ content: am5Content, build: state, draggedPart, manual: 'board' })).toBe('case')
      expect(psuWorkArea({ build: state, draggedPart })).toBe(area)
    }
    await hangCableEnd('epsCpu', state, node)
    const handles: Object3D[] = []
    if (count > 0) {
      await hangCableEnd('atx24Mb', state, node)
      const branch = count === 1 ? (await hangCableEnd('atx10', state, node)).node('HANDLE_atx10.body')
        : node('atx10', 'HANDLE_atx10.body')
      if (count === 1 && slot === 'bench.psuDesk') {
        expect(worldBox(branch).min.y, '10 针键柱的尖端应停在桌面').toBeCloseTo(0, 5)
      }
      handles.push(node('atx24Psu', 'HANDLE_atx24Psu.body'), branch)
    }
    const meshes: Mesh[] = []
    scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
    for (const [width, height] of benchCanvases) {
      const camera = framedCamera(width, height, true, 'case', undefined, false, area)
      const label = slot + ' ' + rotation + '° ' + count + ' 个头 ' + width + '×' + height
      for (const handle of handles) {
        expectInFrame(worldBox(handle), camera, label)
        expect(reachable(handle, meshes, camera), label + ' ' + handle.name).toBe('')
      }
      for (const id of ['psu.mb18', 'psu.mb10'].slice(count)) {
        const socket = node('psu', 'SLOT_' + id), point = worldPoint(socket)
        expectInFrame(new Box3(point, point), camera, label)
        // The centre of each odd-column socket lies on the web between its two rows.
        const ndc = point.clone().project(camera), ray = new Raycaster()
        ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
        const first = ray.intersectObjects(meshes, false)[0]
        expect(first?.object.name, label + ' ' + id).toBe(node('psu', 'Modular panel.Black connector housing').name)
        expect(first.point.distanceTo(point), label + ' ' + id).toBeLessThan(.0005)
      }
    }
  }
})

it('显卡、两片 PCI 挡片与 PCIEX16_1 导出装配和拾取节点', async () => {
  const [gpu, cover, board, chassis] = await Promise.all(
    ['gpu_dual5060ti', 'pci_cover', 'motherboard_am5_atx', 'case_north'].map(loadModel))
  const seat = gpu.node('PIVOT_gpu.seat')
  expect(seat.parent).toBe(gpu.node('PART_ROOT'))
  expect(seat.userData.raisedMm).toBeGreaterThan(0)
  expect(seat.position.toArray()).toEqual([0, 0, 0])
  for (const end of ['N', 'S']) {
    const grip = gpu.node('HANDLE_gpu.grip' + end) as Mesh
    expect(grip.parent).toBe(seat)
    expect(grip.visible).toBe(true)
    expect((grip.material as MeshStandardMaterial).opacity).toBe(0)
    const bounds = worldBox(grip)
    expect(bounds.getSize(new Vector3()).x).toBeGreaterThan(.10)
    const eye = bounds.getCenter(new Vector3()).setY(.25)
    expect(new Raycaster(eye, new Vector3(0, -1, 0)).intersectObject(gpu.scene)[0]?.object).toBe(grip)
  }
  const envelope = new Box3()
  gpu.scene.traverse(n => {
    if (n instanceof Mesh && !n.userData.name?.startsWith('HANDLE_gpu.grip')) envelope.union(worldBox(n))
  })
  expect(envelope.getSize(new Vector3()).toArray()).toEqual([expect.closeTo(.229, 4),
    expect.closeTo(.120, 4), expect.closeTo(.050, 4)])
  const power = gpu.node('SLOT_gpu.pcie8')
  expect(power.parent).toBe(seat)
  const powerFromBracket = worldPoint(power).x - worldBox(gpu.node('Bracket tongue 2')).min.x
  expect(powerFromBracket).toBeGreaterThanOrEqual(.160)
  expect(powerFromBracket).toBeLessThanOrEqual(.170)
  expect(worldPoint(power).y).toBeGreaterThan(envelope.max.y - .012)
  expect(cover.node('HANDLE_pciCover.body').parent).toBe(cover.node('PART_ROOT'))
  const covers = [chassis.node('PCI covers'), chassis.node('PIVOT_case.cover4')], second = worldPoint(chassis.node('SLOT_case.pci2'))
  const pitch = worldPoint(chassis.node('SLOT_case.pci3')).z - second.z
  expect(pitch).toBeCloseTo(.02032, 6)
  for (let index = 1; index <= 7; index++) {
    const eye = second.clone().add(new Vector3(-.025, 0, (index - 2) * pitch))
    const hit = new Raycaster(eye, new Vector3(1, 0, 0), 0, .03).intersectObjects(covers)[0]
    expect(!!hit, '保留固定挡片 ' + index).toBe(index !== 2 && index !== 3)
  }
  const latch = board.node('PIVOT_mb.pcieLatch')
  expect(board.node('HANDLE_mb.pcieLatch').parent).toBe(latch)
  expect(latch.userData.closedDeg).toBe(0)
  expect(Math.abs(latch.userData.openDeg)).toBeGreaterThan(0)
  chassis.node('SLOT_case.tray').add(board.scene)
  board.node('SLOT_mb.pcie16_1').add(gpu.scene)
  chassis.scene.updateMatrixWorld(true)
  const opening = worldBox(board.node('PCIEX16_1 floor'))
  const fingers = worldBox(gpu.node('PCIe gold fingers'))
  expect(fingers.min.x).toBeGreaterThan(opening.min.x)
  expect(fingers.max.x).toBeLessThan(opening.max.x)
  expect(fingers.min.y - opening.max.y).toBeGreaterThan(0)
  expect(fingers.min.y - opening.max.y).toBeLessThan(.001)
  for (const rail of ['north', 'south']) {
    const wall = worldBox(board.node('PCIEX16_1 ' + rail))
    expect(fingers.max.y).toBeLessThan(wall.max.y)
    if (rail === 'north') expect(fingers.min.z).toBeGreaterThan(wall.max.z)
    else expect(fingers.max.z).toBeLessThan(wall.min.z)
  }
  for (const index of [2, 3]) {
    const screw = chassis.node('PIVOT_case.pciScrew' + index)
    expect(chassis.node('HANDLE_case.pciScrew' + index).parent).toBe(screw)
    expect(screw.userData).toMatchObject(caseModel.pciScrew)
    const axis = worldPoint(screw)
    expect(new Vector3(0, 1, 0).transformDirection(screw.matrixWorld).y).toBeCloseTo(1)
    const ear = gpu.node('Bracket ear ' + index) as Mesh
    const rim = new Box3(), vertices = ear.geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const p = ear.localToWorld(new Vector3().fromBufferAttribute(vertices, i))
      if (Math.hypot(p.x - axis.x, p.z - axis.z) < .003) rim.expandByPoint(p)
    }
    expect(rim.getSize(new Vector3()).x).toBeGreaterThan(.0035)
    const center = rim.getCenter(new Vector3())
    expect(Math.hypot(center.x - axis.x, center.z - axis.z)).toBeLessThanOrEqual(.0003)
    expect(Math.abs(rim.max.y - axis.y)).toBeLessThanOrEqual(.0003)
    // Bound the actual guide opening with rays from inside the tongue section.
    const tongue = worldBox(gpu.node('Bracket tongue ' + index))
    const guide = chassis.node('PCI tongue guide'), guideY = worldBox(guide).getCenter(new Vector3()).y
    expect(tongue.min.y).toBeLessThan(guideY)
    expect(tongue.max.y).toBeGreaterThan(guideY)
    const inside = tongue.getCenter(new Vector3()).setY(guideY)
    for (const dim of ['x', 'z'] as const) {
      for (const sign of [-1, 1]) {
        const dir = new Vector3()
        dir[dim] = sign
        const wall = new Raycaster(inside, dir).intersectObject(guide)[0]
        expect(wall).toBeDefined()
        const gap = sign * (wall.point[dim] - (sign > 0 ? tongue.max[dim] : tongue.min[dim]))
        expect(gap).toBeGreaterThan(0)
        expect(gap).toBeLessThanOrEqual(.0003)
      }
    }
    chassis.node('SLOT_case.pci' + index).add(cover.scene)
    cover.scene.updateWorldMatrix(true, true)
    const screwRay = new Raycaster(axis.clone().add(new Vector3(0, .01, 0)), new Vector3(0, -1, 0))
    expect(screwRay.intersectObject(cover.scene)).toHaveLength(0)
    screwRay.ray.origin.z += .003
    expect(screwRay.intersectObject(cover.scene)[0]?.point.y).toBeCloseTo(rim.max.y, 5)
  }
})

// Look down the card from its tail (+X), 45° from the motherboard normal.
const PCIE_LATCH_VIEW = { polarDeg: 45, azimuthDeg: 90 }

function checkGpuPicking(build: Awaited<ReturnType<typeof loadBuild>>, handles: Object3D[], kind: 'case' | 'board' | 'latch') {
  const origin = worldPoint(build.node('case', 'SLOT_case.tray')).toArray()
  const views = benchCanvases.flatMap(([width, height]) => (kind === 'case' ? [true] : [false, true]).map(towerOut => {
    const camera = framedCamera(width, height, towerOut, kind === 'latch' ? 'board' : kind, origin)
    if (kind === 'latch') {
      // Orbit the board framing, keeping its target, distance and zoom.
      const frame = frameFor('board', width, height, { towerOut, boardOrigin: origin, boardInCase: true })
      const target = new Vector3(...frame.target)
      camera.position.setFromSphericalCoords(frame.distance,
        MathUtils.degToRad(PCIE_LATCH_VIEW.polarDeg), MathUtils.degToRad(PCIE_LATCH_VIEW.azimuthDeg)).add(target)
      camera.lookAt(target)
      camera.updateMatrixWorld()
    }
    const label = kind + ' ' + width + '×' + height + ' ' + camera.fov + '°'
    for (const handle of handles) expectInFrame(worldBox(handle), camera, label + ' ' + handle.userData.name)
    return { width, height, camera, label }
  }))
  expect(pickingObstructions(handles, build.scene, views)).toEqual([])
  return views
}

const gpuGrips = ['gpu.push', 'gpu.lift'].flatMap(action =>
  (['dual5060ti', 'pulse9060xt'] as const).map(gpu => ({ action, gpu })))
it.each(gpuGrips)('$gpu 的 $action 双侧抓取面在六种画幅可用，行程至少 24 px', async ({ action, gpu }) => {
  const content = buildContent({ gpu, psu: 'rm850x' })
  const state = action === 'gpu.push'
    ? demoState(content, { base: 's.gpuSeat', actions: [put('gpu', gpuSlot)] })
    : demoState(content, { base: 's.gpuScrews', actions: [doAction('pcieLatch.open')] })
  const build = await loadBuild(state, content)
  const stages = content.gestures.filter(s => s.action === action && evalCond(s.when, state))
  expect(stages.map(s => s.handle).sort()).toEqual(['HANDLE_gpu.gripN', 'HANDLE_gpu.gripS'])
  const handles = stages.map(s => build.node('gpu', s.handle) as Mesh)
  const views = checkGpuPicking(build, handles, 'board')
  for (const [i, handle] of handles.entries()) {
    const vertices = handle.geometry.getAttribute('position')
    const points = [handle.worldToLocal(worldBox(handle).getCenter(new Vector3()))]
    for (let j = 0; j < vertices.count; j++) points.push(new Vector3().fromBufferAttribute(vertices, j))
    for (const { width, height, camera, label } of views) {
      const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
      const lengths = points.map(point => screenAxis(stages[i], handle, point, camera, canvas)?.lengthPx ?? 0)
      expect(Math.min(...lengths), stages[i].id + ' ' + label).toBeGreaterThanOrEqual(MIN_AXIS_PX)
    }
  }
})

it.each(['s.pciScrews', 's.gpuScrews'].flatMap(base => [0, 1, 2].map(level => ({ base, level }))))(
  '显卡拾取：$base 两颗螺丝在 $level 圈时可点，转圈引导在六种机箱取景中达标', async ({ base, level }) => {
    const rows = [2, 3]
    const sequence = base === 's.pciScrews' ? [2, 1, 0] : [0, 1, 2]
    const levels = sequence.slice(1, sequence.indexOf(level) + 1)
    const actions = rows.flatMap(row => turns(pciScrew(row), ...levels))
    const state = demoState(am5Content, { base, actions }), build = await loadBuild(state)
    const screws = rows.map(row => build.node('case', 'HANDLE_' + pciScrew(row)))
    const covers = rows.map(row => build.node('pciCover' + row, 'HANDLE_pciCover.body'))
    const views = checkGpuPicking(build, [...screws, ...covers], 'case')
    for (const handle of screws) {
      const stages = am5Content.gestures.filter(s => s.part === 'case' && s.handle === handle.userData.name && evalCond(s.when, state))
      expect(stages.map(s => s.turn).sort()).toEqual(level === 0 ? [1] : level === 1 ? [-1, 1] : [-1])
      for (const stage of stages) checkArc(stage, handle, views, {}) // The fixture already applied this screw's pose.
    }
  })

it.each([
  { base: 's.gpuSeat', pose: '空槽打开', actions: [] },
  { base: 's.gpuSeat', pose: '空槽闭合', actions: [doAction('pcieLatch.close')] },
  { base: 's.gpuSeat', pose: '显卡待压入且卡扣闭合', actions: [doAction('pcieLatch.close'), put('gpu', gpuSlot)] },
  { base: 's.gpuScrews', pose: '有卡闭合', actions: [] },
  { base: 's.gpuScrews', pose: '有卡打开', actions: [doAction('pcieLatch.open')] },
])('显卡拾取：$pose 时，六种画布从固定斜视角都能点到槽尾压柄', async ({ base, actions }) => {
  expect(MathUtils.degToRad(PCIE_LATCH_VIEW.polarDeg)).toBeLessThanOrEqual(MAX_POLAR)
  const build = await loadBuild(demoState(am5Content, { base, actions }))
  checkGpuPicking(build, [build.node('motherboard', 'HANDLE_mb.pcieLatch')], 'latch')
})

it.each(['hanging', 'six', 'eight'])('PCIe 拾取：显卡端 %s 在六种主板取景下可拾取', async pose => {
  const state = demoState(am5Content, { base: 's.pcieGpu', actions: pose === 'hanging' ? [] :
    [put('pcieGpu', 'gpu.pcie8')] })
  if (pose === 'six') state.flags['pcie.twoSeated'] = false
  const build = await loadBuild(state)
  const plugNode = pose === 'hanging' ? (await hangCableEnd('pcieGpu', state, build.node)).node :
    (id: string) => build.node('pcieGpu', id)
  const body = plugNode('HANDLE_pcieGpu.body'), two = plugNode('HANDLE_pcieGpu.two')
  const views = checkGpuPicking(build, [body, two], 'board')
  if (pose === 'hanging') {
    // Sweeping the seated card vertically to its staging height bounds the insertion stroke.
    const card = worldBox(build.node('gpu', 'PART_ROOT'))
    card.max.y += build.node('gpu', 'PIVOT_gpu.seat').userData.raisedMm / 1000
    expect(worldBox(plugNode('PART_ROOT')).intersectsBox(card)).toBe(false)
  }
  if (pose === 'six') {
    const step = nextStep(am5Content, state)
    const { stage } = stepGuidance(am5Content, state, step).arrows.find(a => a.stage.handle === 'HANDLE_pcieGpu.two')!
    const vertices = (two as Mesh).geometry.getAttribute('position')
    const points = Array.from({ length: vertices.count }, (_, i) => new Vector3().fromBufferAttribute(vertices, i))
    for (const { camera, width, height, label } of views) {
      const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
      const lengths = points.map(point => screenAxis(stage, two, point, camera, canvas)?.lengthPx ?? 0)
      expect(Math.min(...lengths), label).toBeGreaterThanOrEqual(MIN_AXIS_PX)
    }
  }
})

it('返修 4a 供电时，六种画布均显示可拾取的显卡拔线箭头', async () => {
  const actions = am5Content.steps.filter(step => !step.firstBoot).flatMap(s => s.solution).filter(a => a.type !== 'place' || a.part !== 'atx10')
  const state = demoState(am5Content, { base: 'initial', actions: [...actions,
    { type: 'remove', part: 'epsCpu' }, { type: 'remove', part: 'atx24Mb' }] })
  const step = nextStep(am5Content, state)
  const [{ stage }] = stepGuidance(am5Content, state, step).arrows
  const build = await loadBuild(state)
  await Promise.all(['epsCpu', 'atx24Mb', 'atx10'].map(id => hangCableEnd(id, state, build.node)))
  const grip = build.node(stage.part, stage.handle)
  const outward = new Vector3(0, 1, 0).transformDirection(build.node('gpu', 'SLOT_gpu.pcie8').matrixWorld)
  expect(new Vector3(...stage.axis).transformDirection(grip.matrixWorld).dot(outward)).toBeCloseTo(1)
  const kind = chooseFraming({ content: am5Content, build: state, step })
  const area = psuWorkArea({ build: state, step })
  const origin = worldPoint(build.node('case', 'SLOT_case.tray')).toArray()
  const views = benchCanvases.map(([width, height]) => {
    const label = width + '×' + height
    const camera = framedCamera(width, height, true, kind, origin, false, area)
    const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
    expectInFrame(worldBox(grip), camera, label)
    expect(screenAxis(stage, grip, gripPoint(grip), camera, canvas)?.lengthPx ?? 0, label).toBeGreaterThanOrEqual(MIN_AXIS_PX)
    return { label, camera }
  })
  expect(pickingObstructions([grip], build.scene, views)).toEqual([])
})

it.each(psuCableMounts)('PCIe 拾取：$slot 旋转 $rotation° 的电源端在六种机箱取景中可直接抓取', async ({ slot, rotation }) => {
  const step = am5Content.steps.find(s => s.id === 's.pciePsu')!
  const state = demoState(am5Content, { base: 's.pciePsu', actions: [put('psu', slot, rotation), put('pciePsu', 'psu.cpuPcie2')] })
  const { scene, node } = await loadBuild(state)
  for (const part of ['epsCpu', 'atx24Mb', 'pcieGpu']) await hangCableEnd(part, state, node)
  const area = slot === 'bench.psuDesk' ? 'deskSockets' : 'baySockets'
  const head = am5Content.parts.find(p => p.id === 'pciePsu')!
  expect(chooseFraming({ content: am5Content, build: state, draggedPart: head, manual: 'board' })).toBe('case')
  expect(psuWorkArea({ build: state, step })).toBe(area)
  expect(psuWorkArea({ build: state, draggedPart: head })).toBe(area)
  const handle = node('pciePsu', 'HANDLE_pciePsu.body')
  const views = benchCanvases.map(([width, height]) => {
    const camera = framedCamera(width, height, true, 'case', undefined, false, area)
    const label = width + '×' + height
    expectInFrame(worldBox(handle), camera, label)
    return { label, camera }
  })
  expect(pickingObstructions([handle], scene, views)).toEqual([])
})

it('CHA_FAN1–4 的四针排中心与板图 1-2 相符，座口沿板面法向', async () => {
  const board = await loadModel('motherboard_am5_atx')
  for (const [name, x, row] of [
    ['CHA_FAN1', 50, 165], ['CHA_FAN2', 236, 174], ['CHA_FAN3', 112, 299], ['CHA_FAN4', 209, 299],
  ] as const) {
    const slot = board.node('SLOT_mb.fan.' + name)
    expect(slot, name).toBeDefined()
    expect(slot.userData.certainty).toBe('hint')
    const p = worldPoint(slot)
    expect(p.x * 1000).toBeCloseTo(x - 122, 2)
    expect(p.z * 1000).toBeCloseTo(row - 152.5, 2)
    expect(new Vector3(0, 1, 0).transformDirection(slot.matrixWorld).y).toBeCloseTo(1, 6)
    const pinRow = new Vector3(1, 0, 0).transformDirection(slot.matrixWorld)
    expect(Math.abs(name === 'CHA_FAN1' ? pinRow.z : pinRow.x)).toBeCloseTo(1, 6)
  }
})

it('上、下前扇在各自的内侧扇框出线，串接槽位在下扇引线末端', async () => {
  const state = stateForStep(am5Content, 's.frontFanChain'), { node } = await loadBuild(state)
  const caseNode = (name: string) => node('case', name)
  const upper = caseNode('CABLE_case.frontFanUpper'), lower = caseNode('CABLE_case.frontFanLower')
  for (const [outlet, name] of [[upper, 'Front fan upper'], [lower, 'Front fan lower']] as const) {
    expect(outlet, name).toBeDefined()
    expect(outlet.userData.certainty).toBe('hint')
    const frame = caseNode(name)
    const offset = worldPoint(outlet).sub(worldPoint(frame))
    expect(offset.x).toBeLessThan(0) // 内侧端面向机尾
    expect(Math.abs(offset.x)).toBeLessThan(.010)
    expect(Math.hypot(offset.y, offset.z)).toBeGreaterThan(.070) // 叶轮外的扇框
    expect(Math.max(Math.abs(offset.y), Math.abs(offset.z))).toBeLessThan(.070)
  }
  expect(worldPoint(upper).z).toBeLessThan(worldPoint(lower).z)
  const chain = caseNode('SLOT_case.frontFan.chain')
  expect(chain).toBeDefined()
  const fork = caseNode('ROUTE_case.frontFanFork')
  expect(fork.getObjectById(chain.id)).toBe(chain)
  const parked = await hangCableEnd('frontFanLowerPlug', state, node)
  const lowerPark = worldPoint(parked.node('CABLE_plug.out'))
  expect(worldPoint(fork).distanceTo(lowerPark)).toBeLessThan(.035)
  expect(worldPoint(fork).distanceTo(worldPoint(lower))).toBeGreaterThan(.095)
  expect(chain.userData.certainty).toBe('hint')
  expect(new Vector3(0, 1, 0).transformDirection(chain.matrixWorld).x).toBeCloseTo(-1, 6)
  const toSocket = worldPoint(chain).sub(worldPoint(lower))
  expect(toSocket.x).toBeLessThan(0)
  expect(worldPoint(chain).distanceTo(lowerPark)).toBeLessThan(.065)
})

it('前面板插头可抓取，线尾、机箱顶端五个独立出线点及两个真实通孔都有基准', async () => {
  for (const [model, handle, height] of [['fp_2pin', 'fp2pin', .017], ['fp_usb3', 'fpUsb3', .020],
    ['fp_usbc', 'fpUsbc', .0208], ['fp_hda', 'fpHda', .018]] as const) {
    const { node } = await loadModel(model)
    expect(node('HANDLE_' + handle + '.body')).toBeInstanceOf(Mesh)
    expect(node('PART_ROOT').worldToLocal(worldPoint(node('CABLE_plug.out'))).y).toBeCloseTo(height, 6)
  }
  const chassis = await loadModel('case_north')
  const outlets = ['pwr', 'pled', 'usb3', 'usbc', 'hda'].map(kind => {
    const outlet = chassis.node('CABLE_case.fp.' + kind)
    expect(outlet.userData.certainty).toBe('hint')
    const p = outlet.getWorldPosition(new Vector3())
    expect(p.x).toBeGreaterThan(.150)
    expect(p.z).toBeLessThan(-.200)
    return p.toArray().join(',')
  })
  expect(new Set(outlets).size).toBe(5)
  const lower = chassis.node('ROUTE_case.grommetLower'), roof = chassis.node('ROUTE_case.shroudPanel')
  for (const route of [lower, roof]) expect(route.userData.certainty).toBe('hint')
  const lowerPoint = lower.getWorldPosition(new Vector3()), roofPoint = roof.getWorldPosition(new Vector3())
  expect(lowerPoint.x).toBeCloseTo(.08325, 5) // board (280, 228) mm
  expect(lowerPoint.z).toBeCloseTo(.048, 5)
  expect(Math.abs(roofPoint.z - .130)).toBeLessThan(.004) // case row 355 mm
  for (const [point, axis] of [[lowerPoint, new Vector3(0, 1, 0)], [roofPoint, new Vector3(0, 0, 1)]]) {
    const ray = new Raycaster(point.clone().addScaledVector(axis, -.010), axis, 0, .020)
    expect(ray.intersectObject(chassis.scene)).toHaveLength(0)
  }
})

// Depth probes use the component-side board axes, with +X right and +Z down the printed page.
function topHeight(scene: Object3D, x: number, z: number) {
  return new Raycaster(new Vector3(x, .012, z), new Vector3(0, -1, 0)).intersectObject(scene)[0]?.point.y ?? 0
}

it('USB 护框右壁开槽，与左上缺针分居两边', async () => {
  const board = await loadModel('motherboard_am5_atx')
  const a = worldPoint(board.node('SLOT_mb.usb3'))
  // In the keyed relief the ray reaches the floor. The opposite long wall stops it.
  expect(topHeight(board.scene, a.x + .00272, a.z)).toBeLessThan(.003)
  expect(topHeight(board.scene, a.x - .00272, a.z)).toBeGreaterThan(.007)
})

it('Key-A 插合面在主板左下角削角', async () => {
  const board = await loadModel('motherboard_am5_atx')
  const c = worldPoint(board.node('SLOT_mb.usbc'))
  for (const dx of [-.00179, .00179]) for (const dz of [-.00542, .00542]) {
    const height = topHeight(board.scene, c.x + dx, c.z + dz)
    if (dx < 0 && dz > 0) expect(height).toBeGreaterThan(.009)
    else expect(height).toBeLessThan(.003)
  }
})

it('七只风扇座的定位舌沿针排偏向 GND', async () => {
  const board = await loadModel('motherboard_am5_atx')
  for (const [name, right, down] of [
    ['CPU_FAN', 1, 0], ['CPU_OPT', 1, 0], ['AIO_PUMP', 1, 0],
    ['CHA_FAN1', 0, 1], ['CHA_FAN2', 1, 0], ['CHA_FAN3', -1, 0], ['CHA_FAN4', -1, 0],
  ] as const) {
    const p = worldPoint(board.node('SLOT_mb.fan.' + name))
    const x = p.x + down * .00298, z = p.z - right * .00298
    expect(topHeight(board.scene, x + right * .0035, z + down * .0035), name).toBeGreaterThan(.008)
    expect(topHeight(board.scene, x - right * .0035, z - down * .0035), name).toBeLessThan(.004)
  }
})

it('电源模组面四个信号孔在下，原生供电扣窗朝上，三个 SATA 扣窗朝下', async () => {
  const psu = await loadModel('psu_rm850x'), panel = psu.node('Modular panel')
  // Coordinates run right and down from the upper-left of the upright lettering.
  function depth(u: number, v: number) {
    const start = panel.localToWorld(new Vector3((u - 75) / 1000, .005, (v - 43) / 1000))
    const direction = new Vector3(0, -1, 0).transformDirection(panel.matrixWorld)
    const hit = new Raycaster(start, direction).intersectObject(panel)[0]
    return hit ? (hit.distance - .005) * 1000 : Infinity
  }
  for (const x of [78, 80, 82, 84]) {
    expect(depth(x, 25.65)).toBeGreaterThan(2)
    expect(depth(x, 18.35)).toBeCloseTo(0, 2)
  }
  for (const [x, y, sign] of [[81, 22, -1], [13, 41, 1], [27, 41, 1], [42, 41, 1]]) {
    expect(depth(x, y + sign * 6)).toBeGreaterThan(1)
    expect(depth(x, y - sign * 6)).toBeCloseTo(.4, 2)
  }
})

it('Type 4 的 18 针壳在出线面扣朝下的右上格留空线', async () => {
  const plug = await loadModel('atx24_psu_18')
  const leads = plug.node('Wire entry.Black insulated leads') as Mesh
  const attr = leads.geometry.getAttribute('position')
  const start: Vector3[] = []
  for (let i = 0; i < attr.count; i++) {
    const p = leads.localToWorld(new Vector3().fromBufferAttribute(attr, i))
    if (Math.abs(p.y - .01004) < 1e-6) start.push(p)
  }
  for (let col = 0; col < 9; col++) for (let row = 0; row < 2; row++) {
    const wired = start.some(p => Math.hypot(p.x - (col - 4) * .0042, p.z + (row - .5) * .0042) < .0011)
    expect(wired, `row ${row}, col ${col}`).toBe(!(row === 1 && col === 8))
  }
})

it('前面板针床对准实际触针，PANEL、AAFP 和 USB 3.0 的空位按元件面方向排列', async () => {
  const board = await loadModel('motherboard_am5_atx')
  const position = (id: string) => board.node('SLOT_mb.' + id).getWorldPosition(new Vector3())
  const panel = position('panel.pled'), aafp = position('aafp'), usb3 = position('usb3')
  const atx = position('atxPwr'), usbc = position('usbc')
  expect(panel.x).toBeGreaterThan(.08)
  expect(aafp.x).toBeLessThan(-.05)
  for (const p of [panel, aafp]) expect(p.z).toBeGreaterThan(.138)
  expect(usb3.z).toBeGreaterThan(atx.z)
  expect(usbc.z).toBeGreaterThan(usb3.z)
  for (const p of [usb3, usbc]) expect(p.x).toBeGreaterThan(.10)

  // Read the actual section of each pin above the socket floor, after glTF material batching.
  const vertices: Vector3[] = []
  board.scene.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return
    const attr = mesh.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i++) vertices.push(mesh.localToWorld(new Vector3().fromBufferAttribute(attr, i)))
  })
  function pin(x: number, z: number, seat: number, missing: boolean) {
    const points = vertices.filter(p => Math.abs(p.x - x) < .0007 && Math.abs(p.z - z) < .0007 && p.y > seat + .001)
    if (missing) {
      expect(points).toHaveLength(0)
      return
    }
    expect(points.length).toBeGreaterThan(0)
    const center = new Box3().setFromPoints(points).getCenter(new Vector3())
    expect(Math.hypot(center.x - x, center.z - z)).toBeLessThanOrEqual(.0002)
    return center
  }
  const pitch = .00254, panelPins = new Map<number, Vector3>()
  for (let col = 0; col < 10; col++) {
    for (const row of [0, 1]) {
      const n = 2 * col + 1 + row
      const actual = pin(panel.x + (col - .5) * pitch, panel.z + (1 - row) * pitch, panel.y, [10, 13, 17].includes(n))
      if (actual) panelPins.set(n, actual)
      if (col < 5) pin(aafp.x + (col - 2) * pitch, aafp.z + (.5 - row) * pitch, aafp.y, n === 8)
      // ASUS 1-4 places the missing USB corner nearest the CPU and board top.
      pin(usb3.x + (row - .5) * .002, usb3.z + (col - 4.5) * .002, usb3.y, col === 0 && row === 0)
    }
  }
  for (const [id, first] of [['pwr', 6], ['pled', 2], ['reset', 5], ['hdd', 1]] as const) {
    const slot = board.node('SLOT_mb.panel.' + id), p = slot.getWorldPosition(new Vector3())
    const a = panelPins.get(first)!, b = panelPins.get(first + 2)!
    const mid = a.clone().lerp(b, .5)
    expect(Math.hypot(p.x - mid.x, p.z - mid.z)).toBeLessThanOrEqual(.0002)
    expect(new Vector3(1, 0, 0).transformDirection(slot.matrixWorld).dot(b.clone().sub(a).normalize())).toBeCloseTo(1)
    expect(new Vector3(0, 1, 0).transformDirection(slot.matrixWorld).y).toBeCloseTo(1)
  }
})

const fanPlugIds = ['frontFanUpperPlug', 'frontFanLowerPlug']
const frontPlugIds = ['fpPwr', 'fpPled', 'fpUsb3', 'fpUsbc', 'fpHda', ...fanPlugIds]
const panelSlots = ['pwr', 'pled', 'reset', 'hdd'].map(name => 'mb.panel.' + name)

it.each([
  { kind: 'board', step: 's.fpPwr' }, { kind: 'panel', step: 's.fpPwr' }, { kind: 'panel', step: 's.fpPled' },
] as const)('前面板拾取：$step 在 $kind 取景中的空插座能直接瞄准', async ({ kind, step }) => {
  const state = stateForStep(am5Content, step)
  const { scene, node } = await loadBuild(state)
  for (const id of frontPlugIds) if (!state.placements[id]) await hangCableEnd(id, state, node)
  const meshes: Mesh[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  const origin = worldPoint(node('case', 'SLOT_case.tray')).toArray()
  const ids = kind === 'panel' ? panelSlots : [...panelSlots, 'mb.usb3', 'mb.usbc', 'mb.aafp']
  const pairs = panelSlots.map(id => ({ id, kind: 'panel2', pos: worldPoint(node('motherboard', 'SLOT_' + id)).toArray() }))
  for (const [w, h] of benchCanvases) {
    const camera = framedCamera(w, h, true, kind, origin)
    const centres: Vector2[] = []
    for (const id of ids) {
      if (evalCond({ occupied: id }, state)) continue
      const socket = node('motherboard', 'SLOT_' + id), ndc = worldPoint(socket).project(camera)
      expect(Math.max(...ndc.toArray().map(Math.abs)), id).toBeLessThan(1)
      const ray = new Raycaster()
      ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
      const first = ray.intersectObjects(meshes, false)[0]
      // The empty SLOT is a datum between pins. The first physical intersection
      // must be in this pair's socket footprint, including on batched resin meshes.
      expect(first, id).toBeDefined()
      const local = socket.worldToLocal(first.point.clone())
      expect(Math.abs(local.x), id).toBeLessThan(.00254)
      expect(Math.abs(local.z), id).toBeLessThan(id.startsWith('mb.panel.') ? .00127 : .00254)
      expect(local.y, id).toBeGreaterThan(-.0002)
      expect(local.y, id).toBeLessThan(.006)
      if (kind === 'panel') {
        const center = new Vector2(ndc.x * w / 2, ndc.y * h / 2)
        for (const other of centres) expect(center.distanceTo(other), id + ' ' + w + '×' + h).toBeGreaterThanOrEqual(24)
        centres.push(center)
        const drop = ray.ray.at((pairs[0].pos[1] - ray.ray.origin.y) / ray.ray.direction.y, new Vector3())
        expect(findSnap(drop.toArray(), pairs, ['panel2'], dropRadius(['panel2']))?.id).toBe(id)
      }
    }
    if (kind === 'panel') {
      // In close-up the ordinary 30 mm magnet would cover the whole phone canvas.
      // Releasing on bare PCB must still unplug a previously installed connector.
      const background = worldPoint(node('motherboard', 'SLOT_mb.panel.pled')).add(new Vector3(0, 0, -.008))
      const projected = background.clone().project(camera)
      expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThan(1)
      // Both ends of the 20-position header remain in view as orientation landmarks.
      for (const offset of [-12.7, 12.7]) {
        const edge = node('motherboard', 'PANEL').localToWorld(new Vector3(offset / 1000, .004, 0)).project(camera)
        expect(Math.abs(edge.x), w + '×' + h).toBeLessThan(1)
      }
      expect(findSnap(background.toArray(), pairs, ['panel2'], dropRadius(['panel2']))).toBeNull()
    }
  }
})

it.each(['s.fpPwr', 's.frontFanChain', 's.glassOn'])('前面板和前扇拾取：%s 的七个插头在六种主板取景中可直接拿起', async base => {
  const state = demoState(am5Content, { base, actions: [] })
  const { scene, node } = await loadBuild(state)
  const handles: Object3D[] = []
  for (const id of frontPlugIds) {
    const grip = am5Content.parts.find(p => p.id === id)!.grips![0]
    const plug = state.placements[id] ? { node: (name: string) => node(id, name) } : await hangCableEnd(id, state, node)
    handles.push(plug.node(grip))
    if (id === 'fpPwr' || id === 'fpPled') {
      expect(plug.node('PIVOT_fp2pin.legendPwr').visible).toBe(id === 'fpPwr')
      expect(plug.node('PIVOT_fp2pin.legendPled').visible).toBe(id === 'fpPled')
    }
  }
  const origin = worldPoint(node('case', 'SLOT_case.tray')).toArray()
  const views = benchCanvases.map(([w, h]) => {
    const camera = framedCamera(w, h, true, 'board', origin)
    for (const handle of handles) expectInFrame(worldBox(handle), camera, handle.name)
    return { label: w + '×' + h, camera }
  })
  expect(pickingObstructions(handles, scene, views)).toEqual([])
})

it.each([
  ['s.frontFanChain', 'case', 'case', 'case.frontFan.chain'],
  ['s.frontFanHeader', 'board', 'motherboard', 'mb.fan.CHA_FAN2'],
  ['s.rearFanPlug', 'board', 'motherboard', 'mb.fan.CHA_FAN1'],
] as const)('风扇插座 %s 在装卡后的六种画布中能直接瞄准', async (step, kind, host, id) => {
  const state = stateForStep(am5Content, step)
  expect(state.placements.gpu.slot).toBe(gpuSlot)
  const { scene, node } = await loadBuild(state)
  for (const part of fanPlugIds) if (!state.placements[part]) await hangCableEnd(part, state, node)
  if (step === 's.rearFanPlug') await hangCableEnd('rearFanPlug', state, node)
  const socket = node(host, 'SLOT_' + id), origin = worldPoint(node('case', 'SLOT_case.tray')).toArray()
  const meshes: Mesh[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  for (const [w, h] of benchCanvases) {
    const camera = framedCamera(w, h, true, kind, origin), ndc = worldPoint(socket).project(camera)
    expect(Math.max(...ndc.toArray().map(Math.abs))).toBeLessThan(1)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
    const [first] = ray.intersectObjects(meshes, false)
    if (host === 'case') {
      expect(node('case', 'Chain socket').getObjectById(first.object.id), first.object.name).toBe(first.object)
    } else {
      // The board batches connector resin by material. Identify this seat by its pin-bed footprint.
      const local = socket.worldToLocal(first.point.clone()), label = w + '×' + h + ' ' + first.object.name
      expect(Math.abs(local.x), label).toBeLessThan(.0054)
      expect(Math.abs(local.z), label).toBeLessThan(.0034)
      expect(local.y, label).toBeGreaterThan(-.0002)
      expect(local.y, label).toBeLessThan(.006)
    }
  }
})

it('后扇落点在六种装扇取景中展现格栅内侧的 120 mm 方框，中心可瞄准', async () => {
  const state = stateForStep(am5Content, 's.rearFan')
  const step = nextStep(am5Content, state)!
  const slot = am5Content.slots.find(s => s.id === 'case.rearFan')!
  expect(stepGuidance(am5Content, state, step).highlight).toContain('SLOT_' + slot.id)
  expect(slot.marker).toMatchObject({ size: [.12, .12], plane: 'xy' })
  const { scene, node } = await loadBuild(state)
  const socket = node('case', 'SLOT_' + slot.id)
  socket.add(createAirflowArrow())
  scene.updateMatrixWorld(true)
  const center = socket.localToWorld(new Vector3(...slot.marker!.center))
  const rearWall = worldBox(node('case', 'Rear bulkhead'))
  expect(center.x).toBeCloseTo(rearWall.max.x, 6)
  const [width, height] = slot.marker!.size
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) =>
    socket.localToWorld(new Vector3(...slot.marker!.center).add(new Vector3(x * width / 2, y * height / 2, 0))))
  const meshes: Mesh[] = []
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  const rearFanMount = viewingRearFanMount({ step })
  for (const [w, h] of benchCanvases) {
    const camera = framedCamera(w, h, true, 'case', undefined, false, undefined, rearFanMount), label = w + '×' + h
    expect(camera.position.x, label).toBeGreaterThan(center.x)
    const pixels = corners.map(corner => {
      const ndc = corner.clone().project(camera)
      expect(Math.max(...ndc.toArray().map(Math.abs)), label).toBeLessThan(1)
      return new Vector2(ndc.x * w / 2, ndc.y * h / 2)
    })
    // An edge-on square can still have a large bounding box along the screen diagonal.
    // Measure the perpendicular separation of both pairs of projected edges.
    for (let i = 0; i < 4; i++) {
      const direction = pixels[(i + 1) % 4].clone().sub(pixels[i]).normalize()
      for (const opposite of [pixels[(i + 2) % 4], pixels[(i + 3) % 4]]) {
        expect(Math.abs(direction.cross(opposite.clone().sub(pixels[i]))), label).toBeGreaterThanOrEqual(40)
      }
    }
    const ray = new Raycaster(camera.position, center.clone().sub(camera.position).normalize())
    const hit = ray.intersectObjects(meshes, false)[0]
    // The grille ribs rise slightly inward of the sheet on which the fan frame rests.
    expect(hit?.object.parent, label).toBe(node('case', 'Rear fan mount'))
    expect(hit.point.distanceTo(center), label).toBeLessThan(.005)
  }
})

it.each(['s.rearFanPlug', 's.glassOn'])('后扇线的把手在 %s 的六种主板取景中无遮挡', async base => {
  const state = demoState(am5Content, { base, actions: [] })
  const { scene, node } = await loadBuild(state)
  node('rearFan', 'PART_ROOT').add(createAirflowArrow())
  scene.updateMatrixWorld(true)
  const plug = state.placements.rearFanPlug ? { node: (id: string) => node('rearFanPlug', id) }
    : await hangCableEnd('rearFanPlug', state, node)
  const handle = plug.node('HANDLE_plug.body'), origin = worldPoint(node('case', 'SLOT_case.tray')).toArray()
  const views = benchCanvases.map(([w, h]) => {
    const camera = framedCamera(w, h, true, 'board', origin)
    expectInFrame(worldBox(handle), camera, w + '×' + h)
    return { label: w + '×' + h, camera }
  })
  expect(pickingObstructions([handle], scene, views)).toEqual([])
})

it.each([0, 1, 2])('机尾取景：后扇螺丝在 %i 圈时均可首选，整条提示弧在六种画布内至少有 24 px 半径', async level => {
  const part = 'rearFanScrews', grips = am5Content.parts.find(p => p.id === part)!.grips!
  const actions = [put(part, 'case.rearFan.screws'), ...grips.flatMap(grip => turns(grip.slice('HANDLE_'.length), ...[1, 2].slice(0, level)))]
  const build = demoState(am5Content, { base: 's.rearFanScrews', actions })
  const { node, scene } = await loadBuild(build)
  node('rearFan', 'PART_ROOT').add(createAirflowArrow())
  await hangCableEnd('rearFanPlug', build, node)
  const views = benchCanvases.map(([width, height]) => ({
    width, height, label: width + '×' + height, camera: framedCamera(width, height, true, 'rear'),
  }))
  const meshes: Mesh[] = []
  scene.updateMatrixWorld(true)
  scene.traverseVisible(n => { if (n instanceof Mesh) meshes.push(n) })
  for (const { camera, label } of views) {
    const center = worldPoint(node('case', 'SLOT_case.rearFan')).project(camera)
    expect(Math.hypot(center.x, center.y), label).toBeLessThan(1e-5)
    for (const grip of grips) {
      const handle = node(part, grip), ndc = worldPoint(turnPivot(handle)).project(camera)
      const ray = new Raycaster()
      ray.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
      const hit = ray.intersectObjects(meshes, false)[0]?.object
      expect(hit, label + ' ' + grip).toBe(handle)
    }
  }
  for (const stage of am5Content.gestures.filter(s => s.part === part && evalCond(s.when, build))) {
    checkArc(stage, node(part, stage.handle), views, {}, 24)
  }
})

it('气流箭头的箭杆在六种画布的三种后扇取景下至少有 2 CSS px 粗', async () => {
  const chassis = await loadModel('case_north')
  chassis.scene.position.fromArray(caseModel.position)
  const arrow = createAirflowArrow()
  chassis.node('SLOT_case.rearFan').add(arrow)
  const center = arrow.getWorldPosition(new Vector3())
  const axis = new Vector3(0, 0, -1).transformDirection(arrow.matrixWorld)
  const vertices = arrow.geometry.getAttribute('position')
  let radius = 0
  for (let i = 0; i < vertices.count; i++) if (vertices.getZ(i) > .0125) {
    radius = Math.max(radius, Math.hypot(vertices.getX(i), vertices.getY(i)))
  }
  const origin = chassis.node('SLOT_case.tray').getWorldPosition(new Vector3()).toArray()
  for (const [w, h] of benchCanvases) {
    for (const kind of ['case', 'rear', 'board'] as const) {
      const camera = framedCamera(w, h, true, kind, origin, false, undefined, kind === 'case')
      if (kind === 'case') {
        arrow.geometry.computeBoundingBox()
        const bounds = arrow.geometry.boundingBox!
        const tail = arrow.localToWorld(new Vector3(0, 0, bounds.max.z)).project(camera)
        const tip = arrow.localToWorld(new Vector3(0, 0, bounds.min.z)).project(camera)
        expect(Math.hypot((tip.x - tail.x) * w / 2, (tip.y - tail.y) * h / 2), w + '×' + h).toBeGreaterThanOrEqual(24)
      }
      const width = axis.clone().cross(camera.position.clone().sub(center)).setLength(radius)
      const a = center.clone().sub(width).project(camera), b = center.clone().add(width).project(camera)
      expect(Math.hypot((a.x - b.x) * w / 2, (a.y - b.y) * h / 2), kind + ' ' + w + '×' + h).toBeGreaterThanOrEqual(2)
    }
  }
})

it('装回侧板后，机箱取景从正面看两枚松开的手拧螺丝，顺时针能拧紧', async () => {
  const closed = await loadBuild(demoState(am5Content, { base: 's.glassOn', actions: [
    put('glassPanel', 'case.side'), doAction('case.glass.flatten'), doAction('case.glass.close'),
  ] }))
  for (const [w, h] of benchCanvases) {
    const camera = framedCamera(w, h, true, 'case', caseModel.trayOrigin, true)
    for (const id of thumbScrews) {
      const handle = closed.node('glassPanel', 'HANDLE_' + id)
      const normal = new Vector3(0, 1, 0).transformDirection(handle.matrixWorld)
      expect(normal.dot(camera.position.clone().sub(worldPoint(handle))), id).toBeGreaterThan(0)
    }
  }
})

it('PULSE 导出网格的尺寸和双 HDMI 定位符合正投影图', async () => {
  const gpu = await loadModel('gpu_pulse9060xt')
  const shroud = worldBox(gpu.node('Dual fan shroud'))
  const back = worldBox(gpu.node('Flow-through backplate'))
  const fingers = worldBox(gpu.node('PCIe gold fingers'))
  const primary = gpu.node('SLOT_gpu.hdmi'), secondary = gpu.node('SLOT_gpu.hdmi2')
  for (const [port, height] of [[primary, .022], [secondary, .053]] as const) {
    expect(port.parent).toBe(gpu.node('PIVOT_gpu.seat'))
    expect(worldPoint(port).toArray()).toEqual([-.094, height, .009].map(n => expect.closeTo(n, 6)))
    expect(new Vector3(0, 1, 0).transformDirection(port.matrixWorld).x).toBeCloseTo(-1, 6)
  }
  expect(shroud.max.x - worldPoint(primary).x).toBeCloseTo(.240, 5)
  expect(shroud.max.y - shroud.min.y).toBeCloseTo(.11125, 5)
  expect(shroud.max.y).toBeCloseTo(.124, 5)
  expect(fingers.min.y).toBeLessThan(.0005)
  const casing = worldBox(gpu.node('Cooler face.Raised charcoal mouldings'))
  expect(casing.max.z - back.min.z).toBeCloseTo(.04608, 5)
})
