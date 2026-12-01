import { readFile } from 'node:fs/promises'
import { Group, PropertyBinding } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { am5Content } from '../content/am5'
import { targetPoses } from '../engine/poses'
import type { BuildState } from '../engine/types'
import { activeRoute, CASE_TRAY_Y_M, outletReach, restOffset, setHangingPose } from '../scene/cable'
import { instantiate } from '../scene/part-instance'
import { bindPose } from '../scene/pose-node'

export async function loadModel(model: string) {
  const bytes = await readFile(`public/models/${model}.glb`)
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')
  scene.updateMatrixWorld(true)
  const node = (name: string) => scene.getObjectByName(PropertyBinding.sanitizeNodeName(name))!
  return { scene, node }
}

export async function loadBuild(state: BuildState) {
  const installed = am5Content.parts.filter(part => part.fixed || state.placements[part.id])
  const models = new Map(await Promise.all(installed.map(async part =>
    [part.id, instantiate((await loadModel(part.model)).scene)] as const)))
  const scene = new Group()
  for (const part of installed.filter(p => p.fixed)) {
    const root = models.get(part.id)!.root
    if (part.position) root.position.fromArray(part.position)
    const parent = part.benchAnchor ? models.get('bench')!.nodes.get(part.benchAnchor)! : scene
    parent.add(root)
  }
  for (const [part, placement] of Object.entries(state.placements)) {
    const slot = am5Content.slots.find(s => s.id === placement.slot)!
    const socket = models.get(slot.host)!.nodes.get('SLOT_' + slot.id)!
    const root = models.get(part)!.root
    root.rotation.y = placement.rotation * Math.PI / 180
    socket.add(root)
  }
  const desk = models.get('bench')!.nodes.get('SLOT_desk.board')!
  desk.updateWorldMatrix(true, false)
  const home = { root: models.get('motherboard')!.nodes.get('PART_ROOT')!, homeWorld: desk.matrixWorld }
  for (const [key, pose] of Object.entries(targetPoses(am5Content, state))) {
    const [part, node] = key.split(':')
    const model = models.get(part)
    if (model) bindPose(model.nodes.get(node)!, part === 'motherboard' ? home : undefined).setTarget(pose, true)
  }
  scene.updateMatrixWorld(true)
  return { scene, node: (part: string, id: string) => models.get(part)!.nodes.get(id)! }
}

export async function hangCableEnd(id: string, state: BuildState, node: Awaited<ReturnType<typeof loadBuild>>['node']) {
  const part = am5Content.parts.find(p => p.id === id)!, tether = part.tether!
  const outlet = node(tether.host, tether.node)
  const routes = new Map(tether.route?.map(p => [p.part + ':' + p.node, node(p.part, p.node)]))
  const via = activeRoute(tether, state, routes), anchor = via.at(-1)
  const mount = new Group(), plug = instantiate((await loadModel(part.model)).scene)
  const plugNode = (name: string) => plug.nodes.get(name)!
  const poses = targetPoses(am5Content, state)
  for (const { node: pivot } of am5Content.poses.filter(pose => pose.part === id)) {
    bindPose(plugNode(pivot)).setTarget(poses[id + ':' + pivot], true)
  }
  outlet.add(mount)
  mount.add(plug.root)
  const desk = tether.host !== 'case' && state.placements.psu?.slot === 'bench.psuDesk', frame = node(desk ? 'bench' : 'case', 'PART_ROOT')
  const floor = (desk ? 0 : CASE_TRAY_Y_M) + (tether.tipBelowOriginMm ?? 0) / 1000
  setHangingPose(mount, outlet, outletReach(outlet, via, tether.lengthMm / 1000),
    restOffset(tether, anchor?.userData.name ?? 'outlet', state.placements[tether.host]?.rotation ?? 0), frame, floor, anchor)
  mount.updateWorldMatrix(true, true)
  return { node: plugNode }
}
