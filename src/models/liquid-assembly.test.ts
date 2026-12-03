import { expect, it } from 'vitest'
import { MeshBVH } from 'three-mesh-bvh'
import { Box3, Matrix4, Mesh, Vector3, type Object3D } from 'three'
import { buildContent } from '../content/builds'
import { doAction, put } from '../content/am5/cooler'
import { applyAction, createInitialState } from '../engine/apply'
import { completeState, stateForStep } from '../engine/presets'
import type { Action, BuildState } from '../engine/types'
import { hoseCurve, sealedHoseLength } from '../scene/liquid-hose'
import { firstContact, initialDeskLeads, loadBuild } from './build-fixture'

const content = buildContent({ platform: 'z790', gpu: 'rtx5090fe', psu: 'rm1000x' })
const tubeRadius = 0.0056
type Build = Awaited<ReturnType<typeof loadBuild>>

function act(state: BuildState, action: Action) {
  const result = applyAction(content, state, action)
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

function hoseSamples(build: Build, index: number) {
  const pump = build.node('cooler', 'ROUTE_pump.hose' + index)
  const radiator = build.node('aioRadiator', 'ROUTE_radiator.hose' + index)
  const normal = (end: Object3D) => new Vector3(0, 1, 0).transformDirection(end.matrixWorld)
  const curve = hoseCurve(
    pump.getWorldPosition(new Vector3()),
    radiator.getWorldPosition(new Vector3()),
    normal(pump),
    normal(radiator),
    index,
  )
  expect(Math.abs(curve.getLength() - sealedHoseLength)).toBeLessThan(0.001)
  return curve.getSpacedPoints(199)
}

// A populated case or board owns other complete parts. Do not count those
// descendants twice or treat a tube's contact with its own fitting as a collision.
function ownMeshes(root: Object3D) {
  const meshes: Mesh[] = []
  function visit(object: Object3D) {
    if (object !== root && object.userData.name === 'PART_ROOT') return
    if (object instanceof Mesh) meshes.push(object)
    for (const child of object.children) visit(child)
  }
  visit(root)
  return meshes
}

it('keeps both sealed hoses separated and clear in both possible mounting orders', async () => {
  const staged = stateForStep(content, 's.aioRadiator')
  const pumpFirst = act(act(staged, doAction('aio.uncap')), put('cooler', 'mb.cooler.tower'))
  expect(applyAction(content, pumpFirst, put('topPanel', 'case.top')).ok).toBe(false)
  const states = [createInitialState(content), stateForStep(content, 's.aioPump'), pumpFirst, completeState(content)]
  for (const state of states) {
    const build = await loadBuild(state, content)
    const left = hoseSamples(build, 0)
    const right = hoseSamples(build, 1)
    const allSamples = [...left, ...right]
    const separation = Math.min(...left.map((p) => Math.min(...right.map((q) => p.distanceTo(q)))))
    expect(separation).toBeGreaterThan(2 * tubeRadius + 0.003)
    expect(Math.min(...allSamples.map((p) => p.y))).toBeGreaterThan(tubeRadius)

    const obstacles = [
      'case',
      'aioBench',
      'topPanel',
      'glassPanel',
      'motherboard',
      'gpu',
      'ram1',
      'ram2',
      'epsCpu',
      'epsCpu2',
      'aioFan1',
      'aioFan2',
      'aioFan3',
      'rearFan',
    ]
    for (const id of obstacles) {
      if (id !== 'case' && id !== 'aioBench' && !state.placements[id]) continue
      for (const mesh of ownMeshes(build.node(id, 'PART_ROOT'))) {
        expect(firstContact(mesh, allSamples, tubeRadius), id + ' / ' + mesh.name).toBe(-1)
      }
    }
  }
})

it('reaches both fan headers and clears the raised mesh lid over all twelve short screws', async () => {
  const state = completeState(content)
  const { node } = await loadBuild(state, content)
  for (const [part, header] of [
    ['aioFan3', 'mb.fan.CHA_FAN1'],
    ['aioFan1', 'mb.fan.CPU_OPT'],
  ]) {
    const start = node(part, 'CABLE_rs120.out').getWorldPosition(new Vector3())
    const bend = node(part, 'ROUTE_rs120.pwm').getWorldPosition(new Vector3())
    const end = node('motherboard', 'SLOT_' + header).getWorldPosition(new Vector3())
    const lead = content.parts.find((def) => def.tether?.host === part)!.tether!
    expect(start.distanceTo(bend) + bend.distanceTo(end)).toBeLessThan(lead.lengthMm / 1000 - 0.01)
  }
  const radiator = node('aioRadiator', 'PART_ROOT')
  const bounds = new Box3().setFromObject(radiator, true)
  expect(bounds.max.x - bounds.min.x).toBeCloseTo(0.396, 3)
  // The fan-chain socket projects beyond the 52 mm radiator/fan stack at one corner.
  // Where two envelopes approach, measure the actual triangle surfaces in 3D.
  const stack: Mesh[] = []
  radiator.traverseVisible(m => { if (m instanceof Mesh) stack.push(m) })
  for (const part of ['motherboard', 'epsCpu', 'epsCpu2', 'ram1', 'ram2', 'rearFan']) {
    for (const hardware of ownMeshes(node(part, 'PART_ROOT'))) {
      const search = new Box3().setFromObject(hardware, true).expandByScalar(.018)
      for (const solid of stack) {
        if (!search.intersectsBox(new Box3().setFromObject(solid, true))) continue
        const tree = solid.geometry.boundsTree ??= new MeshBVH(solid.geometry)
        hardware.geometry.boundsTree ??= new MeshBVH(hardware.geometry)
        const relative = new Matrix4().copy(solid.matrixWorld).invert().multiply(hardware.matrixWorld)
        const contact = tree.closestPointToGeometry(hardware.geometry, relative, undefined, undefined, 0, .018)
        expect(contact, `${part}/${hardware.name} within 18 mm of ${solid.name}`).toBeNull()
      }
    }
  }
  const lid = node('topPanel', 'PART_ROOT')
  for (let number = 1; number <= 12; number++) {
    const head = node('aioRadiator', 'HANDLE_rad.short' + number)
    const bitFace = head.localToWorld(new Vector3(0, 0.0023, 0))
    // The inner skin is 3.4 mm outside the folded perimeter datum (local -Y).
    expect(lid.worldToLocal(bitFace).y + 0.0034).toBeGreaterThan(0.0005)
  }
})

it('carries the fitted hose surfaces with the case while it stands for SATA installation', async () => {
  const storageBuild = buildContent({ platform: 'am5', chassis: 'north', cooler: 'nautilus240', gpu: 'pulse9070xt', psu: 'rm850x', storage: 'nm790-dm008' })
  const flat = stateForStep(storageBuild, 's.sataStand')
  const vertical = applyAction(storageBuild, flat, doAction('storage.stand'))
  if (!vertical.ok) throw Error(vertical.reason)
  async function hoseVertices(state: BuildState) {
    const { node } = await loadBuild(state, storageBuild)
    const leads = await initialDeskLeads(storageBuild, state, node)
    const pump = node('cooler', 'PART_ROOT')
    return leads.filter(lead => lead.host === 'hoses').flatMap(lead => {
      const hose = lead.meshes[0], vertices = hose.geometry.getAttribute('position')
      return Array.from({ length: vertices.count }, (_, i) =>
        pump.worldToLocal(new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(hose.matrixWorld)))
    })
  }
  const onDesk = await hoseVertices(flat), upright = await hoseVertices(vertical.state)
  expect(upright.length).toBeGreaterThan(1000)
  expect(upright.length).toBe(onDesk.length)
  expect(Math.max(...upright.map((v, i) => v.distanceTo(onDesk[i])))).toBeLessThan(.000005)
})

it.each((['am5','z790'] as const).flatMap(platform => (['north','northxl'] as const).flatMap(chassis =>
  (['ba120','nautilus240','nautilus360'] as const).filter(cooler => chassis === 'northxl' || cooler !== 'nautilus360')
    .map(cooler => ({ platform, chassis, cooler })))
))('keeps the installed PRO cooler, power cable and hoses clear on $platform / $chassis / $cooler', async selection => {
  const c = buildContent({ ...selection, gpu: 'rtxpro6000', psu: 'rm1000x' })
  const state = completeState(c), scene = await loadBuild(state, c)
  const { harnessPath } = await import('./harness-fixture')
  const lead = await harnessPath(scene, c, state, c.parts.find(p => p.id === 'pcieGpu')!)
  const glass = new Box3().setFromObject(scene.node('glassPanel','HANDLE_glass.panel'), true)
  const clearance = glass.min.y - Math.max(...lead.samples.map(p => p.y)) - lead.radius
  expect(clearance).toBeGreaterThan(.002)
  const card = ownMeshes(scene.node('gpu','PART_ROOT')).filter(m => !m.name.startsWith('HANDLE_gpu'))
  for (const part of ['cooler','aioRadiator','aioFan1','aioFan2','aioFan3','coolerFan']) {
    if (!state.placements[part]) continue
    for (const obstacle of ownMeshes(scene.node(part,'PART_ROOT'))) {
      const wall = new Box3().setFromObject(obstacle,true)
      for (const mesh of card) expect(wall.intersectsBox(new Box3().setFromObject(mesh,true)), part).toBe(false)
      expect(firstContact(obstacle, lead.samples, lead.radius), part).toBe(-1)
    }
  }
  if (selection.cooler === 'ba120') return
  for (const index of [0,1]) {
    const hose = hoseSamples(scene, index)
    for (const mesh of card) expect(firstContact(mesh,hose,tubeRadius)).toBe(-1)
    const gap = Math.min(...hose.map(p => Math.min(...lead.samples.map(q => p.distanceTo(q))))) - lead.radius - tubeRadius
    expect(gap).toBeGreaterThan(0)
  }
})
