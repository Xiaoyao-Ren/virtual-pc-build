import { Box3, MathUtils, Mesh, PerspectiveCamera, Raycaster, Spherical, Vector2, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { buildContent, defaultSelection } from '../content/builds'
import { screwFaceVisibility, visualMeshes } from './visible-surface'
import { turnScrews } from '../content/am5/m2'
import { applyAction, canLift } from '../engine/apply'
import { guidedStep, nextStep } from '../engine/guide'
import { demoState, stateForStep } from '../engine/presets'
import { TURN_GUIDE_RADIUS_PX } from '../interaction/turn'
import { gripPoint, turnPivot } from './gesture-geometry'
import { modelBounds } from './snap'
import { stepGuidance } from './step-guidance'
import { initialDeskLeads, loadBuild, loadModel } from '../models/build-fixture'
import { benchCamera, benchZoom, chooseFraming, frameFor, resolveShot, stepShot, viewingRearFanMount, initialOrbitTarget, type PsuWorkArea } from './bench-camera'

async function workView(step: string, width: number, height: number, psuArea?: PsuWorkArea, carrying?: string, build = stateForStep(am5Content, step), content = am5Content, includeLeads = false) {
  const boardInCase = build.placements.motherboard.slot === 'case.tray'
  const { scene, node } = await loadBuild(build, content)
  const boardOrigin = node('motherboard', 'PART_ROOT').getWorldPosition(new Vector3()).toArray()
  const definition = guidedStep(content.steps.find(s => s.id === step)!, build)
  const draggedPart = content.parts.find(p => p.id === carrying)
  const input = { step: definition, draggedPart, build, content }
  const shot = stepShot(build, definition, draggedPart, content)
  function subject(key?: string) {
    if (!key) return
    if (key.includes(':')) return node(...key.split(':') as [string, string])
    return node(content.slots.find(s => s.id === key)!.host, 'SLOT_' + key)
  }
  const frame = frameFor(psuArea ? 'case' : chooseFraming(input), width, height, { shot: resolveShot(shot, subject(shot?.anchor), subject(shot?.secondAnchor)), carrying, rearFanMount: viewingRearFanMount(input), glassMounted: build.placements.glassPanel?.slot === 'case.side', boardOrigin, boardInCase, towerOut: !!build.placements.cooler, psuArea,
    subject: psuArea === 'deskSockets' ? node('psu', 'SLOT_psu.cpuPcie2').getWorldPosition(new Vector3()).toArray() : undefined })
  const orbit = new Spherical().setFromVector3(new Vector3(...benchCamera.position).sub(new Vector3(...initialOrbitTarget(width, height))))
  const camera = new PerspectiveCamera(frame.fov, width / height, .002, 5)
  camera.position.setFromSphericalCoords(frame.distance, frame.alignment?.polar ?? orbit.phi + (frame.polarOffset ?? 0),
    frame.alignment?.azimuth ?? orbit.theta + (frame.azimuthOffset ?? 0)).add(new Vector3(...frame.target))
  camera.lookAt(...frame.target)
  camera.zoom = benchZoom(height)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const meshes: Mesh[] = []
  scene.traverseVisible(obj => { if (obj instanceof Mesh) meshes.push(obj) })
  if (includeLeads) for (const lead of await initialDeskLeads(content, build, node)) meshes.push(...lead.meshes)
  const ray = new Raycaster()
  function hit(aim: Vector3, dx = 0, dy = 0) {
    const p = aim.clone().project(camera)
    ray.setFromCamera(new Vector2(p.x + 2 * dx / width, p.y - 2 * dy / height), camera)
    return ray.intersectObjects(meshes, false)[0]?.object
  }
  function coverage(part: string, name: string) {
    const head = node(part, name), p = turnPivot(head).getWorldPosition(new Vector3()).project(camera)
    return screwFaceVisibility(visualMeshes(head), meshes, (dx, dy) => {
      ray.setFromCamera(new Vector2(p.x + 2 * dx / width, p.y - 2 * dy / height), camera)
      return ray
    })
  }
  return { node, hit, camera, coverage }
}

it('shows both spring screw heads outside the fin stack', async () => {
  const { hit, node } = await workView('s.coolerSprings', 1103, 674)
  for (const side of ['W', 'E']) {
    const screw = node('cooler', 'HANDLE_cooler.spring' + side)
    expect(hit(screw.getWorldPosition(new Vector3()))?.userData.name).toBe(screw.userData.name)
  }
})

it.each([[1103, 674], [390, 267]])('shows a PSU body point 80px from the bracket cue at %i x %i', async (w, h) => {
  const { hit, node } = await workView('s.psuBracketOn', w, h, 'desk')
  const socket = node('psu', 'SLOT_psu.bracket').getWorldPosition(new Vector3())
  const root = node('psu', 'PART_ROOT')
  expect(Array.from({ length: 36 }, (_, i) => MathUtils.degToRad(i * 10)).some(a => {
    const front = hit(socket, 80 * Math.cos(a), 80 * Math.sin(a))
    return front && root.getObjectById(front.id)
  })).toBe(true)
})

it('keeps the phone source ring on either side of the open PSU bracket fully on canvas', async () => {
  const { modelBounds } = await import('./snap')
  const { node, camera } = await workView('s.psuBracketOn', 390, 267, 'desk')
  const root = node('psuBracket', 'PART_ROOT')
  for (const corner of modelBounds(root).corners) {
    const p = root.localToWorld(corner.clone()).project(camera)
    expect(Math.min((1 - Math.abs(p.x)) * 195, (1 - Math.abs(p.y)) * 133.5)).toBeGreaterThan(24)
  }
})

it('leaves room to turn the Q-Latch outwards on a phone', async () => {
  const { camera, node } = await workView('s.m2LatchOpen', 390, 267)
  const p = node('motherboard', 'HANDLE_mb.m2_1.latch').getWorldPosition(new Vector3()).project(camera)
  expect((1 + p.x) * 195).toBeGreaterThan(85)
})

it('shows the entire resting bracket from the open side before pickup', async () => {
  const { hit, node } = await workView('s.psuBracketOn', 1103, 674, 'desk')
  const grip = node('psuBracket', 'HANDLE_psuBracket.frame')
  let blocked = 0
  grip.traverse(obj => {
    if (!(obj instanceof Mesh)) return
    const attr = obj.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i += 31) {
      const first = hit(obj.localToWorld(new Vector3().fromBufferAttribute(attr, i)))
      for (let parent = first?.parent; parent; parent = parent.parent) {
        if (parent === node('case', 'PART_ROOT')) { blocked++; break }
      }
    }
  })
  expect(blocked).toBe(0)
})

it.each([[1103, 728], [390, 380]])('separates neighbouring modular ports by two 25px tolerances at %i x %i', async (w, h) => {
  const { camera, node } = await workView('s.pciePsu', w, h, 'deskSockets')
  const ports = [1, 2, 3, 4].map(i => node('psu', 'SLOT_psu.cpuPcie' + i).getWorldPosition(new Vector3()).project(camera))
  for (const [i, a] of ports.entries()) for (const b of ports.slice(i + 1)) {
    expect(Math.hypot((a.x - b.x) * w / 2, (a.y - b.y) * h / 2)).toBeGreaterThan(50)
  }
})

it.each(['s.m2Heatsink', 's.m2Return'])('shows metal at the phone M.2 grip in %s', async step => {
  const { gripPoint } = await import('./gesture-geometry')
  const { node, hit } = await workView(step, 390, 267)
  const handle = node('motherboard', 'HANDLE_mb.m2_1.heatsink')
  const front = hit(handle.localToWorld(gripPoint(handle, undefined, am5Content.parts.find(p => p.id === 'motherboard')!.gripPoints?.[handle.userData.name])))
  expect(front && handle.getObjectById(front.id), front?.name).toBeDefined()
})

it.each(['s.psuBracketScrews', 's.psuBracketLock', 's.pciScrews', 's.gpuScrews', 's.mbScrewsTighten'].flatMap(step =>
  [[390, 267], [1103, 674]].map(([w, h]) => ({ step, w, h }))))(
  'keeps adjacent screw heads distinct and exposed at $step ($w × $h)', async ({ step, w, h }) => {
    const { stepGuidance } = await import('./step-guidance')
    const { turnPivot } = await import('./gesture-geometry')
    const build = stateForStep(am5Content, step)
    const guidance = stepGuidance(am5Content, build, am5Content.steps.find(s => s.id === step)!)
    const { node, camera, hit } = await workView(step, w, h, 'bay')
    const screws = guidance.arrows.map(({ stage }) => ({ stage, pivot: turnPivot(node(stage.part, stage.handle)).getWorldPosition(new Vector3()) }))
    const center = screws.reduce((sum, entry) => sum.add(entry.pivot), new Vector3()).divideScalar(screws.length)
    const points = screws.map(({ pivot }) => pivot.clone().project(camera))
    for (const [i, a] of points.entries()) {
      expect(hit(screws[i].pivot)?.userData.name).toBe(screws[i].stage.handle)
      expect(Math.abs(a.x)).toBeLessThan(.9)
      expect(Math.abs(a.y)).toBeLessThan(.86)
      if (step === 's.mbScrewsTighten') expect(Math.min((1 - Math.abs(a.x)) * w / 2, (1 - Math.abs(a.y)) * h / 2)).toBeGreaterThan(28)
      for (const b of points.slice(i + 1)) {
        expect(Math.hypot((a.x - b.x) * w / 2, (a.y - b.y) * h / 2), JSON.stringify(center.toArray())).toBeGreaterThan(55)
      }
    }
  })

it.each(['s.m2Film', 's.m2Return'])('shows the flipped heatsink and its arrow away from the top edge at %s', async step => {
  const { node, camera } = await workView(step, 390, 267)
  const grip = node('motherboard', 'HANDLE_mb.m2_1.heatsink')
  const center = grip.getWorldPosition(new Vector3())
  expect((1 - center.project(camera).y) * 133.5).toBeGreaterThan(38)
})

it.each([
  ['s.boardIntoCase', 'motherboard', 'case', 'case.tray'],
  ['s.gpuSeat', 'gpu', 'motherboard', 'mb.pcie16_1'],
  ['s.glassOn', 'glassPanel', 'case', 'case.side'],
])('leaves a visible 80px target on the receiving assembly when carrying in %s', async (step, carrying, host, slot) => {
  const { node, hit } = await workView(step, 390, 267, undefined, carrying)
  const mount = node(host, 'SLOT_' + slot).getWorldPosition(new Vector3())
  const root = node(host, 'PART_ROOT')
  expect(Array.from({ length: 36 }, (_, i) => Math.PI * i / 18).some(a => {
    const front = hit(mount, 80 * Math.cos(a), 80 * Math.sin(a))
    return front && root.getObjectById(front.id)
  })).toBe(true)
})

it('shows the tower parking place before picking the tower from the tray on a phone', async () => {
  const { node, camera } = await workView('s.coolerFilm', 390, 267)
  const point = node('bench', 'SLOT_mb.cooler.towerDesk').getWorldPosition(new Vector3()).project(camera)
  expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(.94)
})

const specialSteps = am5Content.steps.filter(step => step.shot).map(step => step.id)
it.each(specialSteps)('keeps unrelated fan, standoff and glass destinations visible during %s', async step => {
  const parkedGlass = stateForStep(am5Content, step).placements.glassPanel?.slot === 'bench.glassDesk'
  for (const [width, height] of [[1103, 674], [390, 267]]) {
    for (const [part, slot] of [['rearFan', 'case.rearFan'], ['standoff.H', 'case.hole.H'], ['glassPanel', parkedGlass ? 'case.side' : 'bench.glassDesk']]) {
      const { camera, node } = await workView(step, width, height, undefined, part)
      const p = node(am5Content.slots.find(s => s.id === slot)!.host, 'SLOT_' + slot).getWorldPosition(new Vector3()).project(camera)
      expect(Math.max(Math.abs(p.x), Math.abs(p.y)), part + ' at ' + width).toBeLessThan(1)
    }
  }
})

it('resolves per-handle grip points from motherboard content', () => {
  const part = am5Content.parts.find(p => p.id === 'motherboard')!
  for (const handle of ['HANDLE_mb.m2_1.heatsink', 'HANDLE_mb.cooler.hookN', 'HANDLE_mb.cooler.hookS']) {
    expect(part.gripPoints?.[handle]).toBeDefined()
  }
})

it.each([[1103, 674], [390, 267]])('isolates the empty tower parking surface from the CPU mount at %i × %i', async (width, height) => {
  const { node, camera } = await workView('s.coolerFilm', width, height)
  const cpu = node('motherboard', 'SLOT_mb.cooler.tower').getWorldPosition(new Vector3()).project(camera)
  const dx = Math.max(0, Math.abs(cpu.x) - 1) * width / 2
  const dy = Math.max(0, Math.abs(cpu.y) - 1) * height / 2
  expect(Math.hypot(dx, dy)).toBeGreaterThan(110)
})

it.each([[1103, 674], [390, 267]])('keeps the full tower parking ring inside the viewport at %i × %i', async (width, height) => {
  const { node, camera } = await workView('s.coolerFilm', width, height)
  const mount = node('bench', 'SLOT_mb.cooler.towerDesk')
  const marker = am5Content.slots.find(s => s.id === 'mb.cooler.towerDesk')!.marker!
  const xy = (p: Vector3) => {
    const v = mount.localToWorld(p).project(camera)
    return [(v.x + 1) * width / 2, (1 - v.y) * height / 2]
  }
  const middle = new Vector3(...marker.center), [cx, cy] = xy(middle.clone())
  for (const signX of [-1, 1]) for (const signZ of [-1, 1]) {
    const [x, y] = xy(middle.clone().add(new Vector3(signX * marker.size[0] / 2, 0, signZ * marker.size[1] / 2)))
    expect(Math.hypot(x - cx, y - cy) + 4).toBeLessThan(Math.min(cx, width - cx, cy, height - cy))
  }
})

it.each([['s.boardIntoCase', 267], ['s.glassOn', 267], ['s.glassOn', 370.390625]] as const)('keeps the centre of the waiting body and its cue in %s on the %ipx phone canvas', async (step, height) => {
  const { modelBounds } = await import('./snap')
  const { loadModel } = await import('../models/build-fixture')
  const { node, camera } = await workView(step, 390, height)
  const id = step === 's.glassOn' ? 'glassPanel' : 'motherboard'
  const { model } = am5Content.parts.find(p => p.id === id)!
  const centre = modelBounds((await loadModel(model)).scene).center.clone()
  const p = node(id, 'PART_ROOT').localToWorld(centre).project(camera)
  expect(Math.min((1 - Math.abs(p.x)) * 195, (1 - Math.abs(p.y)) * height / 2)).toBeGreaterThan(24)
})

it('gives every handhold on the parked tower 40px of travel to every 80px CPU drop on the phone', async () => {
  const { node, camera } = await workView('s.coolerTower', 390, 267)
  const target = node('motherboard', 'SLOT_mb.cooler.tower').getWorldPosition(new Vector3()).project(camera)
  let nearest = Infinity
  node('cooler', 'PART_ROOT').traverseVisible(obj => {
    if (!(obj instanceof Mesh)) return
    const vertices = obj.geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const p = obj.localToWorld(new Vector3().fromBufferAttribute(vertices, i)).project(camera)
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue
      nearest = Math.min(nearest, Math.hypot((p.x - target.x) * 195, (p.y - target.y) * 133.5))
    }
  })
  expect(Number.isFinite(nearest)).toBe(true)
  expect(nearest).toBeGreaterThan(120)
})

it.each([[1103, 674], [390, 267]])('shows the parking slot when the spring screw host is lifted at %i × %i', async (width, height) => {
  const { node, camera } = await workView('s.coolerSprings', width, height, undefined, 'cooler')
  const p = node('bench', 'SLOT_mb.cooler.towerDesk').getWorldPosition(new Vector3()).project(camera)
  expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(1)
})

it.each([[1103, 674], [390, 267]])('shows a pickable tower at its actual CPU mount after the film mistake at %i × %i', async (width, height) => {
  const build = demoState(am5Content, am5Content.mistakes.find(m => m.id === 'cooler.filmOn')!.demo!)
  const step = nextStep(am5Content, build)!
  expect(step.id).toBe('s.coolerFilm')
  const { node, camera, hit } = await workView(step.id, width, height, undefined, undefined, build)
  const root = node('cooler', 'PART_ROOT')
  const centre = new Vector3(0, .075, 0)
  root.localToWorld(centre)
  const p = centre.clone().project(camera)
  expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(1)
  expect(root.getObjectById(hit(centre)!.id)).toBeDefined()
  expect(canLift(am5Content, build, 'cooler').ok).toBe(true)
})

const actionsOf = (id: string) => am5Content.steps.find(step => step.id === id)!.solution
it.each([false, true])('guides the mounted M.2 film mistake on its actual cover (tightened: %s)', async tightened => {
  const mistake = am5Content.mistakes.find(m => m.id === 'm2.filmOn')!.demo!
  const build = demoState(am5Content, tightened ? { ...mistake, actions: [...mistake.actions, ...turnScrews(1)] } : mistake)
  const step = nextStep(am5Content, build)!
  expect(step.id).toBe('s.m2Film')
  const { arrows } = stepGuidance(am5Content, build, step)
  const handles = tightened ? ['screwA', 'screwB'] : ['heatsink']
  for (const [w, h] of [[390, 267], [1103, 674]]) {
    const { camera, node, hit } = await workView(step.id, w, h, undefined, undefined, build)
    for (const name of handles) {
      const handle = node('motherboard', 'HANDLE_mb.m2_1.' + name)
      const piece = tightened ? turnPivot(handle).getWorldPosition(new Vector3())
        : handle.localToWorld(gripPoint(handle, undefined, am5Content.parts.find(p => p.id === 'motherboard')?.gripPoints?.[handle.userData.name]))
      const p = piece.clone().project(camera)
      expect((1 - Math.abs(p.x)) * w / 2, name + ' x').toBeGreaterThan(20)
      expect((1 - Math.abs(p.y)) * h / 2, name + ' y').toBeGreaterThan(20)
      expect(hit(piece)?.userData.name).toBe(handle.userData.name)
    }
  }
  expect([...new Set(arrows.map(({ stage }) => stage.handle))].sort()).toEqual(handles.map(h => 'HANDLE_mb.m2_1.' + h))
  if (tightened) expect(arrows.every(({ stage }) => stage.turn === -1)).toBe(true)
})

const boardEarly = ['s.casePanelScrews', 's.casePanelOff', 's.boardIntoCase', 's.boardSeat'].flatMap(actionsOf)
const flipPsu = { type: 'place', part: 'psu', slot: 'bench.psuDesk', rotation: 180 } as const
const reworkViews = [
  ...['s.m2Loosen', 's.m2Heatsink', 's.m2Pad', 's.m2LatchOpen', 's.m2Insert', 's.m2Lock', 's.m2Film',
    's.m2Return', 's.m2Tighten', 's.coolerFilm', 's.coolerTower', 's.coolerSprings'].map(step => ({ step, base: step, actions: boardEarly })),
  { step: 's.casePanelScrews', base: 's.hdmi', actions: [] },
  { step: 's.casePanelOff', base: 's.hdmi', actions: actionsOf('s.casePanelScrews') },
  { step: 's.psuBracketScrews', base: 's.psuBracketScrews', actions: actionsOf('s.psuBracketScrews').slice(0, 2) },
  { step: 's.psuBracketOn', base: 's.psuBracketOn', actions: [flipPsu] },
  { step: 's.psuScrews', base: 's.psuScrews', actions: [flipPsu, actionsOf('s.psuScrews')[0]] },
  ...['s.psuBracketLock', 's.mbScrewsTighten', 's.pciScrews', 's.gpuScrews'].map(step => ({ step, base: step, actions: actionsOf(step).slice(0, 2) })),
  { step: 's.boardIntoCase', base: 's.boardIntoCase', actions: [
    { type: 'place', part: 'motherboard', slot: 'case.tray', rotation: 0 }, { type: 'place', part: 'motherboard', slot: 'desk.board', rotation: 0 },
  ] as const },
  { step: 's.gpuSeat', base: 's.gpuSeat', actions: actionsOf('s.gpuSeat').slice(0, 1) },
  { step: 's.glassOn', base: 's.glassOn', actions: actionsOf('s.glassOn').slice(0, 1) },
]

it.each(reworkViews)('keeps the indicated contact in view during rework of $step', async ({ step, base, actions }) => {
  const build = demoState(am5Content, { base, actions: [...actions] })
  const definition = am5Content.steps.find(row => row.id === step)!
  const guide = stepGuidance(am5Content, build, definition)
  const { modelBounds } = await import('./snap')
  for (const [w, h] of [[390, 267], [1103, 674]]) {
    const { camera, node } = await workView(step, w, h, undefined, undefined, build)
    const points = guide.arrows.map(({ stage, region }) => {
      const handle = node(stage.part, stage.handle)
      const local = am5Content.parts.find(p => p.id === stage.part)?.gripPoints?.[stage.handle]
      return stage.turn ? turnPivot(handle).getWorldPosition(new Vector3()) : handle.localToWorld(gripPoint(handle, region, local))
    })
    for (const { node: cue } of guide.cues) {
      if ('slot' in cue) {
        const slot = am5Content.slots.find(s => s.id === cue.slot)!
        points.push(node(slot.host, 'SLOT_' + slot.id).localToWorld(new Vector3(...slot.marker?.center ?? [0, 0, 0])))
      } else {
        const part = am5Content.parts.find(p => p.id === cue.part)!
        const centre = cue.name === 'PART_ROOT' ? modelBounds((await loadModel(part.model)).scene).center.clone() : new Vector3()
        points.push(node(part.id, cue.name).localToWorld(centre))
      }
    }
    expect(points.length, step).toBeGreaterThan(0)
    for (const world of points) {
      const p = world.project(camera)
      expect(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)), step + ' ' + w).toBeLessThan(1)
    }
  }
})

it.each([[390, 267], [1103, 674]])('exposes the real AC-face screws on a flipped desk PSU at %i × %i', async (w, h) => {
  const step = 's.psuScrews'
  const build = demoState(am5Content, { base: step, actions: [flipPsu, actionsOf(step)[0]] })
  const guide = stepGuidance(am5Content, build, am5Content.steps.find(row => row.id === step))
  const { hit, node } = await workView(step, w, h, undefined, undefined, build)
  expect(guide.arrows).toHaveLength(4)
  for (const { stage } of guide.arrows) {
    const handle = node(stage.part, stage.handle)
    expect(hit(turnPivot(handle).getWorldPosition(new Vector3()))?.userData.name).toBe(stage.handle)
  }
})

it.each(['gpu.hdmi', 'mb.hdmi'])('exposes the connected %s plug throughout removal for the standoff repair', async slot => {
  const rule = am5Content.postRules.find(rule => rule.id === 'post.extraStandoff')!
  const row = rule.rework!.actions.find(row => row.shot?.anchor === slot)!
  const build = stateForStep(am5Content, 's.glassOn')
  const { scene, node } = await loadBuild(build)
  const socket = node(slot === 'gpu.hdmi' ? 'gpu' : 'motherboard', 'SLOT_' + slot)
  const plug = await loadModel('hdmi_plug')
  socket.add(plug.scene)
  scene.updateMatrixWorld(true)
  const grip = plug.node('HANDLE_plug.body')
  const check = new Box3().setFromObject(grip).getCenter(new Vector3())
  const ray = new Raycaster()
  for (const [w, h] of [[1103, 728], [390, 267], [390, 425]]) {
    const shot = resolveShot(row.shot, socket)!
    const f = frameFor('powerRear', w, h, { shot, towerOut: true, boardInCase: true, boardOrigin: [0, 0, 0] })
    const camera = new PerspectiveCamera(f.fov, w / h, .002, 5)
    camera.position.setFromSphericalCoords(f.distance, f.alignment!.polar, f.alignment!.azimuth).add(new Vector3(...f.target))
    camera.lookAt(...f.target)
    camera.zoom = benchZoom(h)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const p = check.clone().project(camera)
    expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(.7)
    ray.setFromCamera(new Vector2(p.x, p.y), camera)
    const hit = ray.intersectObject(scene).find(hit => hit.object instanceof Mesh)?.object
    expect(hit && grip.getObjectById(hit.id), hit?.name).toBeDefined()
  }
})

it.each([[1440, 800], [390, 844], [390, 267]])('顶部开机取景能按圆键并看全 USB-C 外端灯条，%i × %i', async (w, h) => {
  const { camera, node, hit } = await workView('s.pressPower', w, h)
  const button = node('case', 'HANDLE_case.powerButton')
  const center = new Box3().setFromObject(button).getCenter(new Vector3())
  const pixel = (v: Vector3) => {
    const p = v.project(camera)
    return new Vector2((1 + p.x) * w / 2, (1 - p.y) * h / 2)
  }
  const margin = (p: Vector2) => Math.min(p.x, w - p.x, p.y, h - p.y)
  const bounds = modelBounds(button)
  const ring = pixel(button.localToWorld(bounds.center.clone()))
  const radius = Math.max(22, ...bounds.corners.map(corner => ring.distanceTo(pixel(button.localToWorld(corner.clone())))))
  expect(margin(ring) - 1.22 * radius).toBeGreaterThan(8)
  for (const corner of modelBounds(node('case', 'LED_case.power')).corners) {
    expect(margin(pixel(node('case', 'LED_case.power').localToWorld(corner.clone())))).toBeGreaterThan(8)
  }
  for (const [x, y] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
    expect(hit(center, x, y)?.userData.name).toBe('HANDLE_case.powerButton')
  }
  const lamp = node('case', 'LED_case.power')
  for (const z of [-.015, 0, .015]) {
    const point = lamp.localToWorld(new Vector3(0, 0, z))
    expect(hit(point)?.userData.name).toBe('LED_case.power')
    const ndc = point.project(camera)
    expect(Math.max(Math.abs(ndc.x), Math.abs(ndc.y))).toBeLessThan(.98)
  }
})

it.each([[1440, 800], [390, 844]])('两种电源朝向下四个螺丝头都可拾取且转圈区域分开，%i × %i', async (w, h) => {
  const step = 's.psuScrews'
  for (const actions of [[actionsOf(step)[0]], [flipPsu, actionsOf(step)[0]]]) {
    const state = demoState(am5Content, { base: step, actions })
    const { camera, node, hit } = await workView(step, w, h, undefined, undefined, state)
    const centers: Vector2[] = []
    for (let i = 1; i <= 4; i++) {
      const id = 'HANDLE_psuScrew.' + i
      const point = turnPivot(node('psuScrews', id)).getWorldPosition(new Vector3())
      expect(hit(point)?.userData.name).toBe(id)
      const ndc = point.project(camera)
      const pixel = new Vector2(ndc.x * w / 2, ndc.y * h / 2)
      expect(w / 2 - Math.abs(pixel.x)).toBeGreaterThan(TURN_GUIDE_RADIUS_PX)
      expect(h / 2 - Math.abs(pixel.y)).toBeGreaterThan(TURN_GUIDE_RADIUS_PX)
      for (const other of centers) expect(pixel.distanceTo(other)).toBeGreaterThan(2 * TURN_GUIDE_RADIUS_PX)
      centers.push(pixel)
    }
  }
})

it.each([[1103, 674], [390, 267]])('keeps the ends of all eight motherboard screws visible with hanging leads at %i × %i', async (w, h) => {
  const content = buildContent(defaultSelection), step = 's.mbScrewsTighten'
  const state = stateForStep(content, step), holes = [...'FJMCLAGK']
  for (const turn of [0, 1]) {
    for (const hole of holes) {
      state.flags[`mbScrew.${hole}.turn0`] = turn === 0
      state.flags[`mbScrew.${hole}.turn1`] = turn === 1
    }
    const { coverage } = await workView(step, w, h, undefined, undefined, state, content, true)
    for (const hole of holes) {
      const result = coverage('mbScrews', 'HANDLE_mbScrew.' + hole)
      expect(result.visible, `${hole} at ${turn}: ${result.blocked.join(', ')}`).toBeGreaterThanOrEqual(7)
    }
  }
})

const radiatorKits = (['am5', 'z790'] as const).flatMap(platform =>
  (['north', 'northxl'] as const).flatMap(chassis => {
    const coolers = chassis === 'north' ? ['nautilus240'] as const : ['nautilus240', 'nautilus360'] as const
    return coolers.map(cooler => ({ platform, chassis, cooler }))
  }))

const workViewports = [[390, 267], [1103, 674]] as const

it.each(radiatorKits)('$platform/$chassis/$cooler exposes all four corners of every parked radiator fan', async options => {
  const content = buildContent({ ...options, gpu: 'rtx5070fe', psu: 'rm850x' })
  for (const part of content.parts.filter(p => /^aioFan\d+$/.test(p.id))) {
    const index = part.id.slice('aioFan'.length), step = 's.aioFan' + index
    const placed = applyAction(content, stateForStep(content, step), { type: 'place', part: part.id, slot: 'rad.fan' + index, rotation: 0 })
    if (!placed.ok) throw Error(placed.reason)
    for (const [w, h] of workViewports) {
      const { coverage, camera, node } = await workView(step, w, h, undefined, undefined, placed.state, content, true)
      for (let corner = 1; corner <= 4; corner++) {
        const name = 'HANDLE_fan.long' + corner, face = coverage(part.id, name)
        expect(face.visible, `${step}/${corner}: ${face.blocked.join(', ')}`).toBe(9)
        const centre = turnPivot(node(part.id, name)).getWorldPosition(new Vector3()).project(camera)
        const edgeDistance = Math.min((1 - Math.abs(centre.x)) * w / 2, (1 - Math.abs(centre.y)) * h / 2)
        expect(edgeDistance).toBeGreaterThan(28)
      }
    }
  }
})

it.each(radiatorKits)('$platform/$chassis/$cooler exposes the pump nuts during both tightening passes', async options => {
  const content = buildContent({ ...options, gpu: 'rtx5070fe', psu: 'rm850x' })
  const step = content.steps.find(s => s.id === 's.aioNuts')!
  let state = stateForStep(content, step.id)
  for (const pass of [0, 1]) {
    for (const [w, h] of workViewports) {
      const { coverage } = await workView(step.id, w, h, undefined, undefined, state, content, true)
      for (let nut = 1; nut <= 4; nut++) {
        const face = coverage('cooler', 'HANDLE_pump.nut' + nut)
        expect(face.visible, `nut ${nut}, pass ${pass + 1}: ${face.blocked.join(', ')}`).toBe(9)
      }
    }
    if (pass === 0) for (const action of step.solution.slice(0, 4)) {
      const turned = applyAction(content, state, action)
      if (!turned.ok) throw Error(turned.reason)
      state = turned.state
    }
  }
})

it.each([[390, 267], [1103, 674]])('exposes the 24-pin grip beside both installed 240 mm hoses at %i × %i', async (width, height) => {
  const content = buildContent({ platform: 'am5', chassis: 'north', cooler: 'nautilus240', gpu: 'pulse9070xt', psu: 'rm850x' })
  const state = stateForStep(content, 's.atx24Mb')
  const { node, hit } = await workView('s.atx24Mb', width, height, undefined, undefined, state, content, true)
  const handle = node('atx24Psu', 'CABLE_atx24Psu.out').getObjectByName('HANDLE_atx24Mbbody')!
  const grip = new Box3().setFromObject(handle, true).getCenter(new Vector3())
  expect(hit(grip)?.userData.name).toBe('HANDLE_atx24Mb.body')
})

it.each([[390, 316], [1103, 729]])('shows the loose Radeon 8-pin at each shroud opening, including after swapping the leads, at %i × %i', async (w, h) => {
  const content = buildContent({ platform: 'am5', chassis: 'north', cooler: 'nautilus240',
    gpu: 'pulse9070xt', psu: 'rm850x', storage: 'nm790-dm008' })
  const setups = [['s.pcieGpu', 'pciePsu'], ['s.pcieGpu2', 'pciePsu2'], ['s.pcieGpu2', 'pciePsu']]
  for (const [step, source] of setups) {
    const state = stateForStep(content, step)
    if (step === 's.pcieGpu2' && source === 'pciePsu') {
      state.placements.pcieGpu2 = state.placements.pcieGpu
      delete state.placements.pcieGpu
    }
    const { node, hit, camera } = await workView(step, w, h, undefined, undefined, state, content, true)
    const handle = node(source, 'CABLE_pciePsu.out').getObjectByName('HANDLE_pcieGpubody')!
    const grip = new Box3().setFromObject(handle, true).getCenter(new Vector3())
    const front = hit(grip)
    expect(front && handle.getObjectById(front.id), step + ' ' + source + ' behind ' + front?.name).toBeDefined()
    const socket = node('gpu', step === 's.pcieGpu' ? 'SLOT_gpu.pcie8' : 'SLOT_gpu.pcie8b')
    const points = [grip, socket.getWorldPosition(new Vector3())]
    for (const point of points) {
      const ndc = point.project(camera)
      expect((1 - Math.abs(ndc.x)) * w / 2).toBeGreaterThan(25)
      expect((1 - Math.abs(ndc.y)) * h / 2).toBeGreaterThan(25)
    }
  }
})
