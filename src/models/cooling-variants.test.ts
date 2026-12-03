import { expect, it } from 'vitest'
import { Box3, Mesh, Triangle, Vector3, type Object3D } from 'three'
import { buildContent } from '../content/builds'
import { am5Content } from '../content/am5'
import { doAction, put } from '../content/am5/cooler'
import { withIntelPlatform } from '../content/intel/platform'
import { withCooling } from '../content/liquid/cooling'
import { applyAction, createInitialState } from '../engine/apply'
import { completeState, stateForStep } from '../engine/presets'
import type { Action, BuildState, Content } from '../engine/types'
import { hoseCurve, hoseLength } from '../scene/liquid-hose'
import { firstContact, loadBuild, loadModel } from './build-fixture'

const radius = 0.0056
const types = ['am5', 'z790'] as const
const positions = types.flatMap((platform) =>
  (['north', 'northxl'] as const).flatMap((chassis) =>
    (chassis === 'north' ? (['nautilus240'] as const) : (['nautilus240', 'nautilus360'] as const)).map((cooler) => ({
      platform,
      chassis,
      cooler,
    })),
  ),
)
function meshes(root: Object3D) {
  const result: Mesh[] = []
  function visit(node: Object3D) {
    if (!node.visible || (node !== root && node.userData.name === 'PART_ROOT')) return
    if (node instanceof Mesh) result.push(node)
    node.children.forEach(visit)
  }
  visit(root)
  return result
}
function touchesBox(solid: Mesh, box: Box3) {
  const geometry = solid.geometry
  const attr = geometry.getAttribute('position')
  const indices = geometry.index
  const triangle = new Triangle()
  if (!box.intersectsBox(new Box3().setFromObject(solid))) return false
  for (let n = 0; n < (indices?.count ?? attr.count); n += 3) {
    for (const [j, vertex] of [triangle.a, triangle.b, triangle.c].entries()) {
      vertex.fromBufferAttribute(attr, indices?.getX(n + j) ?? n + j).applyMatrix4(solid.matrixWorld)
    }
    if (box.intersectsTriangle(triangle)) return true
  }
  return false
}
function withFury(content: Content): Content {
  return {
    ...content,
    parts: content.parts.map((part) => (part.id === 'ram1' || part.id === 'ram2' ? { ...part, model: 'dimm_fury_32' } : part)),
  }
}
function run(c: Content, state: BuildState, ...actions: Action[]) {
  for (const action of actions) {
    const next = applyAction(c, state, action)
    if (!next.ok) throw Error(next.reason)
    state = next.state
  }
  return state
}
it.each(positions)(
  '$platform/$chassis/$cooler keeps both real-length tubes clear through both installation orders',
  async ({ platform, chassis, cooler }) => {
    const content = buildContent({ platform, chassis, cooler, gpu: 'rtx5070fe', psu: 'rm850x' })
    const mounted = completeState(content)
    const loose = stateForStep(content, 's.aioRadiator')
    const pumpFirst = run(content, loose, doAction('aio.uncap'), put('cooler', 'mb.cooler.tower'))
    for (const [index, state] of [createInitialState(content), stateForStep(content, 's.aioPump'), pumpFirst, mounted].entries()) {
      const { node } = await loadBuild(state, content)
      const curves = [0, 1].map((i) => {
        const pump = node('cooler', 'ROUTE_pump.hose' + i),
          rad = node('aioRadiator', 'ROUTE_radiator.hose' + i)
        const length = hoseLength(rad)
        expect(length).toBe(cooler === 'nautilus240' ? 0.4 : 0.45)
        const curve = hoseCurve(
          pump.getWorldPosition(new Vector3()),
          rad.getWorldPosition(new Vector3()),
          new Vector3(0, 1, 0).transformDirection(pump.matrixWorld),
          new Vector3(0, 1, 0).transformDirection(rad.matrixWorld),
          i,
          length,
        )
        expect.soft(Math.abs(curve.getLength() - length), 'hose ' + i + ' length, state ' + index).toBeLessThan(0.001)
        return curve.getSpacedPoints(160)
      })
      const samples = curves.flat()
      const separation = Math.min(...curves[0].map((p) => Math.min(...curves[1].map((q) => p.distanceTo(q)))))
      expect.soft(separation, 'tube surfaces, state ' + index).toBeGreaterThan(2 * radius)
      const collisions: string[] = []
      for (const part of [
        'case',
        'aioBench',
        'topPanel',
        'glassPanel',
        'gpu',
        'motherboard',
        'epsCpu',
        'epsCpu2',
        'ram1',
        'ram2',
        'rearFan',
        'aioFan1',
        'aioFan2',
        'aioFan3',
      ]) {
        if (part !== 'case' && part !== 'aioBench' && !state.placements[part]) continue
        for (const m of meshes(node(part, 'PART_ROOT'))) {
          const sample = firstContact(m, samples, radius)
          if (sample >= 0) collisions.push(part + '/' + m.name + '/' + sample)
        }
      }
      expect.soft(collisions, 'hose contacts, state ' + index).toEqual([])
      if (state === mounted && cooler === 'nautilus240') {
        const box = new Box3().setFromObject(node('aioRadiator', 'PART_ROOT'), true)
        const bare = new Box3()
        for (const m of meshes(node('aioRadiator', 'PART_ROOT'))) bare.expandByObject(m, true)
        expect(bare.max.x - bare.min.x).toBeCloseTo(0.276, 3)
        // Bound only the fitted hardware. The 120 mm wide stack may overhang the top edge of a North board.
        for (const part of ['ram1', 'ram2', 'epsCpu', 'epsCpu2', 'rearFan']) {
          if (!state.placements[part]) continue
          const obstacle = new Box3()
          for (const m of meshes(node(part, 'PART_ROOT'))) obstacle.expandByObject(m, true)
          expect.soft(box.intersectsBox(obstacle), part + ' vs full fan/radiator stack').toBe(false)
        }
      }
    }
  },
  60_000,
)

// Fractal rates the standard North's affected DIMM/VRM area for 35 mm components.
// Verify the populated board and the taller 34.9 mm FURY Beast against the actual
// 52 mm fan-and-radiator envelope, including the CPU power plugs at the board edge.
it.each(types)('North top 240 clears the %s board and a populated FURY Beast kit', async (platform) => {
  const content = withCooling(platform === 'am5' ? am5Content : withIntelPlatform(am5Content), platform, 'north', 'nautilus240')
  const machine = withFury(content)
  const state = completeState(machine)
  const { node } = await loadBuild(state, machine)
  // A fan's daisy-chain socket and screws extend in different directions.
  // Each solid keeps its own envelope, including the fitted chain connector.
  const stack: Box3[] = []
  node('aioRadiator', 'PART_ROOT').traverseVisible(solid => {
    if (solid instanceof Mesh) {
      const positions = solid.geometry.getAttribute('position'), box = new Box3(), world = new Vector3()
      for (let i = 0; i < positions.count; i++) box.expandByPoint(world.fromBufferAttribute(positions, i).applyMatrix4(solid.matrixWorld))
      stack.push(box)
    }
  })
  for (const part of ['motherboard', 'ram1', 'ram2', 'epsCpu', ...(platform === 'z790' ? ['epsCpu2'] : [])]) {
    for (const solid of meshes(node(part, 'PART_ROOT'))) {
      expect(stack.some(box => touchesBox(solid, box)), part + '/' + solid.name).toBe(false)
    }
  }
  // The retaining roof holes share the eight screw axes. The depth datum also
  // leaves space for the washers below the closed perforated lid.
  const lid = node('topPanel', 'PART_ROOT')
  for (let i = 1; i <= 8; i++) {
    const screw = node('aioRadiator', 'HANDLE_rad.short' + i)
    const head = screw.localToWorld(new Vector3(0, 0.0023, 0))
    expect(lid.worldToLocal(head).y + 0.0035).toBeGreaterThan(0.0005)
  }
})

it('matches the i7 air kit fasteners to the LGA1700 78 mm pattern', async () => {
  const content = withCooling(withIntelPlatform(am5Content), 'z790', 'north', 'ba120')
  const { node } = await loadBuild(completeState(content), content)
  const origin = node('motherboard', 'SLOT_mb.aioBackplate')
  for (const side of ['E', 'W']) {
    for (const end of ['N', 'S']) {
      const head = node('coolerBracket' + side, 'PIVOT_bracket.screw' + end).getWorldPosition(new Vector3())
      const local = origin.worldToLocal(head)
      expect(Math.abs(local.x)).toBeCloseTo(0.039, 5)
      expect(Math.abs(local.z)).toBeCloseTo(0.039, 5)
    }
  }
  const b = await loadModel('ba120_lga1700_backplate')
  expect(new Box3().setFromObject(b.scene, true).getSize(new Vector3()).x).toBeGreaterThan(0.078)
})

it.each(types)('BA120 SE clears both 34.9 mm FURY DIMMs on the %s board', async (platform) => {
  const machine = withFury(withCooling(platform === 'am5' ? am5Content : withIntelPlatform(am5Content), platform, 'north', 'ba120'))
  const { node } = await loadBuild(completeState(machine), machine)
  for (const id of ['ram1', 'ram2']) {
    const envelope = new Box3().setFromObject(node(id, 'PART_ROOT'), true)
    for (const part of ['cooler', 'coolerFan', 'coolerBracketE', 'coolerBracketW']) {
      for (const solid of meshes(node(part, 'PART_ROOT'))) {
        expect(touchesBox(solid, envelope), id + ' vs ' + part + '/' + solid.name).toBe(false)
      }
    }
  }
})
