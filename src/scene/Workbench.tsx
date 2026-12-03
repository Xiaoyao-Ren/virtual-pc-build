import { LiquidHoses } from './LiquidHoses'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type Dispatch, type SetStateAction } from 'react'
import { OrbitControls } from '@react-three/drei'
import { Canvas, events, useFrame, useThree, type RootStore } from '@react-three/fiber'
import type { AppState } from '../app/store'
import type { BuildState, Content, FramingKind, StepDef, StepShot, Vec3 } from '../engine/types'
import { guidedStep } from '../engine/guide'
import { modelPlacement, targetPoses } from '../engine/poses'
import { showAirflowArrow } from './airflow-arrow'
import { PartModel } from './PartModel'
import { useStore } from 'zustand'
import { Group, type Object3D, PerspectiveCamera, Vector3 } from 'three'
import { DragController } from './DragController'
import { GestureController } from './GestureController'
import { useGestures } from './gesture-context'
import { StepCues, CueLayer } from './StepCues'
import { stepGuidance } from './step-guidance'
import { createDragStore, type DragStore } from './drag'
import { PerfOverlay } from '../debug/PerfOverlay'
import { ModelLoading } from '../ui/ModelLoading'
import { preloadModels, useModel, useModelsReady } from './model-cache'
import { guideModelUrls } from './guide-models'
import { modelUrl } from './model-url'
import { AdaptiveResolution } from './AdaptiveResolution'
import { StudioLight } from './StudioLight'
import { benchCamera, benchZoom, cableDetail, chooseFraming, createFramingMotion, dragCloseUp, frameFor, initialOrbitTarget, isHdmiPort, MAX_POLAR, towerFraming, psuWorkArea, viewingRearFanMount, powerView, stepShot, resolveShot, type Framing, type HdmiTarget, type RearFocus, type PsuWorkArea } from './bench-camera'
import { WalkthroughProbe } from '../debug/WalkthroughProbe'
import { FramingToggle } from '../ui/FramingToggle'

export interface SceneProps {
  content: Content
  build: BuildState
  getBuild?(): BuildState
  getGuidance?(): ReturnType<typeof stepGuidance>
  onAction: AppState['dispatch']
  beforeAcIn?(cancel: () => void): () => void
}

export interface InteractiveSceneProps extends SceneProps {
  step?: StepDef | null
  guideOn?: boolean
  poseRevision?: { current: number }
  recordPress?(part: string, node: string, handle?: string): void
  drag: DragStore
  sockets: Map<string, Object3D>
  outlets: Map<string, Group>
  routes: Map<string, Object3D>
  setRoutes: Dispatch<SetStateAction<Map<string, Object3D>>>
  poses: ReturnType<typeof targetPoses>
  guidance: ReturnType<typeof stepGuidance>
  airflowVisible?: boolean
  onFrame?(kind: FramingKind, focus?: RearFocus): void
  onSelectFrame?(kind: FramingKind, focus?: RearFocus): void
  rearFocus?: RearFocus
  framing?: FramingKind
  powerContext?: boolean
  hdmiTarget?: HdmiTarget
}

function benchEvents(store: RootStore) {
  const manager = events(store)
  const handlers = manager.handlers!
  const hover = handlers.onPointerMove
  // Only the cursor uses mesh hover. Native drag, gesture and orbit listeners own held moves.
  handlers.onPointerMove = event => { if (!(event as PointerEvent).buttons) hover(event) }
  return manager
}

function Precompile({ url }: { url: string }) {
  const model = useModel(url)
  const gl = useThree(state => state.gl)
  const scene = useThree(state => state.scene)
  const camera = useThree(state => state.camera)
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    if (!model) return
    invalidate()
    // Compile persistent source materials with the live studio lights and environment.
    gl.compileAsync(model.scene, camera, scene).catch(error => console.warn('着色器预编译失败', error))
  }, [model, gl, scene, camera, invalidate])
  return null
}

export function BenchOrbit({ enabled, toolHeld, preserveDirection, kind, cameraReadyRef, workShot, guidedPort, carrying, towerOut, boardSlot, glassMounted, psuArea, rearFanMount, sockets, detail, rearFocus = 'psu.ac' }: {
  enabled: boolean; toolHeld: boolean; preserveDirection?: boolean; cameraReadyRef?: { current: boolean }; workShot?: StepShot; guidedPort?: string; carrying?: string; kind: FramingKind; towerOut: boolean
  detail?: ReturnType<typeof cableDetail>; boardSlot?: string; glassMounted?: boolean; psuArea?: PsuWorkArea; rearFanMount?: boolean; rearFocus?: RearFocus; sockets: InteractiveSceneProps['sockets']
}) {
  const { width, height } = useThree(state => state.size)
  const invalidate = useThree(state => state.invalidate)
  const gestures = useGestures()
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null)
  const motion = useRef<ReturnType<typeof createFramingMotion> | null>(null)
  const boardInCase = boardSlot === 'case.tray'
  const detailPart = detail?.part
  const framing = useCallback((boardOrigin: Vec3, power: ReturnType<typeof powerView>, shot?: ReturnType<typeof resolveShot>, endpoints?: [Vector3, Vector3]) =>
    frameFor(kind, width, height, { ...power, detail: endpoints, detailPart, carrying, towerOut, boardOrigin, boardInCase, glassMounted, psuArea, rearFanMount, shot }),
  [kind, width, height, detailPart, carrying, towerOut, boardInCase, glassMounted, psuArea, rearFanMount])
  const lastFraming = useRef<typeof framing | null>(null)
  const [endpoints] = useState<[Vector3, Vector3]>(() => [new Vector3(), new Vector3()])
  const measuredDetail = useRef<{ source: string; target: string; framing: typeof framing }>(undefined)
  const lastShot = useRef<StepShot>(undefined)
  const lastSpan = useRef(0)
  const lastDistance = useRef(0)
  const lastDirection = useRef<Framing>(undefined)
  const lastView = useRef<ReturnType<typeof powerView>>({})
  const moving = useRef(false)
  const [origin] = useState(() => new Vector3())
  const [lastOrigin] = useState(() => new Vector3())
  useLayoutEffect(() => {
    if (cameraReadyRef) cameraReadyRef.current = false
    const controls = orbit.current
    if (!controls || !(controls.object instanceof PerspectiveCamera)) return
    const camera = controls.object
    if (!motion.current) {
      controls.target.set(...initialOrbitTarget(width, height))
      controls.update()
      motion.current = createFramingMotion(camera, controls.target)
    }
    invalidate()
  }, [width, height, invalidate, framing, rearFocus, toolHeld, boardSlot, detail, enabled, cameraReadyRef, workShot])
  useFrame(() => {
    const transition = motion.current
    if (!transition) return
    if (gestures.isActive() || toolHeld) {
      // Resume an interrupted transition from its displayed pose on release.
      if (moving.current) {
        transition.pause()
        lastFraming.current = null
      }
      if (cameraReadyRef) cameraReadyRef.current = true
      return
    }
    const activeShot = workShot?.kind === kind && (!workShot.narrow || width <= 640)
    const shot = activeShot ? resolveShot(workShot, sockets.get(workShot.anchor), workShot.secondAnchor ? sockets.get(workShot.secondAnchor) : undefined) : undefined
    if (activeShot && !shot) {
      if (cameraReadyRef) cameraReadyRef.current = false
      return
    }
    const socket = (kind === 'board' || kind === 'panel') && boardSlot ? sockets.get(boardSlot) : undefined
    const port = psuArea === 'deskSockets' && guidedPort ? sockets.get(guidedPort) : undefined
    if (psuArea === 'deskSockets' && guidedPort && !port) return
    const power = port ? { subject: port.getWorldPosition(origin).toArray() } : powerView(kind, rearFocus, sockets)
    let span = 0, currentFraming = framing
    // Free inspection can stay on the socket after the cable has snapped in.
    // Its authored lens still has an anchor even after the pending cable cue clears.
    if (kind === 'detail' && !detail && !shot?.lens) return
    if (kind === 'detail' && detail) {
      // Keep the resting cable and lens through pickup, including a canvas resize.
      if (enabled || measuredDetail.current?.source !== detail.source || measuredDetail.current.target !== detail.target) {
        const head = sockets.get(detail.source), socket = sockets.get(detail.target)
        if (!head || !socket) return
        head.getWorldPosition(endpoints[0])
        socket.getWorldPosition(endpoints[1])
        measuredDetail.current = { source: detail.source, target: detail.target, framing }
      } else currentFraming = measuredDetail.current.framing
      origin.copy(endpoints[0]).lerp(endpoints[1], .5)
      span = endpoints[0].distanceTo(endpoints[1])
    } else if (shot) origin.fromArray(shot.target)
    else if (power.subject) origin.fromArray(power.subject)
    else if (socket) socket.getWorldPosition(origin)
    else origin.set(0, 0, 0)
    const now = performance.now()
    if (lastShot.current !== (shot && workShot) || lastFraming.current !== currentFraming || !lastOrigin.equals(origin) || lastSpan.current !== span || lastView.current.focus !== power.focus || lastView.current.azimuth !== power.azimuth) {
      const frame = currentFraming(origin.toArray(), power, shot, kind === 'detail' && detail ? endpoints : undefined)
      lastShot.current = shot && workShot
      lastSpan.current = span
      lastView.current = power
      const camera = orbit.current!.object as PerspectiveCamera
      camera.zoom = benchZoom(height)
      camera.updateProjectionMatrix()
      // A target-only adjustment leaves a settled user zoom in place.
      const distance = kind.startsWith('power') || kind === 'detail' || moving.current || frame.distance !== lastDistance.current ? frame.distance : undefined
      const direction = preserveDirection && lastDirection.current ? lastDirection.current : frame
      transition.retarget(frame.target, frame.fov, now, distance, direction.polarOffset, direction.azimuthOffset, direction.alignment)
      lastDirection.current = direction
      lastFraming.current = currentFraming
      lastOrigin.copy(origin)
      lastDistance.current = frame.distance
    }
    moving.current = transition.advance(now)
    // OrbitControls updates after this callback. Keep the preceding low view in
    // range while lifting away from a downward-facing drive socket.
    const controls = orbit.current!
    controls.maxPolarAngle = Math.max(MAX_POLAR, shot?.lens?.polar ?? 0, moving.current ? controls.getPolarAngle() : 0)
    if (cameraReadyRef) cameraReadyRef.current = !moving.current
    if (moving.current) invalidate()
  }, -2)
  return <OrbitControls ref={orbit} makeDefault enabled={enabled}
    minDistance={0.055} maxDistance={4} maxPolarAngle={MAX_POLAR} />
}

const emptyGuide: ReturnType<typeof stepGuidance> = { arrows: [], cues: [], highlight: [] }

export function Workbench({ drag: suppliedDrag, step, revision, repairRevision, perf = false, ...props }: SceneProps & {
  drag?: DragStore; step?: StepDef | null; guideOn?: boolean; revision?: number; repairRevision?: number; perf?: boolean
}) {
  const [localDrag] = useState(() => suppliedDrag ?? createDragStore())
  const drag = suppliedDrag ?? localDrag
  const parts = props.content.parts
  const urls = useMemo(() => [...new Set(parts.map(part => modelUrl(part.model)))], [parts])
  const [lowResolution, setLowResolution] = useState(false)
  const [sockets] = useState(() => new Map<string, Object3D>())
  const [routes, setRoutes] = useState(() => new Map<string, Object3D>())
  // Each plug keeps the same attachment point when it moves between portals.
  const outlets = useMemo(() => new Map(parts.filter(p => p.tether).map(p => [p.id, new Group()])), [parts])
  const draggedPart = useStore(drag, state => state.active?.part)
  const cameraReadyRef = useRef(false)
  const poseRevision = useRef(0)
  const pressedRef = useRef<{ part: string; node: string; handle?: string; count: number } | null>(null)
  const recordPress = useCallback((part: string, node: string, handle?: string) => {
    pressedRef.current = { part, node, handle, count: (pressedRef.current?.count ?? 0) + 1 }
  }, [])
  const testing = new URLSearchParams(location.search).get('e2e') === '1'
  const cueLayer = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLOutputElement>(null)
  const poses = useMemo(() => targetPoses(props.content, props.build), [props.content, props.build])
  const idleGuide = useMemo(() => stepGuidance(props.content, props.build, step), [props.content, props.build, step])
  const requestedGuide = useMemo(() => draggedPart ? stepGuidance(props.content, props.build, step, draggedPart) : idleGuide,
    [props.content, props.build, step, draggedPart, idleGuide])
  const guideUrls = useMemo(() => guideModelUrls(props.content, props.build, requestedGuide), [props.content, props.build, requestedGuide])
  const [firstUrls] = useState(guideUrls)
  const guideReady = useModelsReady(guideUrls)
  const guidance = guideReady ? requestedGuide : emptyGuide
  const renderedGuide = useRef(guidance)
  useLayoutEffect(() => { renderedGuide.current = guidance }, [guidance])
  const getRenderedGuide = useCallback(() => renderedGuide.current, [])
  // Free play can inspect a mounting position without changing the build or turning on the guide.
  const [inspectionId, inspect] = useState('')
  const inspection = props.guideOn === false && props.content.steps.find(row => row.id === inspectionId)
  const viewStep = useMemo(() => step ?? (inspection ? guidedStep(inspection, props.build) : null),
    [step, inspection, props.build])
  const viewGuide = useMemo(() => inspection ? stepGuidance(props.content, props.build, viewStep) : idleGuide,
    [inspection, props.content, props.build, viewStep, idleGuide])
  const detail = useMemo(() => cableDetail(props.content, props.build, viewGuide), [props.content, props.build, viewGuide])
  const input = { content: props.content, build: props.build, draggedPart, step: viewStep, detail: detail ?? null }
  const carryingHead = draggedPart?.id === 'acPlug' || draggedPart?.id === 'hdmiPlug'
  const seatCue = viewGuide.cues.find(c => c.role === 'target')?.node
  const guidedPort = viewGuide.trayPart && (!draggedPart || viewGuide.trayPart === draggedPart.id) && seatCue && 'slot' in seatCue ? seatCue.slot : undefined
  const idleFrame = chooseFraming({ ...input, draggedPart: undefined })
  const automatic = draggedPart ? chooseFraming(input) : idleFrame
  // A cable pickup or a drag out of the power overview only temporarily changes the view.
  const selectionFrame = carryingHead || idleFrame === 'power' ? idleFrame : automatic
  const stepId = viewStep?.id
  const guidedAction = viewStep?.solution[0]
  const target = guidedAction?.type === 'do' ? props.content.actions.find(a => a.id === guidedAction.action)?.cableHead?.target : undefined
  const guidedHdmi = isHdmiPort(target) ? target : undefined
  const guideFocus: RearFocus = guidedHdmi ? 'outputs' : 'psu.ac'
  const powered = !!props.build.flags['power.on']
  const context = { stepId, selectionFrame, repairRevision, guideFocus, powered }
  const [selection, setSelection] = useState<typeof context & {
    pinned?: { kind: FramingKind; focus?: RearFocus }
    view?: FramingKind; focus?: RearFocus; hdmiTarget?: HdmiTarget
  }>(context)
  if (repairRevision !== selection.repairRevision || (powered && !selection.powered)) {
    setSelection(context)
  } else if (!powered && selection.powered) {
    setSelection({ ...selection, ...context })
  } else if (stepId !== selection.stepId || selectionFrame !== selection.selectionFrame || guideFocus !== selection.guideFocus) {
    const pinned = stepId === selection.stepId ? selection.pinned : undefined
    const previousView = selection.view ?? selection.selectionFrame
    // A port drop can request a close-up in the batch that ends the guide.
    // An assisted repair can finish in the automatic rear inspection as well.
    const keepPower = !viewStep && selectionFrame === 'power' && (previousView === 'powerRear' ||
      (!selection.stepId && selection.view?.startsWith('power')))
    if (keepPower) {
      setSelection({ ...selection, ...context, pinned, view: previousView, focus: selection.focus ?? selection.guideFocus })
    } else {
      setSelection(pinned ? { ...selection, ...context } : context)
    }
  }
  const manual = selection.pinned?.kind ?? selection.view
  const kind = manual ? chooseFraming({ ...input, manual }) : automatic
  const useStepShot = !selection.pinned && (!manual || manual === viewStep?.shot?.kind)
  const workShot = useStepShot ? stepShot(props.build, viewStep, draggedPart, props.content) : undefined
  const frameInput = selection.pinned && !dragCloseUp(props.build, draggedPart) ? { ...input, draggedPart: undefined } : input
  const towerOut = towerFraming(parts, props.build.placements, frameInput.draggedPart?.id)
  // Automatic port focus is temporary while a manually framed step is active.
  const focus = selection.pinned && !carryingHead ? selection.pinned.focus : selection.focus
  const rearFocus = focus ?? guideFocus
  const seat = modelPlacement(props.content, props.build, rearFocus)?.slot
  const cameraFocus = seat === 'psu.ac' || isHdmiPort(seat) ? seat : rearFocus
  const onFrame = useCallback((view: FramingKind, focus?: RearFocus) => {
    setSelection(previous => ({ ...previous, view, focus }))
  }, [])
  const selectFrame = useCallback((view: FramingKind, focus?: RearFocus) => {
    if (inspectionId) inspect('')
    // Remember the destination while the user frames the loose head to pick it up.
    setSelection(previous => ({
      ...previous, view, focus, pinned: stepId ? { kind: view, focus } : undefined,
      hdmiTarget: isHdmiPort(focus) || focus === 'outputs' ? focus : previous.hdmiTarget,
    }))
  }, [stepId, inspectionId, inspect])
  const hdmiTarget = selection.hdmiTarget ?? guidedHdmi ?? 'outputs'
  const toolHeld = !!draggedPart && props.content.gestures.some(stage => stage.tool?.part === draggedPart.id)
  const airflowVisible = showAirflowArrow(props.content, props.build, kind, draggedPart?.id, step?.id)
  const powerContext = !!props.content.power && automatic.startsWith('power')
  const scene = { ...props, getGuidance: props.getGuidance ?? getRenderedGuide, poseRevision, recordPress: testing ? recordPress : undefined, step, onFrame, onSelectFrame: selectFrame, framing: kind, powerContext, rearFocus, hdmiTarget, airflowVisible,
    drag, sockets, outlets, routes, setRoutes, poses, guidance }
  useLayoutEffect(() => () => drag.getState().end(), [drag, revision])
  useEffect(() => {
    preloadModels(urls, firstUrls)
  }, [urls, firstUrls])

  return <>
    <Canvas frameloop="demand" events={benchEvents} camera={benchCamera}
      dpr={[0, lowResolution ? 1 : 2]} aria-label="三维装机台">
      <color attach="background" args={['#eef1f2']} />
      <mesh name="work-surface" rotation-x={-Math.PI / 2} position-y={-0.0002}>
        <planeGeometry args={[4, 4]} />
        <meshStandardMaterial color="#dce3e5" roughness={1} />
      </mesh>
      <GestureController revision={revision} {...scene} hint={hint}>
        <Fragment key={revision}>
          {parts.filter(part => part.fixed && !part.benchAnchor).map(part => <PartModel key={part.id} part={part} {...scene} />)}
        </Fragment>
        <BenchOrbit preserveDirection={!!selection.pinned && !!draggedPart} carrying={draggedPart?.id} enabled={!draggedPart} toolHeld={toolHeld} cameraReadyRef={testing ? cameraReadyRef : undefined} guidedPort={manual ? undefined : guidedPort} workShot={workShot} kind={kind} detail={detail} rearFocus={cameraFocus} towerOut={towerOut} psuArea={psuWorkArea(frameInput)}
          rearFanMount={viewingRearFanMount({ ...frameInput, manual })} boardSlot={props.build.placements.motherboard?.slot}
          glassMounted={props.build.placements.glassPanel?.slot === 'case.side'} sockets={sockets} />
      </GestureController>
      <LiquidHoses routes={routes} />
      <StudioLight />
      {guidance.cues.length > 0 && <StepCues poseRevision={poseRevision} placements={props.build.placements}
        models={drag.getState().models} layer={cueLayer} cues={guidance.cues} sockets={sockets} />}
      <DragController {...scene} hint={hint} />
      {urls.map(url => <Precompile key={url} url={url} />)}
      <AdaptiveResolution low={lowResolution} setLow={setLowResolution} />
      {perf && <PerfOverlay />}
      {testing && <WalkthroughProbe {...scene} cameraReadyRef={cameraReadyRef} pressedRef={pressedRef} />}
    </Canvas>
    <ModelLoading urls={urls} first={firstUrls} />
    <CueLayer layer={cueLayer} cues={guidance.cues} />
    <FramingToggle inspection={props.guideOn === false ? { id: inspectionId, steps: props.content.steps, change: inspect } : undefined}
      value={kind} focus={rearFocus} displayPort={props.content.slots.some(s => s.id === 'mb.dp')} secondGpuHdmi={props.content.slots.some(s => s.id === 'gpu.hdmi2')} onChange={selectFrame} />
    <output className="gesture-hint" ref={hint} hidden />
  </>
}
