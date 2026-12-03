// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { Children, isValidElement, useContext, useImperativeHandle, type ReactNode, type Ref } from 'react'
import { Canvas } from '@react-three/fiber'
import { Group, PerspectiveCamera, Scene, Spherical, Vector3 } from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { am5Content as content } from '../content/am5'
import { createInitialState } from '../engine/apply'
import { completeState, demoState, stateForStep } from '../engine/presets'
import type { FramingKind } from '../engine/types'
import { benchCamera, frameFor, MAX_POLAR } from './bench-camera'
import { GestureContext } from './gesture-context'
import { DragController } from './DragController'
import { GestureController } from './GestureController'
import { createAppStore, currentGuideStep } from '../app/store'
import { createDragStore } from './drag'
import { PostTimelineContext, PostTimelineProvider } from './post-timeline'
import { BenchOrbit, Workbench, type InteractiveSceneProps } from './Workbench'

const view = { size: { width: 900, height: 700 }, invalidate: vi.fn() }
const camera = new PerspectiveCamera(benchCamera.fov)
const controls = {
  object: camera, target: new Vector3(), maxPolarAngle: Math.PI,
  getPolarAngle() { return new Spherical().setFromVector3(camera.position.clone().sub(this.target)).phi },
  update() { camera.lookAt(this.target) },
}
let frame: () => void
vi.mock('@react-three/fiber', () => ({
  Canvas: vi.fn(() => null),
  useThree: (select: (state: typeof view) => unknown) => select(view),
  useFrame: (callback: () => void) => { frame = callback },
}))
vi.mock('./model-cache', () => ({ preloadModels() {}, useModelsReady: () => true, useModelCounts: () => ({ ready: 0, failed: 0 }), useModel: () => ({}) }))
vi.mock('@react-three/drei', () => ({
  OrbitControls({ ref }: { ref: Ref<typeof controls> }) {
    useImperativeHandle(ref, () => controls, [])
    return null
  },
}))
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('keeps a keyboard selection until a guide step begins', async () => {
  const user = userEvent.setup()
  const props = { content, build: createInitialState(content), onAction: vi.fn() }
  const { rerender } = render(<Workbench {...props} />)
  const board = screen.getByRole('button', { name: '主板', pressed: true })
  const chassis = screen.getByRole('button', { name: '机箱', pressed: false })
  const rear = screen.getByRole('button', { name: '机尾', pressed: false })
  await user.click(rear)
  expect(rear.getAttribute('aria-pressed')).toBe('true')
  chassis.focus()
  await user.keyboard('{Enter}')
  expect(chassis.getAttribute('aria-pressed')).toBe('true')
  rerender(<Workbench {...props} step={content.steps[0]} />)
  expect(board.getAttribute('aria-pressed')).toBe('true')
  rerender(<Workbench {...props} step={{ ...content.steps[0], framing: 'case' }} />)
  rerender(<Workbench {...props} />)
  expect(board.getAttribute('aria-pressed')).toBe('true')
  expect(chassis.getAttribute('aria-pressed')).toBe('false')
})

it('keeps assembly framing and port clicks in the assembly context after a failed press, until AC is connected', () => {
  const store = createAppStore(content, { state: createInitialState(content) }, true)
  const { dispatch, drag } = store.getState()
  render(<App store={store} />)
  expect(interactiveScene()).toMatchObject({ framing: 'board', powerContext: false })
  act(() => { dispatch({ type: 'do', action: 'power.button' }) })
  expect(store.getState().build.flags['power.attempt']).toBe(true)
  expect(interactiveScene()).toMatchObject({ framing: 'board', powerContext: false })
  const cpu = content.parts.find(part => part.id === 'cpu')!
  act(() => { expect(drag.getState().begin(cpu, new PointerEvent('pointerdown', { isPrimary: true }))).toBe(true) })
  expect(interactiveScene()).toMatchObject({ framing: 'board', powerContext: false })
  act(() => drag.getState().end())
  expect(interactiveScene()).toMatchObject({ framing: 'board', powerContext: false })
  act(() => { dispatch({ type: 'do', action: 'power.acIn' }) })
  expect(interactiveScene()).toMatchObject({ framing: 'power', powerContext: true })
})

it.each([true, false])('keeps the manual view on shutdown and returns to overview on startup (guide %s)', async guideOn => {
  const store = createAppStore(content, { state: stateForStep(content, 's.pressPower') }, guideOn)
  const user = userEvent.setup()
  render(<App store={store} />)
  const press = () => act(() => { store.getState().dispatch({ type: 'do', action: 'power.button' }) })
  press()
  expect(interactiveScene().framing).toBe('power')
  await user.click(screen.getByRole('button', { name: '机箱' }))
  act(() => { store.getState().dispatch({ type: 'do', action: 'power.switchOff' }) })
  expect(store.getState().build.flags['power.on']).toBe(false)
  expect(interactiveScene().framing).toBe('case')
  act(() => { store.getState().dispatch({ type: 'do', action: 'power.switchOn' }) })
  press()
  expect(interactiveScene().framing).toBe('power')
})

it('keeps a manual case view through GPU pickup and cancellation on a complete unplugged build', async () => {
  const user = userEvent.setup()
  const drag = createDragStore()
  const build = completeState(content)
  render(<Workbench content={content} build={build} onAction={vi.fn()} drag={drag} />)
  expect(screen.getByRole('option', { name: '开机总览', selected: true })).toBeDefined()
  const chassis = screen.getByRole('button', { name: '机箱', pressed: false })
  await user.click(chassis)
  expect(chassis.getAttribute('aria-pressed')).toBe('true')
  const gpu = content.parts.find(part => part.id === 'gpu')!
  act(() => { expect(drag.getState().begin(gpu, new PointerEvent('pointerdown', { isPrimary: true }), build.placements.gpu)).toBe(true) })
  expect(chassis.getAttribute('aria-pressed')).toBe('true')
  act(() => drag.getState().end())
  expect(chassis.getAttribute('aria-pressed')).toBe('true')
})

it('leaves the interior rear fan view when the user selects the case overview', async () => {
  const mountView = vi.spyOn(await import('./bench-camera'), 'viewingRearFanMount')
  const user = userEvent.setup()
  const step = content.steps.find(s => s.id === 's.rearFan')!
  render(<Workbench content={content} build={stateForStep(content, step.id)} onAction={vi.fn()} step={step} />)
  const chassis = screen.getByRole('button', { name: '机箱', pressed: true })
  expect(mountView).toHaveLastReturnedWith(true)
  await user.click(chassis)
  expect(mountView).toHaveLastReturnedWith(false)
  expect(chassis.getAttribute('aria-pressed')).toBe('true')
})

it('freezes an in-flight dolly during a grip and resumes toward the current board socket on release', () => {
  let held = false, now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const tick = (ms: number) => { now = ms; frame() }
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => held }
  const sockets = new Map<string, Group>()
  const orbit = (kind: FramingKind, boardSlot = 'desk.board') => <GestureContext.Provider value={gestures}>
    <BenchOrbit enabled toolHeld={false} kind={kind} towerOut={false} boardSlot={boardSlot} sockets={sockets} />
  </GestureContext.Provider>
  camera.position.set(...benchCamera.position)
  const { rerender } = render(orbit('case'))
  tick(0)
  tick(125)
  const paused = camera.position.clone(), pausedFov = camera.fov
  held = true
  rerender(orbit('board', 'case.tray'))
  tick(250)
  const tray = new Group()
  tray.position.set(-.48, .032, -.27)
  sockets.set('case.tray', tray)
  tick(750)
  expect(camera.position).toEqual(paused)
  expect(camera.fov).toBe(pausedFov)
  held = false
  tick(1000)
  expect(camera.position).toEqual(paused)
  tick(2000)
  const goal = frameFor('board', 900, 700, { boardInCase: true, boardOrigin: tray.position.toArray(), towerOut: false })
  expect(controls.target.distanceTo(new Vector3(...goal.target))).toBeLessThan(1e-9)
  expect(camera.position.distanceTo(controls.target)).toBeCloseTo(goal.distance, 10)
  expect(camera.fov).toBe(goal.fov)
})

it('centres the PANEL close-up on the installed board and returns to the tray view on release', () => {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  const tray = new Group()
  tray.position.set(-.48, .032, -.27)
  const sockets = new Map([['case.tray', tray]])
  const orbit = (kind: FramingKind) => <GestureContext.Provider value={gestures}>
    <BenchOrbit enabled={kind === 'board'} toolHeld={false} kind={kind} towerOut boardSlot="case.tray" sockets={sockets} />
  </GestureContext.Provider>
  camera.position.set(...benchCamera.position)
  const { rerender } = render(orbit('board'))
  const pan = new Vector3(.042, 0, -.020)
  let userMoved = false
  for (const kind of ['board', 'panel', 'board'] as const) {
    rerender(orbit(kind))
    frame()
    now += 1000
    frame()
    const goal = frameFor(kind, 900, 700, { boardInCase: true, boardOrigin: tray.position.toArray(), towerOut: true })
    const target = new Vector3(...goal.target)
    if (userMoved && kind === 'board') target.add(pan)
    expect(controls.target.distanceTo(target)).toBeLessThan(1e-8)
    if (!userMoved) {
      controls.target.add(pan)
      camera.position.setFromSphericalCoords(.48, .68, -1.2).add(controls.target)
      userMoved = true
    }
    if (kind === 'panel') {
      const direction = camera.position.clone().sub(controls.target).normalize()
      expect(direction.y).toBeGreaterThan(.9999)
      expect(controls.target.distanceTo(tray.position.clone().add(new Vector3(.109, .004, .1475)))).toBeLessThan(.006)
    }
  }
})

it('offers the power overview, individual rear targets, button and screen in the framing control', async () => {
  const user = userEvent.setup()
  render(<Workbench content={content} build={createInitialState(content)} onAction={vi.fn()} />)
  const select = screen.getByRole('combobox', { name: '开机取景' })
  for (const name of ['开机总览', '机尾电源', '机尾视频接口', '显卡 HDMI', '主板 HDMI', '交流线头', 'HDMI 线头', '机顶按钮', '读屏']) {
    await user.selectOptions(select, screen.getByRole('option', { name }))
    expect(screen.getByRole('option', { name, selected: true })).toBeDefined()
  }
})

it('keeps the HDMI destination while picking up the loose head and retargets the live orbit', async () => {
  const user = userEvent.setup()
  let scene!: InteractiveSceneProps
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  // Render Workbench's actual orbit and expose the frame input used by PartModel and DragController.
  vi.mocked(Canvas).mockImplementation(({ children }) => {
    const items = Children.toArray(children)
    const controller = items.find(child => isValidElement(child) && child.type === DragController)
    const host = items.find(child => isValidElement(child) && child.type === GestureController)
    if (!isValidElement<InteractiveSceneProps>(controller) || !isValidElement<{ children: ReactNode }>(host)) throw Error('missing interactive scene')
    scene = controller.props
    const orbit = Children.toArray(host.props.children).find(child => isValidElement(child) && child.type === BenchOrbit)
    return <GestureContext.Provider value={gestures}>{orbit}</GestureContext.Provider>
  })
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  camera.position.set(...benchCamera.position)
  const props = { content, build: createInitialState(content), onAction: vi.fn() }
  try {
    const { rerender } = render(<Workbench {...props} />)
    const select = screen.getByRole('combobox', { name: '开机取景' })
    const onFrame = scene.onFrame!
    const board = new Group(), gpu = new Group()
    board.position.set(-.61, .14, -.17)
    gpu.position.set(-.62, .10, -.26)
    scene.sockets.set('mb.hdmi', board)
    scene.sockets.set('gpu.hdmi', gpu)
    await user.selectOptions(select, screen.getByRole('option', { name: '主板 HDMI' }))
    await user.selectOptions(select, screen.getByRole('option', { name: 'HDMI 线头' }))
    rerender(<Workbench {...props} build={{ ...props.build }} />)
    expect(scene.onFrame).toBe(onFrame)
    expect(scene.hdmiTarget).toBe('mb.hdmi')
    expect(scene.powerContext).toBe(false)
    act(() => onFrame('powerRear', scene.hdmiTarget))
    frame()
    now += 2000
    frame()
    expect(controls.target.distanceTo(board.position)).toBeLessThan(1e-8)
    act(() => onFrame('powerRear', 'outputs'))
    frame()
    now += 2000
    frame()
    view.invalidate.mockClear()
    act(() => onFrame('powerRear', 'gpu.hdmi'))
    expect(view.invalidate).toHaveBeenCalled()
    frame()
    now += 2000
    frame()
    expect(controls.target.distanceTo(gpu.position)).toBeLessThan(1e-8)
    const goal = frameFor('powerRear', 900, 700, { focus: 'gpu.hdmi', subject: gpu.position.toArray(),
      boardInCase: true, boardOrigin: [0, 0, 0], towerOut: false })
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(goal.distance, 8)
  } finally { vi.mocked(Canvas).mockReset() }
})

it.each([['post.noAc', '机尾电源'], ['post.displayOnBoard', '机尾视频接口']])(
  'frames the physical ports on entering repair for %s, including after a manual camera selection', async (id, shot) => {
    const user = userEvent.setup()
    const rule = content.postRules.find(r => r.id === id)!
    const store = createAppStore(content, { state: demoState(content, rule.demo) }, false)
    render(<App store={store} />)
    const select = screen.getByRole('combobox', { name: '开机取景' })
    await user.selectOptions(select, screen.getByRole('option', { name: '主板 HDMI' }))
    await user.click(screen.getByRole('button', { name: '排错' }))
    expect(screen.getByRole('option', { name: shot, selected: true })).toBeTruthy()
    if (id === 'post.noAc') {
      await user.selectOptions(select, screen.getByRole('option', { name: '机顶按钮' }))
      act(() => { store.getState().dispatch({ type: 'do', action: 'power.button' }) })
      await user.click(screen.getByRole('button', { name: '排错' }))
      expect(screen.getByRole('option', { name: shot, selected: true })).toBeTruthy()
    }
  })

it('advances the shared POST phase without rendering the whole Workbench again', () => {
  vi.useFakeTimers()
  try {
    const build = completeState(content)
    const store = createAppStore(content, { state: build }, false)
    function Phase() { return <output data-testid="phase">{useContext(PostTimelineContext)?.lit}</output> }
    render(<PostTimelineProvider store={store}>
      <Workbench content={content} build={build} onAction={store.getState().dispatch} />
      <Phase />
    </PostTimelineProvider>)
    act(() => {
      for (const action of ['power.acIn', 'power.switchOn', 'power.button']) store.getState().dispatch({ type: 'do', action })
    })
    expect(screen.getByTestId('phase').textContent).toBe('CPU')
    vi.mocked(Canvas).mockClear()
    for (const [ms, led] of [[300, 'DRAM'], [1400, 'VGA'], [300, 'BOOT'], [300, '']] as const) {
      act(() => vi.advanceTimersByTime(ms))
      expect(screen.getByTestId('phase').textContent).toBe(led)
    }
    expect(Canvas).not.toHaveBeenCalled()
  } finally { vi.useRealTimers() }
})

it('keeps a manual shot for the current cable step, then restores automatic detail on the next cable', async () => {
  const drag = createDragStore()
  const props = { content, drag, onAction: vi.fn() }
  const shot = (n: number) => <Workbench {...props} step={content.steps[n - 1]} build={stateForStep(content, content.steps[n - 1].id)} />
  const { rerender } = render(shot(52))
  expect(interactiveScene().framing).toBe('detail')
  const chassis = screen.getByRole('button', { name: '机箱' })
  await userEvent.setup().click(chassis)
  const part = content.parts.find(p => p.id === 'fpPwr')!
  const outlet = new Group()
  new Group().add(outlet)
  const cable = { outlet, via: [], anchor: outlet, pickup: new Group(), freeLengthM: 1, endOffset: new Vector3() }
  act(() => { expect(drag.getState().begin(part, new PointerEvent('pointerdown', { isPrimary: true }), undefined, cable)).toBe(true) })
  expect(interactiveScene().framing).toBe('panel')
  act(() => drag.getState().end())
  expect(interactiveScene().framing).toBe('case')
  rerender(shot(53))
  expect(interactiveScene().framing).toBe('detail')
})

function interactiveScene() {
  const children = Children.toArray(vi.mocked(Canvas).mock.lastCall![0].children)
  const controller = children.find(child => isValidElement(child) && child.type === DragController)
  if (!isValidElement<InteractiveSceneProps>(controller)) throw Error('missing interactive scene')
  return controller.props
}

it.each(['assembly', 'post.noAc', 'post.displayOnBoard'])('selects the next boot step or retains port inspection after a %s drop', flow => {
  const rule = content.postRules.find(r => r.id === flow)
  const build = rule ? demoState(content, rule.demo) : createInitialState(content)
  const store = createAppStore(content, { state: build, repair: rule?.id }, true)
  if (flow === 'post.noAc') store.getState().dispatch({ type: 'do', action: 'power.switchOn' })
  render(<App store={store} />)
  const hdmi = flow === 'post.displayOnBoard'
  const port = hdmi ? 'gpu.hdmi' : 'psu.ac'
  expect(currentGuideStep(store.getState())).toBeTruthy()
  act(() => {
    const scene = interactiveScene()
    expect(scene.onAction({ type: 'do', action: hdmi ? 'display.toGpu' : 'power.acIn' }).ok).toBe(true)
    scene.onFrame!('powerRear', port)
  })
  if (flow === 'post.noAc') {
    expect(currentGuideStep(store.getState())?.id).toBe('s.pressPower')
    expect(interactiveScene().framing).toBe('powerTop')
  } else {
    expect(currentGuideStep(store.getState())).toBeNull()
    expect(interactiveScene()).toMatchObject({ framing: 'powerRear', rearFocus: port })
  }
})

it('treats scene inspection as another manual view while pinned and restores it after a power lead drag', async () => {
  const step = { ...content.steps[0], framing: 'powerRear' as const }
  const drag = createDragStore()
  render(<Workbench content={content} build={completeState(content)} onAction={vi.fn()} step={step} drag={drag} />)
  await userEvent.setup().click(screen.getByRole('button', { name: '机箱' }))
  for (const port of ['psu.ac', 'gpu.hdmi', 'mb.hdmi'] as const) {
    act(() => interactiveScene().onSelectFrame!('powerRear', port))
    expect(interactiveScene()).toMatchObject({ framing: 'powerRear', rearFocus: port })
  }
  act(() => interactiveScene().onSelectFrame!('powerScreen'))
  const outlet = new Group()
  new Group().add(outlet)
  const cable = { outlet, via: [], anchor: outlet, pickup: new Group(), freeLengthM: 1, endOffset: new Vector3() }
  const part = content.parts.find(p => p.id === 'hdmiPlug')!
  act(() => {
    expect(drag.getState().begin(part, new PointerEvent('pointerdown', { isPrimary: true }), undefined, cable)).toBe(true)
    interactiveScene().onFrame!('powerRear', interactiveScene().hdmiTarget)
  })
  expect(interactiveScene()).toMatchObject({ framing: 'powerRear', rearFocus: 'mb.hdmi' })
  act(() => drag.getState().end())
  expect(interactiveScene().framing).toBe('powerScreen')
})

it('uses the resting detail endpoints across a drag and canvas resize, then resolves the next cable', () => {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const settle = () => { frame(); now += 2000; frame() }
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  const head = new Group(), socket = new Group(), other = new Group()
  socket.position.x = .12
  other.position.z = -.18
  const sockets = new Map([['lead:grip', head], ['port', socket], ['other:grip', other]])
  const headRead = vi.spyOn(head, 'getWorldPosition'), socketRead = vi.spyOn(socket, 'getWorldPosition')
  const orbit = (part: string, enabled: boolean) => <GestureContext.Provider value={gestures}>
    <BenchOrbit enabled={enabled} toolHeld={false} kind="detail" towerOut sockets={sockets}
      detail={{ part, source: part + ':grip', target: 'port' }} />
  </GestureContext.Provider>
  camera.position.set(...benchCamera.position)
  const size = view.size
  try {
    const { rerender } = render(orbit('lead', true))
    settle()
    const target = controls.target.clone(), position = camera.position.clone()
    headRead.mockClear()
    socketRead.mockClear()
    rerender(orbit('lead', false))
    head.position.x = 1.4
    settle()
    view.size = { width: 390, height: 844 }
    rerender(orbit('lead', false))
    settle()
    expect(headRead).not.toHaveBeenCalled()
    expect(socketRead).not.toHaveBeenCalled()
    expect(controls.target.distanceTo(target)).toBeLessThan(1e-9)
    expect(camera.position.distanceTo(position)).toBeLessThan(1e-9)
    rerender(orbit('other', false))
    settle()
    expect(controls.target.distanceTo(socket.position.clone().lerp(other.position, .5))).toBeLessThan(1e-9)
  } finally { view.size = size }
})

function orbitProps() {
  const items = Children.toArray(vi.mocked(Canvas).mock.lastCall![0].children)
  const controller = items.find(child => isValidElement(child) && child.type === GestureController)
  if (!isValidElement<{ children: ReactNode }>(controller)) throw Error('missing gesture controller')
  const orbit = Children.toArray(controller.props.children).find(child => isValidElement(child) && child.type === BenchOrbit)
  if (!isValidElement<React.ComponentProps<typeof BenchOrbit>>(orbit)) throw Error('missing orbit')
  return orbit.props
}

it('keeps the pinned case work area through an unrelated pickup and targets the grille for a carried rear fan', async () => {
  const drag = createDragStore(), step = content.steps.find(s => s.id === 's.epsPsu')!
  render(<Workbench content={content} build={stateForStep(content, step.id)} onAction={vi.fn()} step={step} drag={drag} />)
  await userEvent.setup().click(screen.getByRole('button', { name: '机箱' }))
  const workArea = orbitProps().psuArea
  expect(workArea).toBe('deskSockets')
  for (const id of ['cpu', 'rearFan']) {
    const part = content.parts.find(p => p.id === id)!
    act(() => { expect(drag.getState().begin(part, new PointerEvent('pointerdown', { isPrimary: true }))).toBe(true) })
    if (id === 'cpu') expect(orbitProps().psuArea).toBe(workArea)
    else expect(orbitProps().rearFanMount).toBe(true)
    act(() => drag.getState().end())
    expect(orbitProps().psuArea).toBe(workArea)
  }
})

it.each(['post.noAc', 'post.displayOnBoard'])('continues the guide or retains rear inspection after an assisted %s repair', id => {
  const rule = content.postRules.find(r => r.id === id)!
  const store = createAppStore(content, { state: demoState(content, rule.demo), repair: id }, true)
  if (id === 'post.noAc') store.getState().dispatch({ type: 'do', action: 'power.switchOn' })
  render(<App store={store} />)
  const { framing, rearFocus } = interactiveScene()
  expect(framing).toBe('powerRear')
  act(() => { store.getState().dispatch({ type: 'do', action: id === 'post.noAc' ? 'power.acIn' : 'display.toGpu' }) })
  if (id === 'post.noAc') {
    expect(currentGuideStep(store.getState())?.id).toBe('s.pressPower')
    expect(interactiveScene().framing).toBe('powerTop')
  } else {
    expect(currentGuideStep(store.getState())).toBeNull()
    expect(interactiveScene()).toMatchObject({ framing, rearFocus })
  }
})

it('frames the loose 10-pin head and its modular socket together', () => {
  const step = content.steps.find(s => s.id === 's.atx24Psu')!
  const build = demoState(content, { base: step.id, actions: [step.solution[0]] })
  render(<Workbench content={content} build={build} step={step} onAction={vi.fn()} />)
  expect(orbitProps().psuArea).toBe('deskSockets')
  expect(orbitProps().guidedPort).toBeUndefined()
  expect(orbitProps().kind).toBe('detail')
  expect(orbitProps().detail?.part).toBe('atx10')
})

it.each(['case', 'detail'] as const)('tracks an authored %s socket with no pending cable cue', kind => {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const settle = () => { frame(); now += 2000; frame() }
  const sockets = new Map<string, Group>()
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  const shot = { kind, anchor: 'mount', offset: [0, 0, 0] as [number, number, number], lens: { span: .2, polar: .2, azimuth: 1 } }
  render(<GestureContext.Provider value={gestures}>
    <BenchOrbit enabled toolHeld={false} kind={kind} towerOut={false} workShot={shot} sockets={sockets} />
  </GestureContext.Provider>)
  settle()
  const socket = new Group()
  sockets.set('mount', socket)
  for (const x of [.16, -.25]) {
    socket.position.set(x, .09, -.06)
    settle()
    expect(controls.target.distanceTo(socket.position)).toBeLessThan(1e-8)
  }
})

it('lifts continuously from the downward-facing drive socket to the side-panel view', () => {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const sockets = new Map([['mount', new Group()]])
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  const viewAt = (polar: number) => <GestureContext.Provider value={gestures}>
    <BenchOrbit enabled toolHeld={false} kind="case" towerOut={false} sockets={sockets} workShot={{
      kind: 'case', anchor: 'mount', offset: [0, 0, 0], lens: { span: .2, polar, azimuth: Math.PI },
    }} />
  </GestureContext.Provider>
  camera.position.set(...benchCamera.position)
  const { rerender } = render(viewAt(2.52))
  frame(); now += 1000; frame()
  expect(controls.getPolarAngle()).toBeCloseTo(2.52, 6)
  rerender(viewAt(.86))
  for (let i = 0; i < 6; i++) {
    frame()
    expect(controls.maxPolarAngle + 1e-9).toBeGreaterThanOrEqual(controls.getPolarAngle())
    now += 100
  }
  expect(controls.getPolarAngle()).toBeCloseTo(.86, 6)
  expect(controls.maxPolarAngle).toBe(MAX_POLAR)
})

it('zooms to a carried connector without turning a manually framed step on pickup or release', () => {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const settle = () => { frame(); now += 2000; frame() }
  const sockets = new Map([['case.tray', new Group()]])
  const gestures = { scene: new Scene(), pivots: new Map(), begin() {}, reject() {}, heldAxis: () => undefined, isActive: () => false }
  const orbit = (held: boolean) => <GestureContext.Provider value={gestures}><BenchOrbit enabled={!held} toolHeld={false} kind={held ? 'panel' : 'case'}
    towerOut boardSlot="case.tray" sockets={sockets} preserveDirection={held} /></GestureContext.Provider>
  camera.position.set(...benchCamera.position)
  const { rerender } = render(orbit(false))
  settle()
  camera.position.setFromSphericalCoords(.6, .52, -.78).add(controls.target)
  camera.lookAt(controls.target)
  const before = camera.quaternion.clone()
  for (const held of [true, false]) {
    rerender(orbit(held))
    settle()
    expect(before.angleTo(camera.quaternion)).toBeLessThan(1e-7)
  }
})
