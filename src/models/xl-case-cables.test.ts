import { Group, Mesh, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { expect, it } from 'vitest'
import { flagshipSelection } from '../content/catalog'
import { buildContent } from '../content/builds'
import { stateForStep } from '../engine/presets'
import { activeRoute, outletReach } from '../scene/cable'
import { harnessPath } from './harness-fixture'
import { firstContact, loadBuild, loadModel } from './build-fixture'

it('takes the XL hub lead behind the board, through the lower opening and into CHA_FAN2', async () => {
  const content = buildContent(flagshipSelection)
  const state = stateForStep(content, 's.rearFan'), assembly = await loadBuild(state, content)
  const { node } = assembly, part = content.parts.find(p => p.id === 'frontFanLowerPlug')!, tether = part.tether!
  const { samples, radius, length } = await harnessPath(assembly, content, state, part)
  expect(length).toBeLessThanOrEqual(tether.lengthMm / 1000)

  const loose = { ...state, placements: { ...state.placements } }
  delete loose.placements[part.id]
  const routes = new Map(tether.route!.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, loose, routes), socket = node('motherboard', 'SLOT_mb.fan.CHA_FAN2')
  const proxy = new Group()
  node(tether.host, tether.node).add(proxy)
  const anchor = via.at(-1)!.getWorldPosition(new Vector3())
  const reach = outletReach(proxy, via, tether.lengthMm / 1000)
  expect(anchor.distanceTo(socket.localToWorld(new Vector3(0, .0097, 0)))).toBeLessThan(reach)
  for (const [part, name] of [['case','Chassis.Folded steel'], ['case','Chassis.Chalk white'], ['case','Shroud roof datum.Satin white panels'], ['motherboard','ATX PCB']]) {
    const obstacle = node(part, name) as Mesh
    expect(firstContact(obstacle, samples, radius), part + ':' + name).toBe(-1)
  }
})


it('keeps the two permanently fitted XL fan leads apart all the way to FAN2 and FAN3', async () => {
  const { node } = await loadModel('case_north_xl')
  const wire = (n: number) => node('Factory FAN' + n + ' lead.Grommet rubber') as Mesh
  const a = wire(2), b = wire(3)
  const toA = a.matrixWorld.clone().invert().multiply(b.matrixWorld)
  const nearest = new MeshBVH(a.geometry).closestPointToGeometry(b.geometry, toA)
  expect(nearest?.distance).toBeGreaterThan(.001)
})
