import { expect, it } from 'vitest'
import { Box3, Group, MathUtils, Mesh, Object3D, Raycaster, TubeGeometry, Vector2, Vector3, type Curve } from 'three'
import { am5Content as content } from '../content/am5'
import { buildContent, defaultSelection } from '../content/builds'
import { installMatingFace } from './snap'
import { instantiate } from './part-instance'
import { activeDepartureMm, activeRoute, outletReach, plugCableSpec, restOffset, routedCurves, setHangingPose } from './cable'
import { targetPoses } from '../engine/poses'
import { bindPose } from './pose-node'
import { completeState, demoState } from '../engine/presets'
import { nextStep } from '../engine/guide'
import { loadBuild, loadModel } from '../models/build-fixture'
import { chooseFraming, frameFor, isHdmiPort } from './bench-camera'
import { cameraFor, canvases, checkHit } from './__fixtures__/power-camera'

it('frames the completed build and both cable drags at the power hardware', () => {
  const build = completeState(content)
  const assembly = demoState(content, { base: 'initial', actions: [{ type: 'do', action: 'power.button' }] })
  const gpu = content.parts.find(p => p.id === 'gpu')!
  expect(chooseFraming({ content, build: assembly })).toBe('board')
  expect(chooseFraming({ content, build: assembly, step: nextStep(content, assembly) })).toBe('board')
  expect(chooseFraming({ content, build: assembly, step: { ...content.steps[0], framing: 'powerRear' } })).toBe('powerRear')
  expect(chooseFraming({ content, build })).toBe('power')
  expect(chooseFraming({ content, build, draggedPart: gpu })).toBe('board')
  for (const id of ['acPlug', 'hdmiPlug']) {
    const draggedPart = content.parts.find(p => p.id === id)!
    expect(chooseFraming({ content, build: assembly, draggedPart, manual: 'case' })).toBe('powerRear')
  }
  const ctx = { boardInCase: true, boardOrigin: [0, 0, 0] as [number, number, number], towerOut: true }
  const shots = ['power', 'powerRear', 'powerScreen', 'powerTop'] as const
  expect(new Set(shots.map(kind => JSON.stringify(frameFor(kind, 320, 300, ctx)))).size).toBe(4)
})

const at = (node: Object3D) => node.getWorldPosition(new Vector3())

function checkWire(curves: Curve<Vector3>[], diameter: number, length: number, solids: Mesh[]) {
  expect(curves.reduce((sum, curve) => sum + curve.getLength(), 0)).toBeLessThanOrEqual(length)
  const ray = new Raycaster()
  for (const curve of curves) {
    const points = curve.getPoints(200)
    const extent = new Box3().setFromPoints(points).expandByScalar(diameter / 2)
    const nearby = solids.filter(mesh => extent.intersectsBox(new Box3().setFromObject(mesh)))
    const tube = new TubeGeometry(curve, 200, diameter / 2, 6)
    const surface = tube.getAttribute('position')
    for (let side = 0; side <= 6; side++) {
      let previous = side === 6 ? points[0] : new Vector3().fromBufferAttribute(surface, side)
      for (let i = 1; i <= 200; i++) {
        const next = side === 6 ? points[i] : new Vector3().fromBufferAttribute(surface, i * 7 + side)
        const delta = next.clone().sub(previous)
        if (next.y < -.00001) throw new Error('线穿过桌面')
        // Both reliefs intentionally touch the end faces of the swept tube.
        ray.near = i === 1 && curve === curves[0] ? .00001 : 0
        ray.far = delta.length() - (i === 200 && curve === curves.at(-1) ? .00001 : 0)
        ray.set(previous, delta.normalize())
        const hit = ray.intersectObjects(nearby, false)[0]
        if (hit) throw new Error('线束穿过 ' + hit.object.name + ' @ ' + hit.point.toArray() + ' sample ' + i + ', end distance ' + hit.point.distanceTo(next))
        previous = next
      }
    }
    tube.dispose()
  }
}

it.each([
  [false, 'case.psu', defaultSelection], [true, 'case.psu', defaultSelection],
  [false, 'bench.psuDesk', defaultSelection], [true, 'bench.psuDesk', defaultSelection],
  [true, 'case.psu', { gpu: 'pulse9060xt', psu: 'rm1000x' }],
  [true, 'case.psu', { gpu: 'rtxpro6000', psu: 'rm1000x' }],
  [true, 'case.psu', { cpu: 'i714700k', chassis: 'northxl', gpu: 'rtxpro6000', psu: 'rm1000x' }],
] as const)('power close-ups and routed cables with glass mounted = %s, PSU at %s and parts %j', async (glass, seat, selection) => {
  const content = buildContent(selection)
  const hdmiPorts = content.slots.map(slot => slot.id).filter(isHdmiPort)
  const state = completeState(content)
  state.placements.glassPanel.slot = glass ? 'case.side' : 'bench.glassDesk'
  state.placements.psu.slot = seat
  for (const rotation of [0, 180] as const) {
    state.placements.psu.rotation = rotation
    const build = await loadBuild(state, content)
    const nodes = new Map<string, Object3D>()
    for (const slot of content.slots.filter(slot => slot.matingFace)) {
      const node = build.node(slot.host, 'SLOT_' + slot.id)
      installMatingFace(node, slot.matingFace!)
      nodes.set(slot.id, node)
    }
    const rocker = build.node('psu', 'PIVOT_psu.rocker')
    const rockerBinding = bindPose(rocker)
    nodes.set('button', build.node('case', 'HANDLE_case.powerButton'))
    nodes.set('screen', build.node('monitor', 'SCREEN_monitor'))
    const objects: Object3D[] = [], solids: Mesh[] = []
    build.scene.traverseVisible(n => { if (n instanceof Mesh) { objects.push(n); solids.push(n) } })
    objects.push(...[...nodes.values()].filter(n => !(n instanceof Mesh)))
    for (const [width, height] of canvases) {
      const overview = cameraFor('power', 'psu.ac', nodes, width, height)
      for (const key of ['button', 'screen', 'psu.ac', ...hdmiPorts]) {
        const ndc = at(nodes.get(key)!).project(overview)
        expect(Math.max(Math.abs(ndc.x), Math.abs(ndc.y))).toBeLessThan(.98)
      }
      for (const key of ['button', 'screen']) {
        const subject = nodes.get(key)!
        const ndc = new Box3().setFromObject(subject, true).getCenter(new Vector3()).project(overview)
        const ray = new Raycaster()
        ray.setFromCamera(new Vector2(ndc.x, ndc.y), overview)
        expect(ray.intersectObjects(objects, false)[0]?.object, '总览 ' + key).toBe(subject)
      }
      const screen = nodes.get('screen')!
      const read = cameraFor('powerScreen', 'psu.ac', nodes, width, height)
      const projected = at(screen).project(read)
      const ray = new Raycaster()
      ray.setFromCamera(new Vector2(projected.x, projected.y), read)
      expect(ray.intersectObjects(objects, false)[0]?.object).toBe(screen)
      for (const focus of hdmiPorts) {
        const node = nodes.get(focus)!
        const camera = cameraFor('powerRear', focus, nodes, width, height)
        checkHit(node, at(node), camera, objects, width, height)
        const neighbours = focus === 'mb.hdmi' ? [new Vector3(0, 0, -.0138)]
          : selection.gpu === 'dual5060ti' ? [22, 44, 66].map(mm => new Vector3(mm / 1000, 0, 0)) : []
        for (const offset of neighbours) {
          const projected = node.localToWorld(offset).project(camera)
          const ray = new Raycaster()
          ray.setFromCamera(new Vector2(projected.x, projected.y), camera)
          expect(ray.intersectObject(node, false)).toHaveLength(0)
        }
      }
      const button = nodes.get('button')!
      checkHit(button, new Box3().setFromObject(button).getCenter(new Vector3()), cameraFor('powerTop', 'psu.ac', nodes, width, height), objects, width, height)
      for (const on of [true, false]) {
        const flags = { ...state.flags, 'power.switch': on }
        const pose = targetPoses(content, { ...state, flags })['psu:PIVOT_psu.rocker']
        rockerBinding.setTarget(pose, true)
        expect(MathUtils.radToDeg(rocker.rotation.z)).toBeCloseTo(on ? rocker.userData.onDeg : rocker.userData.offDeg, 4)
        rocker.updateWorldMatrix(true, true)
        for (const key of ['on', 'off']) {
          const node = build.node('psu', 'HANDLE_psu.rocker.' + key)
          const camera = cameraFor('powerRear', 'psu.ac', nodes, width, height)
          checkHit(node, at(node), camera, objects, width, height)
          const ink = build.node('psu', key === 'on' ? 'On mark' : 'Off mark') as Mesh
          const mark = ink.localToWorld(new Vector3().fromBufferAttribute(ink.geometry.getAttribute('position'), 0)).project(camera)
          const ray = new Raycaster()
          ray.setFromCamera(new Vector2(mark.x, mark.y), camera)
          expect(ray.intersectObjects(objects, false)[0]?.object).toBe(node)
        }
      }
    }
    for (const [id, destinations] of [['acPlug', ['psu.ac']], ['hdmiPlug', hdmiPorts]] as const) {
      const part = content.parts.find(p => p.id === id)!, tether = part.tether!
      const outlet = build.node(tether.host, tether.node)
      const routes = new Map(tether.route!.map(route => [route.part + ':' + route.node, build.node(route.part, route.node)]))
      const departureMm = activeDepartureMm(tether, state)
      const via = activeRoute(tether, state, routes)
      const plug = instantiate((await loadModel(part.model)).scene)
      const grip = plug.nodes.get('HANDLE_plug.body')!
      nodes.set(id, grip)
      for (const destination of [null, ...destinations]) {
        const mount = new Group(), anchor = via.at(-1)
        const slot = content.slots.find(s => s.id === destination)
        const socket = slot && nodes.get(slot.id)!
        if (socket) socket.add(mount)
        else {
          outlet.add(mount)
          setHangingPose(mount, outlet, outletReach(outlet, via, tether.lengthMm / 1000, departureMm / 1000),
            restOffset(tether, anchor?.userData.name ?? 'outlet', 0), undefined, 0, anchor)
        }
        mount.add(plug.root)
        mount.updateWorldMatrix(true, true)
        const end = plug.nodes.get('CABLE_plug.out')!
        const points = [outlet, ...via, end].map(n => at(n).toArray())
        const approach = new Vector3(...slot?.cableApproach ?? [0, .035, 0] as const).applyQuaternion((socket ?? end).getWorldQuaternion(mount.quaternion.clone())).toArray()
        const curves = routedCurves(points, plugCableSpec(tether.lengthMm, tether.diameterMm), approach,
          new Vector3(0, departureMm / 1000, 0).applyQuaternion(outlet.getWorldQuaternion(mount.quaternion.clone())).toArray())
        checkWire(curves, tether.diameterMm! / 1000, tether.lengthMm / 1000, [...solids, ...plug.meshes])
        for (const [width, height] of canvases) {
          const camera = cameraFor('powerRear', destination ?? id, nodes, width, height)
          const center = new Box3().setFromObject(grip, true).getCenter(new Vector3())
          checkHit(grip, center, camera, [...objects, ...plug.meshes], width, height)
          if (destination === 'psu.ac') {
            for (const end of ['on', 'off']) {
              const cap = build.node('psu', 'HANDLE_psu.rocker.' + end)
              checkHit(cap, at(cap), camera, [...objects, ...plug.meshes], width, height)
            }
          }
        }
        mount.removeFromParent()
      }
    }
  }
}, 30_000)
