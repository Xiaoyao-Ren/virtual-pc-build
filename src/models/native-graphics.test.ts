import { evalCond } from '../engine/cond'
import { Box3, CurvePath, Group, Mesh, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { buildContent } from '../content/builds'
import { flagshipSelection, legacySelections } from '../content/catalog'
import { put } from '../content/am5/cooler'
import { accessibleStep } from '../engine/guide'
import { completeState, demoState } from '../engine/presets'
import { benchZoom, frameFor, resolveShot } from '../scene/bench-camera'
import { gripPoint, screenAxis } from '../scene/gesture-geometry'
import { stepGuidance } from '../scene/step-guidance'
import { CASE_TRAY_Y_M, outletReach, plugCableSpec, routedCurves, setHangingPose } from '../scene/cable'
import { firstContact, loadBuild, loadModel } from './build-fixture'

const world = (object: Object3D) => object.getWorldPosition(new Vector3())
const meshes = (root: Object3D) => {
  const result: Mesh[] = []
  root.traverse(node => {
    if (node instanceof Mesh && !node.userData.name?.startsWith('HANDLE_gpu.grip')) result.push(node)
  })
  return result
}

it('fits a 304 mm FE with a two-slot cooler, inclined power socket and a straight 36 mm cable exit', async () => {
  const [gpu, plug] = await Promise.all(['gpu_rtx5090_fe', 'pcie5_native_gpu'].map(loadModel))
  const bare = new Box3().setFromObject(gpu.scene, true)
  expect(bare.max.x - bare.min.x).toBeCloseTo(.304, 3)
  const shroud = new Box3().setFromObject(gpu.node('Cooler face'), true)
  expect(shroud.max.z - shroud.min.z).toBeCloseTo(.040, 3)
  const socket = gpu.node('SLOT_gpu.12v2x6')
  socket.add(plug.scene)
  const lead = world(plug.node('CABLE_plug.out')).sub(world(socket))
  expect(lead.length()).toBeCloseTo(.036, 5)
  expect(lead.angleTo(new Vector3(0,1,0)) * 180 / Math.PI).toBeCloseTo(33, 2)
})

it.each(legacySelections.filter(selection => selection.platform === 'z790'))(
  'routes the 650 mm cable for North XL + $gpu from every matching $psu port, loose and seated', async selection => {
    const content = buildContent(selection)
    const part = (id: string) => content.parts.find(p => p.id === id)!
    const [chassis, board, card, psu, head, plug, glass] = await Promise.all(
      ['case','motherboard','gpu','psu','pciePsu','pcieGpu','glassPanel'].map(id => loadModel(part(id).model)))
    chassis.node('SLOT_case.tray').add(board.scene)
    chassis.node('SLOT_case.psu').add(psu.scene)
    chassis.node('SLOT_case.side').add(glass.scene)
    board.node('SLOT_mb.pcie16_1').add(card.scene)

    const tether = part('pcieGpu').tether!
    const spec = { ...plugCableSpec(tether.lengthMm, tether.diameterMm), floorY: CASE_TRAY_Y_M }
    expect(spec.lengthM).toBe(.650)
    const side = glass.node('HANDLE_glass.panel') as Mesh
    const solids = [...meshes(card.scene), board.node('ATX PCB') as Mesh, side,
      chassis.node('Shroud roof datum.Satin white panels') as Mesh, chassis.node('Chassis.Folded steel') as Mesh]
    const receiver = content.slots.find(slot => slot.acceptsPart === 'pcieGpu')!
    const socket = card.node('SLOT_' + receiver.id)
    const state = completeState(content)
    const outlet = head.node(tether.node), end = plug.node('CABLE_plug.out')
    const mount = new Group()
    outlet.add(mount)
    const ports = content.slots.filter(slot => part('pciePsu').slotKinds.includes(slot.kind))
    const native = selection.gpu === 'rtx5090fe'
    expect(ports).toHaveLength(native ? 1 : selection.psu === 'rm1000x' ? 6 : 5)
    for (const angle of [0, Math.PI]) for (const port of ports) {
      state.placements.psu.rotation = angle === 0 ? 0 : 180
      const via = tether.route!.filter(point => evalCond(point.when, state)).map(point => chassis.node(point.node))
      psu.scene.rotation.y = angle
      psu.node('SLOT_' + port.id).add(head.scene)
      chassis.scene.updateMatrixWorld(true)
      const approach = socket.localToWorld(new Vector3(...receiver.cableApproach!)).sub(world(socket)).toArray()
      for (const hanging of [false, true]) {
        if (hanging) {
          mount.add(plug.scene)
          setHangingPose(mount, outlet, outletReach(outlet, via, spec.lengthM), tether.routeRest!,
            chassis.scene, CASE_TRAY_Y_M + (tether.tipBelowOriginMm ?? 0)/1000, via.at(-1))
        } else socket.add(plug.scene)
        chassis.scene.updateMatrixWorld(true)
        expect(new Box3().setFromObject(plug.scene, true).max.y).toBeLessThan(new Box3().setFromObject(side,true).min.y)
        const path = new CurvePath<Vector3>()
        path.curves = routedCurves([outlet, ...via, end].map(node => world(node).toArray()), spec, hanging ? undefined : approach)
        const rigidLength = world(outlet).distanceTo(world(head.node('PART_ROOT'))) + world(end).distanceTo(world(plug.node('PART_ROOT')))
        expect(path.getLength() + rigidLength).toBeLessThanOrEqual(spec.lengthM)
        const samples = path.getSpacedPoints(240)
        for (const object of solids) {
          const hit = firstContact(object, samples, spec.radiusM + (native ? .0004 : 0))
          expect(hit, [port.id, angle, hanging ? 'loose' : 'seated', object.name].join(' ')).toBe(-1)
        }
      }
    }
  })

it('keeps the partial GPU plug and its press stroke in the 390 px guided phone canvas', async () => {
  const content = buildContent(flagshipSelection)
  const state = demoState(content, { base: 's.pcieGpu', actions: [put('pcieGpu', 'gpu.12v2x6')] })
  const step = accessibleStep(content, state, content.steps.find(step => step.id === 's.pcieGpu')!)
  const { node } = await loadBuild(state, content)
  const shot = resolveShot(step.shot, node('gpu', 'SLOT_' + step.shot?.anchor))
  const width = 390, height = 316
  const frame = frameFor('board', width, height, { shot, boardInCase: true, towerOut: false,
    boardOrigin: world(node('case', 'SLOT_case.tray')).toArray() })
  const target = new Vector3(...frame.target)
  const camera = new PerspectiveCamera(frame.fov, width/height, .002, 5)
  camera.position.setFromSphericalCoords(frame.distance, frame.alignment!.polar, frame.alignment!.azimuth).add(target)
  camera.lookAt(target)
  camera.zoom = benchZoom(height)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const stage = stepGuidance(content, state, step).arrows[0].stage
  const handle = node('pcieGpu', stage.handle), point = gripPoint(handle)
  const ndc = handle.localToWorld(point.clone()).project(camera)
  expect(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))).toBeLessThan(.8)
  const canvas = { clientWidth: width, clientHeight: height } as HTMLCanvasElement
  expect(screenAxis(stage, handle, point, camera, canvas)?.lengthPx).toBeGreaterThanOrEqual(24)
})

it('preserves the PRO envelope, four ordered outputs and power latch on the tailward inclined header', async () => {
  const card = await loadModel('gpu_rtx_pro6000')
  const box = new Box3().setFromObject(card.scene, true)
  expect(box.max.x - box.min.x).toBeCloseTo(.3048, 3)
  const cooler = new Box3().setFromObject(card.node('Cooler face'), true)
  expect(cooler.max.y).toBeCloseTo(.1372, 3)
  expect(cooler.max.z - cooler.min.z).toBeCloseTo(.040, 3)
  const socket = card.node('SLOT_gpu.12v2x6')
  const outward = new Vector3(0,1,0).transformDirection(socket.matrixWorld)
  expect(outward.angleTo(new Vector3(0,1,0)) * 180/Math.PI).toBeCloseTo(33)
  expect(outward.x).toBeGreaterThan(.5)
  // The latch is on the local -Z side of the keyed terminal cavities.
  const latch = new Vector3(0,0,-1).transformDirection(socket.matrixWorld)
  expect(latch.x).toBeGreaterThan(.8)
  const outputs = [1,2,3,4].map(i => card.node('SLOT_gpu.dp'+i))
  expect(outputs.map(port => Math.round(world(port).y*1000))).toEqual([19,43,67,91])
  for (const port of outputs) expect(new Vector3(0,1,0).transformDirection(port.matrixWorld).x).toBeCloseTo(-1)
})
