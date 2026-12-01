// @vitest-environment jsdom
import { inCasePolar } from '../content/am5/shots'
import { createRef } from 'react'
import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { Box3, BoxGeometry, Group, Mesh, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { stateForStep } from '../engine/presets'
import type { BuildState } from '../engine/types'
import { hangCableEnd, loadBuild } from '../models/build-fixture'
import { benchZoom, chooseFraming, frameFor } from './bench-camera'
import { projectScreen } from './snap'
import { CueLayer, StepCues } from './StepCues'
import type { StepCue } from './step-guidance'

const invalidate = vi.fn()
let paint: (view: { camera: PerspectiveCamera; gl: { domElement: { getBoundingClientRect(): DOMRect } } }) => void
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: { invalidate: typeof invalidate }) => unknown) => select({ invalidate }),
  useFrame: (callback: typeof paint) => { paint = callback },
}))

it.each([45, 46, 51, 52, 53, 54, 55, 56, 57, 58, 61])('fits both actual GLB endpoints in the step %i detail shot', async n => {
  const step = content.steps[n - 1], build = stateForStep(content, step.id)
  const place = step.solution.find(a => a.type === 'place')!
  const part = content.parts.find(p => p.id === place.part)!
  expect(chooseFraming({ content, build, step })).toBe('detail')
  expect(chooseFraming({ content, build, step, draggedPart: part })).toBe([52, 53].includes(n) ? 'panel' : 'detail')
  const { scene, node } = await loadBuild(build)
  const head = await hangCableEnd(part.id, build, node)
  const grip = head.node(part.grips![0])
  const start = grip.getWorldPosition(new Vector3())
  const slot = content.slots.find(s => s.id === place.slot)!
  const end = node(slot.host, 'SLOT_' + slot.id).getWorldPosition(new Vector3())
  for (const [width, height] of [[1103, 642], [390, 844]]) {
    const frame = frameFor('detail', width, height, { boardInCase: true, towerOut: true, boardOrigin: [0, 0, 0], detail: [start, end], detailPart: part.id })
    expect(frame.target).toEqual(start.clone().lerp(end, .5).toArray())
    expect(frame.alignment).toEqual({ polar: [52, 53].includes(n) ? .0001 : inCasePolar, azimuth: Math.PI })
    expect(frame.fov).toBeLessThanOrEqual(part.id === 'epsCpu' ? 85 : 75)
    const camera = new PerspectiveCamera(frame.fov, width / height, .002, 5)
    camera.zoom = benchZoom(height)
    const span = 2 * frame.distance * Math.tan(frame.fov * Math.PI / 360) / camera.zoom * Math.min(1, width / height)
    expect(span).toBeCloseTo(Math.max(start.distanceTo(end) * 1.6, .16))
    camera.position.setFromSphericalCoords(frame.distance, frame.alignment!.polar, frame.alignment!.azimuth).add(new Vector3(...frame.target))
    camera.lookAt(...frame.target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const meshes: Mesh[] = []
    scene.traverseVisible(obj => { if (obj instanceof Mesh) meshes.push(obj) })
    const center = new Box3().setFromObject(grip).getCenter(new Vector3()).project(camera)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(center.x, center.y), camera)
    const hit = ray.intersectObjects(meshes, false)[0]?.object
    expect(hit && grip.getObjectById(hit.id), part.name + ' occluded by ' + hit?.name).toBeDefined()
    for (const point of [start, end]) {
      const screen = projectScreen(point, camera, new DOMRect(0, 0, width, height))
      expect(screen).not.toBeNull()
      expect(screen![0]).toBeGreaterThan(0)
      expect(screen![0]).toBeLessThan(width)
      expect(screen![1]).toBeGreaterThan(0)
      expect(screen![1]).toBeLessThan(height)
    }
  }
})

it.each([[900, 700], [1136, 760], [1500, 900], [390, 844], [375, 667], [320, 300]])(
  'renders decorative, text-free cues and separates coincident edge rings at %i × %i', (width, height) => {
    const rect = new DOMRect(0, 0, width, height), camera = new PerspectiveCamera(40, width / height, .01, 10)
    const node = new Group()
    node.position.set(10, 10, -1)
    const sockets = new Map([['lead:PART_ROOT', node], ['port', node]])
    const cues: StepCue[] = [
      { role: 'source', node: { part: 'lead', name: 'PART_ROOT' } },
      { role: 'target', node: { slot: 'port' }, kind: 'plug' },
    ]
    const layer = createRef<HTMLDivElement>()
    const mounted = render(<><CueLayer cues={cues} layer={layer} /><StepCues cues={cues} layer={layer} sockets={sockets} /></>)
    try {
      paint({ camera, gl: { domElement: { getBoundingClientRect: () => rect } } })
      expect(layer.current!.querySelector('.cue-label')).toBeNull()
      expect(layer.current!.textContent).toBe('')
      expect(layer.current!.getAttribute('aria-hidden')).toBe('true')
      expect(layer.current!.querySelector('[data-role="source"][data-part="lead"]')).toBeTruthy()
      expect(layer.current!.querySelector('[data-kind="plug"] .cue-leader:not([hidden])')).toBeTruthy()
      const markers = layer.current!.querySelectorAll<HTMLElement>('.cue-marker.edge')
      expect(markers).toHaveLength(2)
      const [a, b] = Array.from(markers, el => [parseFloat(el.style.left), parseFloat(el.style.top)])
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(44)
    } finally { mounted.unmount() }
  })

it('draws rings and edge arrows on demand without requesting another frame', () => {
  const rect = new DOMRect(30, 50, 400, 200), camera = new PerspectiveCamera(40, 2, .01, 10)
  const socket = new Group()
  socket.position.z = -1
  const sockets = new Map([['mb.panel.pwr', socket]])
  const cues: StepCue[] = [{ role: 'target', node: { slot: 'mb.panel.pwr' }, kind: 'plug' }]
  const layer = createRef<HTMLDivElement>()
  const mounted = render(<><CueLayer cues={cues} layer={layer} /><StepCues cues={cues} layer={layer} sockets={sockets} /></>)
  try {
    expect(invalidate).toHaveBeenCalled()
    invalidate.mockClear()
    const draw = () => paint({ camera, gl: { domElement: { getBoundingClientRect: () => rect } } })
    draw()
    const marker = layer.current!.querySelector<HTMLElement>('.cue-marker')!
    expect(marker.style.width).toBe('44px')
    expect(marker.classList.contains('edge')).toBe(false)
    socket.position.x = 3
    for (const z of [-1, 1]) {
      socket.position.z = z
      draw()
      expect(marker.classList.contains('edge')).toBe(true)
      expect(marker.style.left).toBe('378px')
      expect(marker.style.top).toBe('100px')
      expect(parseFloat(marker.style.getPropertyValue('--bearing'))).toBeCloseTo(0)
    }
    expect(invalidate).not.toHaveBeenCalled()
  } finally { mounted.unmount() }
})


it('disables the real cue pulse when reduced motion is requested', () => {
  const style = document.createElement('style')
  style.textContent = readFileSync('src/index.css', 'utf8')
  document.head.append(style)
  try {
    const rules = Array.from(style.sheet!.cssRules)
    const reduced = rules.find(rule => rule instanceof CSSMediaRule && rule.conditionText === '(prefers-reduced-motion: reduce)') as CSSMediaRule
    expect(reduced, 'missing reduced-motion media query').toBeDefined()
    const marker = Array.from(reduced.cssRules).find(rule => rule instanceof CSSStyleRule && rule.selectorText === '.cue-marker::after') as CSSStyleRule
    expect(marker, 'missing reduced-motion cue rule').toBeDefined()
    expect(marker.style.getPropertyValue('animation')).toBe('none')
  } finally { style.remove() }
})

it('marks the visible PSU body centre independently of its corner grip in step 39', async () => {
  const { stepGuidance } = await import('./step-guidance')
  const step = content.steps[38], build = stateForStep(content, step.id)
  const guide = stepGuidance(content, build, step)
  expect(guide.cues.find(c => c.role === 'source')?.node).toEqual({ part: 'psu', name: 'PART_ROOT' })
})

it('separates nearby phone cue rings and points back to the physical target', () => {
  const camera = new PerspectiveCamera(45, 390 / 267, .01, 10), source = new Group(), target = new Group()
  source.position.set(0, 0, -1)
  target.position.set(.06, 0, -1)
  const sockets = new Map([['lead:PART_ROOT', source], ['port', target]])
  const cues: StepCue[] = [{ role: 'source', node: { part: 'lead', name: 'PART_ROOT' } },
    { role: 'target', node: { slot: 'port' }, kind: 'plug' }]
  const layer = createRef<HTMLDivElement>()
  const mounted = render(<><CueLayer layer={layer} cues={cues} /><StepCues layer={layer} cues={cues} sockets={sockets} /></>)
  try {
    paint({ camera, gl: { domElement: { getBoundingClientRect: () => new DOMRect(0, 0, 390, 267) } } })
    const [a, b] = [...mounted.container.querySelectorAll<HTMLElement>('.cue-marker')]
    expect(Math.hypot(parseFloat(a.style.left) - parseFloat(b.style.left), parseFloat(a.style.top) - parseFloat(b.style.top))).toBeGreaterThan(48)
    expect(mounted.container.querySelector('[data-role="target"] .cue-leader:not([hidden])')).toBeTruthy()
  } finally { mounted.unmount() }
})

it('projects a body cue from the mounted model bounds when the root datum is at an edge', () => {
  const camera = new PerspectiveCamera(45, 390 / 267, .01, 10)
  const source = new Group(), root = new Group()
  const shape = new Mesh(new BoxGeometry(.12, .06, .05))
  shape.position.x = .09
  source.add(shape)
  root.position.z = -1
  const model = { source, root, objects: new Set([root]) }
  const rect = new DOMRect(12, 22, 390, 267)
  const sockets = new Map([['psu:PART_ROOT', root]])
  const cues: StepCue[] = [{ role: 'source', node: { part: 'psu', name: 'PART_ROOT' } }]
  const layer = createRef<HTMLDivElement>()
  const mounted = render(<><CueLayer layer={layer} cues={cues} />
    <StepCues layer={layer} cues={cues} sockets={sockets} models={new Map([['psu', model]])} /></>)
  try {
    paint({ camera, gl: { domElement: { getBoundingClientRect: () => rect } } })
    const marker = layer.current!.querySelector<HTMLElement>('.cue-marker')!
    const xy = projectScreen(new Vector3(.09, 0, -1), camera, rect)!
    expect(parseFloat(marker.style.left)).toBeCloseTo(xy[0] - rect.left)
    expect(parseFloat(marker.style.top)).toBeCloseTo(xy[1] - rect.top)
  } finally { mounted.unmount() }
})

it('puts the body cue on visible metal near the centre of an open mounting frame', () => {
  const camera = new PerspectiveCamera(45, 390 / 267, .01, 10), root = new Group(), scene = new Group()
  const pieces = [-.08, .08].map(x => {
    const side = new Mesh(new BoxGeometry(.012, .13, .01))
    side.position.x = x
    return side
  })
  for (const y of [-.06, .06]) {
    const bar = new Mesh(new BoxGeometry(.16, .012, .01))
    bar.position.y = y
    pieces.push(bar)
  }
  root.add(...pieces)
  root.position.z = -1
  scene.add(root)
  scene.updateMatrixWorld(true)
  const model = { source: root, root, objects: new Set(pieces) }
  const rect = new DOMRect(0, 0, 390, 267), layer = createRef<HTMLDivElement>()
  const cues: StepCue[] = [{ role: 'source', node: { part: 'frame', name: 'PART_ROOT' } }]
  const models = new Map([['frame', model]]), sockets = new Map([['frame:PART_ROOT', root]])
  const view = (placements: BuildState['placements']) => <><CueLayer layer={layer} cues={cues} />
    <StepCues layer={layer} cues={cues} models={models} sockets={sockets} placements={placements} /></>
  const mounted = render(view({}))
  try {
    const state = { camera, scene, gl: { domElement: { getBoundingClientRect: () => rect } } }
    const raycasts = vi.spyOn(Raycaster.prototype, 'setFromCamera')
    try {
      paint(state)
      paint(state)
      const settled = raycasts.mock.calls.length
      expect(settled).toBeGreaterThan(0)
      for (let i = 0; i < 64; i++) {
        camera.position.x += .0001
        camera.updateMatrixWorld()
        paint(state)
      }
      expect(raycasts).toHaveBeenCalledTimes(settled)
      paint(state)
      const afterOrbit = raycasts.mock.calls.length
      expect(afterOrbit).toBeGreaterThan(settled)
      for (let i = 0; i < 6; i++) paint(state)
      expect(raycasts).toHaveBeenCalledTimes(afterOrbit)
    } finally { raycasts.mockRestore() }
    const marker = layer.current!.querySelector<HTMLElement>('.cue-marker')!
    const x = parseFloat(marker.style.left), y = parseFloat(marker.style.top)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(x / 195 - 1, 1 - y / 133.5), camera)
    expect(ray.intersectObjects(pieces).length).toBeGreaterThan(0)
    expect(Math.hypot(x - 195, y - 133.5)).toBeLessThan(23)
    const cover = new Mesh(new BoxGeometry(.04, .04, .01))
    cover.position.copy(ray.ray.at(.9, new Vector3()))
    scene.add(cover)
    scene.updateMatrixWorld(true)
    expect(ray.intersectObjects(scene.children, true)[0].object).toBe(cover)
    mounted.rerender(view({ cover: { slot: 'mount', rotation: 0 } }))
    paint(state)
    paint(state)
    ray.setFromCamera(new Vector2(parseFloat(marker.style.left) / 195 - 1, 1 - parseFloat(marker.style.top) / 133.5), camera)
    expect(pieces).toContain(ray.intersectObjects(scene.children, true)[0].object)
  } finally { mounted.unmount() }
})
