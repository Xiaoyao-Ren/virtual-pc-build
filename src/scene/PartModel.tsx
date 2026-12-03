import { Fragment, useLayoutEffect, useMemo, useRef } from 'react'
import { useModel } from './model-cache'
import { createPortal, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
  Group, MathUtils, Matrix4, Quaternion, Vector3, type Camera, type Object3D,
} from 'three'
import { applyAction, assemblyLockReason, cableHeadAction, canLift, connectedTether } from '../engine/apply'
import { modelPlacement } from '../engine/poses'
import { installMatingFace, projectScreen } from './snap'
import { handleNode, inactiveHandleReason, pickHandleAction } from '../engine/handles'
import type { PartDef, SlotDef } from '../engine/types'
import { useStore } from 'zustand'
import type { InteractiveSceneProps } from './Workbench'
import { cueNodeKey } from './step-guidance'
import { useHighlights } from './highlights'
import { pickStage } from '../interaction/gesture'
import { hitRegion, turnPivot } from './gesture-geometry'
import { bindPose } from './pose-node'
import { useGestures } from './gesture-context'
import { GestureArrow } from './GestureGuide'
import { modelUrl } from './model-url'
import { activeDepartureMm, activeRoute, outletReach, registerCableSurface, type CableGuide } from './cable.ts'
import { HangingPlug, PlugCable } from './Cable.tsx'
import { AirflowArrow } from './AirflowArrow'
import { ModelPostEffects } from './PostEffects'
import { fanPivot, postLeds } from './post-timeline'
import { isHdmiPort } from './bench-camera'
import { instantiate } from './part-instance'
import { SlotMarker } from './SlotMarker'
import { StandoffMarkers } from './StandoffMarkers'

function handleAt(hit: Object3D, handles: Set<string>, screwPivots: Map<Object3D, string>) {
  let handle: string | undefined
  for (let node: Object3D | null = hit; node; node = node.parent) {
    if (!node.visible) return { visible: false }
    handle ??= handles.has(node.userData.name) ? node.userData.name : screwPivots.get(node)
  }
  return { visible: true, handle }
}

function nearestGrip(part: PartDef, nodes: Map<string, Object3D>, event: ThreeEvent<PointerEvent>, camera: Camera, rect: DOMRect) {
  let nearest: string | undefined, best = Infinity
  for (const name of part.grips ?? []) {
    const node = nodes.get(name)
    if (!node) continue
    const point = projectScreen(node.getWorldPosition(new Vector3()), camera, rect)
    if (!point) continue
    const distance = Math.hypot(point[0] - event.clientX, point[1] - event.clientY)
    if (distance < best) {
      best = distance
      nearest = name
    }
  }
  return nearest
}

type PartProps = InteractiveSceneProps & { onHostGrip?(event: ThreeEvent<PointerEvent>): void }

function SlotContents({ slot, socket, ...props }: PartProps & { slot: SlotDef; socket: Object3D }) {
  const { sockets } = props
  const occupant = props.content.parts.find(part => modelPlacement(props.content, props.build, part.id)?.slot === slot.id)
  const offset = occupant?.tether?.approaches?.[slot.id] ?? slot.cableApproach
  const guide = offset && { socket, offset }
  useLayoutEffect(() => {
    sockets.set(slot.id, socket)
    const restore = slot.matingFace && installMatingFace(socket, slot.matingFace)
    return () => { sockets.delete(slot.id); restore?.() }
  }, [sockets, slot, socket])
  const guided = props.guidance.highlight.includes(socket.userData.name)
  const preview = useStore(props.drag, state => state.previewSlot === slot.id)
  const marked = guided || preview
  const landing = useRef<Group>(null)
  const invalidate = useThree(state => state.invalidate)
  const rotation = occupant ? modelPlacement(props.content, props.build, occupant.id)?.rotation ?? 0 : 0
  const wasCarried = useRef(false)
  const socketRotation = useMemo(() => new Quaternion(), [])
  const previousOccupant = useRef(occupant)
  useLayoutEffect(() => {
    if (landing.current && occupant?.kind === 'cpu' && occupant !== previousOccupant.current) {
      landing.current.position.y = 0.005
      invalidate()
    }
    previousOccupant.current = occupant
  }, [occupant, invalidate])
  useFrame((_, delta) => {
    const group = landing.current
    if (!group) return
    if (occupant?.anchored) {
      const { active, livePose } = props.drag.getState()
      if (livePose && active?.part.id === occupant.id) {
        socket.worldToLocal(group.position.copy(livePose.position))
        group.quaternion.copy(socket.getWorldQuaternion(socketRotation).invert()).multiply(livePose.quaternion)
        wasCarried.current = true
      } else if (wasCarried.current) {
        group.position.set(0, 0, 0)
        group.rotation.set(0, MathUtils.degToRad(rotation), 0)
        wasCarried.current = false
      }
      return
    }
    if (group.position.y === 0) return
    group.position.y *= Math.exp(-20 * Math.min(delta, 1 / 30))
    if (group.position.y < 1e-7) group.position.y = 0
    else invalidate()
  }, -0.75)
  if (!occupant && !marked) return null
  return createPortal(
    <>
      {marked && <SlotMarker slot={slot} preview={preview} />}
      {occupant && (
        <group ref={landing} rotation-y={MathUtils.degToRad(rotation)}>
          <PartModel key={occupant.id} part={occupant} guide={guide} {...props} />
        </group>
      )}
    </>, socket
  )
}

type ModelProps = PartProps & { part: PartDef; guide?: CableGuide }

export function PartModel(props: ModelProps) {
  const model = useModel(modelUrl(props.part.model))
  return model ? <LoadedPart {...props} scene={model.scene} /> : null
}

function LoadedPart({ part, guide, scene, ...props }: ModelProps & { scene: Group }) {
  const poseRevisionRef = props.poseRevision
  const { content, build, onAction, guidance, poses, routes, setRoutes, beforeAcIn } = props
  const model = useMemo(() => instantiate(scene), [scene])
  const hasPostEffects = model.nodes.has('SCREEN_monitor') || model.nodes.has('LED_case.power') ||
    postLeds.some(led => model.nodes.has('LED_mb.qled.' + led)) ||
    Object.keys(content.postEffects?.fans ?? {}).some(key => model.nodes.has(fanPivot(key, part.id) ?? ''))
  useLayoutEffect(() => {
    registerCableSurface(model.nodes.get('PIVOT_case.storageStand') ?? model.root, part.kind, part.fixed)
    const points = [...model.nodes].filter(([name]) => name.startsWith('ROUTE_'))
      .map(([name, node]) => [part.id + ':' + name, node] as const)
    if (!points.length) return
    setRoutes(previous => new Map([...previous, ...points]))
    return () => setRoutes(previous => {
      const next = new Map(previous)
      for (const [key, node] of points) if (next.get(key) === node) next.delete(key)
      return next
    })
  }, [model, part.id, part.kind, part.fixed, setRoutes])
  const departureMm = activeDepartureMm(part.tether, build)
  const via = activeRoute(part.tether, build, routes)
  const outlet = props.outlets.get(part.id)
  const plugEnd = model.nodes.get('CABLE_plug.out') ?? model.root
  const camera = useThree(state => state.camera)
  const canvas = useThree(state => state.gl.domElement)
  const { drag, step } = props
  useLayoutEffect(() => {
    const models = drag.getState().models
    const objects = new Set<Object3D>([...model.meshes, ...model.nodes.values()])
    const entry = { root: model.root, source: scene, objects }
    models.set(part.id, entry)
    return () => { if (models.get(part.id) === entry) models.delete(part.id) }
  }, [drag, model, part.id, scene])
  const guided = props.guideOn ?? !!step
  const bodyEnabled = part.bodyGrip && (!guided || step?.solution.some(action => action.type === 'do'
    // The motherboard GLB also owns socket latches, levers and M.2 mechanisms.
    // Only a gesture on a board grip manipulates the board itself.
    ? content.gestures.some(stage => stage.action === action.action && stage.part === part.id &&
      (part.id !== 'motherboard' || part.grips?.includes(stage.handle)))
    : action.part === part.id))
  const invalidate = useThree(state => state.invalidate)
  const pickedUp = useStore(props.drag, state => state.active?.part.id === part.id) && !part.anchored && !connectedTether(content, build, part.id)
  const gestures = useGestures()
  const { sockets } = props
  useLayoutEffect(() => {
    const focus = [
      ['button', model.nodes.get('HANDLE_case.powerButton')], ['screen', model.nodes.get('SCREEN_monitor')],
      [part.id, model.nodes.get('HANDLE_plug.body')],
      ...[...model.nodes].filter(([name]) => name === 'PART_ROOT' || /^(HANDLE|PIVOT|ROUTE)_/.test(name))
        .map(([name, node]) => [cueNodeKey({ part: part.id, name }), node] as const),
    ] as const
    for (const [key, node] of focus) if (node) sockets.set(key, node)
    return () => { for (const [key, node] of focus) if (node && sockets.get(key) === node) sockets.delete(key) }
  }, [sockets, model, part, content])
  const pressedClick = useRef<string | undefined>(undefined)
  const buttonPointer = useRef<number | undefined>(undefined)
  const button = useMemo(() => {
    const node = model.nodes.get('PIVOT_case.powerButton')
    if (!node) return
    const pos = new Vector3(0, node.userData.travelMm / 1000, 0).applyQuaternion(node.quaternion).toArray()
    return { pivot: bindPose(node), pos }
  }, [model])
  useLayoutEffect(() => {
    if (!button) return
    const release = (event?: PointerEvent | Event) => {
      if (buttonPointer.current === undefined || (event && 'pointerId' in event && event.pointerId !== buttonPointer.current)) return
      if (event?.type !== 'pointerup') pressedClick.current = undefined
      buttonPointer.current = undefined
      button.pivot.setTarget({}, false)
      invalidate()
    }
    const unregister = beforeAcIn?.(release)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    return () => {
      unregister?.()
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [button, beforeAcIn, invalidate])
  const dragHandles = useMemo(() => new Set(content.gestures.filter(stage => stage.part === part.id)
    .map(stage => stage.handle)), [content.gestures, part.id])
  // A shank or flange can be a sibling of the head under the same moving pivot.
  const screwPivots = useMemo(() => {
    const pivots = new Map<Object3D, string>()
    for (const stage of content.gestures) {
      if (stage.part !== part.id || !stage.turn || !stage.dragOff) continue
      const node = model.nodes.get(stage.handle)
      if (node) pivots.set(turnPivot(node), stage.handle)
    }
    return pivots
  }, [content.gestures, part.id, model])
  const toolHandles = useMemo(() => new Set(content.gestures.filter(stage => stage.part === part.id && stage.tool).map(stage => stage.handle)), [content.gestures, part.id])
  const handles = useMemo(() => new Set([...(part.grips ?? []), ...dragHandles, ...content.actions.filter(action => action.host === part.id)
    .map(handleNode).filter(node => node !== null)]), [content.actions, part, dragHandles])
  const arrows = useMemo(() => guidance.arrows.filter(({ stage }) => stage.part === part.id), [guidance, part.id])
  const source = guidance.cues.find(cue => cue.role === 'source')?.node
  const sourceGrips = source && 'part' in source && source.part !== part.id
    ? content.parts.find(p => p.id === source.part)?.grips : undefined
  const openFaces = useMemo(() => new Set(content.slots.filter(slot => slot.host === part.id && slot.matingFace)
    .map(slot => 'SLOT_' + slot.id)), [content.slots, part.id])
  const highlights = guidance.highlight.filter(name => !sourceGrips?.includes(name) && !openFaces.has(name))
  useHighlights(model, [...highlights, ...arrows.map(({ stage }) => stage.handle)], invalidate)

  const home = useMemo(() => part.home ? {
    root: model.nodes.get('PART_ROOT')!, homeWorld: new Matrix4(),
  } : undefined, [part.home, model])
  const bindings = useMemo(() => content.poses.filter(pose => pose.part === part.id).map(({ node }) => ({
    key: part.id + ':' + node, pivot: bindPose(model.nodes.get(node)!, home),
  })), [content.poses, model, part.id, home])
  const initialized = useRef<typeof bindings | null>(null)
  useLayoutEffect(() => {
    for (const { key, pivot } of bindings) gestures.pivots.set(key, pivot)
    return () => { for (const { key } of bindings) gestures.pivots.delete(key) }
  }, [bindings, gestures])
  useLayoutEffect(() => {
    for (const { key, pivot } of bindings) pivot.setTarget(poses[key], initialized.current !== bindings)
    initialized.current = bindings
    invalidate()
  }, [poses, bindings, invalidate])
  useFrame((_, delta) => {
    // The first delta after a demand-loop pause includes the idle time.
    const dt = Math.min(delta, 1 / 30)
    if (home && part.home) {
      const socket = props.sockets.get(part.home)
      if (socket) {
        socket.updateWorldMatrix(true, false)
        home.homeWorld.copy(socket.matrixWorld)
      }
    }
    let settled = button?.pivot.advance(dt) ?? true
    for (const { pivot } of bindings) {
      if (pivot.refresh()) settled = false
      if (!pivot.advance(dt)) settled = false
    }
    if (!settled) {
      if (poseRevisionRef) poseRevisionRef.current++
      invalidate()
    }
  }, -0.5)

  function press(event: ThreeEvent<PointerEvent>, forwarded = false) {
    const hit = handleAt(event.object, handles, screwPivots)
    if (!hit.visible) return
    event.stopPropagation()
    if (!forwarded) props.recordPress?.(part.id, event.object.userData.name ?? event.object.name, hit.handle)
    const currentBuild = props.getBuild?.() ?? build
    if (!event.isPrimary || event.button !== 0) return
    const inspect = props.onSelectFrame ?? props.onFrame
    if (props.powerContext) {
      const slot = event.object.userData.name?.replace(/^SLOT_/, '')
      if (isHdmiPort(slot) || slot === 'psu.ac') {
        inspect?.('powerRear', slot)
        return
      }
      if (event.object.userData.name === 'SCREEN_monitor') {
        inspect?.('powerScreen')
        return
      }
    }
    function control(handle?: string) {
      const node = handle ? model.nodes.get(handle) : undefined
      const local = node?.worldToLocal(event.point.clone())
      const grip = !!handle && part.grips?.includes(handle)
      const stage = handle && node && local && dragHandles.has(handle)
        ? pickStage(content, currentBuild, handle, hitRegion(node, local), part.id) : null
      const clickAction = handle && !grip && !dragHandles.has(handle) ? pickHandleAction(content, currentBuild, handle) : null
      return { handle, node, local, grip, stage, clickAction }
    }
    let target = control(forwarded ? undefined : hit.handle)
    // A non-grip control owns its press, including feedback for a blocked action.
    // A guided whole-part move may use an inactive, silent gesture surface.
    // During guided whole-board moves a locked mechanism is part of the board's
    // surface. Keep live controls available and keep their usual feedback in free play.
    const movingBoard = guided && bodyEnabled && part.id === 'motherboard'
    // A click-only latch can accept a tap while a drag from the same pixel
    // follows the guided board grips. The click handler checks pointer travel.
    const tapHandle = movingBoard && target.clickAction ? target.handle : undefined
    const usableStage = target.stage && (!movingBoard || (target.stage.action &&
      applyAction(content, currentBuild, { type: 'do', action: target.stage.action }).ok))
    const ownControl = target.handle && !target.grip && (!guided || !bodyEnabled ||
      usableStage || (target.clickAction && !tapHandle) || toolHandles.has(target.handle) || (!movingBoard && inactiveHandleReason(content, target.handle)))
    if (!ownControl) {
      if (props.onHostGrip && currentBuild.placements[part.id] && !canLift(content, currentBuild, part.id).ok) {
        const action = target.stage?.action
        if (!action || !applyAction(content, currentBuild, { type: 'do', action }).ok) {
          pressedClick.current = undefined
          props.onHostGrip(event)
          return
        }
      }
      if (bodyEnabled && !target.grip) {
        const closest = nearestGrip(part, model.nodes, event, camera, canvas.getBoundingClientRect())
        if (closest) target = control(closest)
      }
    }
    const { handle, node, local, grip, stage, clickAction } = target
    const unplug = cableHeadAction(content, part.id, null)
    const operation = clickAction ? { type: 'do' as const, action: clickAction } : unplug
    const locked = assemblyLockReason(content, currentBuild, operation ?? undefined)
    if (locked) {
      pressedClick.current = undefined
      if (handle || (!part.fixed && !part.grips)) {
        gestures.reject(locked, event.nativeEvent)
      }
      return
    }
    if (clickAction === 'power.button' && inspect && props.framing !== 'powerTop') {
      pressedClick.current = undefined
      inspect('powerTop')
      return
    }
    pressedClick.current = clickAction ? handle : tapHandle
    if (clickAction === 'power.button' && button) {
      buttonPointer.current = event.pointerId
      button.pivot.setTarget({ pos: button.pos }, true)
      invalidate()
    }
    if (node && local && handle && dragHandles.has(handle) && !toolHandles.has(handle) && (!grip || stage)) {
      const root = part.anchored || part.bodyGrip ? model.root : undefined
      const liftBodyOnPull = !stage && part.bodyGrip && source && 'part' in source && source.part === part.id &&
        canLift(content, currentBuild, part.id).ok
      gestures.begin({ part, handle: node, local, root, liftBodyOnPull, down: event.nativeEvent, build: currentBuild })
      return
    }
    if (part.fixed || (part.grips && !grip) || (handle && !grip && !toolHandles.has(handle))) return
    const from = modelPlacement(content, currentBuild, part.id)
    if (from && !unplug) {
      const check = canLift(content, currentBuild, part.id)
      if (!check.ok) {
        const showHint = !!(part.anchored || grip)
        if (!showHint) onAction({ type: 'remove', part: part.id }, 'silent')
        gestures.reject(check.reason, event.nativeEvent, showHint)
        return
      }
    }
    const pickup = model.root.parent!
    const cable = outlet && part.tether && {
      outlet, via, anchor: via.at(-1) ?? outlet, freeLengthM: outletReach(outlet, via, part.tether.lengthMm / 1000, departureMm / 1000),
      guide, pickup, endOffset: pickup.worldToLocal(plugEnd.getWorldPosition(new Vector3())),
    }
    const offset = (part.anchored || part.bodyGrip) ? model.root.worldToLocal(event.point.clone()) : undefined
    if (props.drag.getState().begin(part, event.nativeEvent, from, cable, offset)) {
      canvas.setPointerCapture(event.pointerId)
      if (unplug) props.onFrame?.('powerRear', part.id === 'acPlug' ? 'psu.ac' : props.hdmiTarget ?? 'outputs')
    }
  }
  const onHostGrip = guided && bodyEnabled ? (event: ThreeEvent<PointerEvent>) => press(event, true) : props.onHostGrip
  const contents = (
    <>
      <primitive object={model.root} position={part.position} dispose={null} visible={!pickedUp}
        onPointerDown={press}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          const { visible, handle } = handleAt(event.object, handles, screwPivots)
          if (!visible) return
          event.stopPropagation()
          if (!handle || handle !== pressedClick.current || dragHandles.has(handle) || event.delta > 2 || event.button !== 0) return
          const currentBuild = props.getBuild?.() ?? build
          pressedClick.current = undefined
          const action = pickHandleAction(content, currentBuild, handle)
          if (action === null) return
          const operation = { type: 'do' as const, action }
          const locked = assemblyLockReason(content, currentBuild, operation)
          if (locked) { gestures.reject(locked, event.nativeEvent); return }
          onAction(operation)
          if (action === 'power.switchOn' || action === 'power.switchOff') props.onFrame?.('powerRear', 'psu.ac')
        }}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          const { visible, handle } = handleAt(event.object, handles, screwPivots)
          if (!visible) return
          event.stopPropagation()
          const draggable = handle ? dragHandles.has(handle) || part.grips?.includes(handle) : bodyEnabled || (!part.fixed && !part.grips)
          canvas.style.setProperty('cursor', draggable ? 'grab' : handle && !toolHandles.has(handle) ? 'pointer' : '')
        }}
        onPointerOut={() => { canvas.style.removeProperty('cursor') }}
      >
        {part.id === 'rearFan' && props.airflowVisible && !pickedUp && <AirflowArrow />}
      </primitive>
      {hasPostEffects && <ModelPostEffects nodes={model.nodes} part={part.id} />}
      {outlet && part.tether && !pickedUp &&
        <PlugCable from={outlet} to={plugEnd} lengthMm={part.tether.lengthMm} diameterMm={part.tether.diameterMm} departureMm={departureMm} terminalMm={part.tether.terminalMm} guide={guide} via={via} />}
      {(part.fixed || build.placements[part.id]) && content.parts.map(plug => {
        if (plug.tether?.host !== part.id) return null
        const source = model.nodes.get(plug.tether.node)
        return source && <Fragment key={plug.id}>{createPortal(<primitive object={props.outlets.get(plug.id)!}>
          {!modelPlacement(content, build, plug.id) && <PartModel part={plug} {...props} onHostGrip={onHostGrip} />}
        </primitive>, source)}</Fragment>
      })}
      {part.id === 'bench' && content.parts.map(accessory => {
        const anchor = accessory.benchAnchor && model.nodes.get(accessory.benchAnchor)
        return anchor && <Fragment key={accessory.id}>{createPortal(<PartModel part={accessory} {...props} />, anchor)}</Fragment>
      })}
      {part.id === 'case' && <StandoffMarkers build={build} drag={props.drag} nodes={model.nodes} />}
      {arrows.map(({ stage, region }) => {
        const handle = (stage.tool && props.sockets.get(stage.tool.surface)) || model.nodes.get(stage.handle)
        return handle && <GestureArrow localGrip={part.gripPoints?.[stage.handle]} bodyGrip={part.bodyGrip && part.grips?.includes(stage.handle)} key={stage.id + ':' + (region ?? '')} stage={stage} region={region} handle={handle} />
      })}
      {content.slots.filter(slot => slot.host === part.id).map(slot => {
        const socket = model.nodes.get('SLOT_' + slot.id)
        return socket && <SlotContents key={slot.id} slot={slot} socket={socket} {...props} onHostGrip={onHostGrip} />
      })}
    </>
  )
  if (!outlet || !part.tether || modelPlacement(content, build, part.id)) return contents
  return <HangingPlug departureMm={departureMm} outlet={outlet} tether={part.tether} rotation={build.placements[part.tether.host]?.rotation ?? 0} via={via}>
    {contents}
  </HangingPlug>
}
