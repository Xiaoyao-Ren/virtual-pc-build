import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useModel } from './model-cache'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Plane, Quaternion, Ray, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three'
import { useStore } from 'zustand'
import { dropRadius, findSnap, insideMatingFace, modelBounds, projectedDrop, projectScreen, type SlotPose } from './snap'
import type { InteractiveSceneProps } from './Workbench'
import { modelUrl } from './model-url'
import { dragPosition, dragThresholdPx, type DragSession } from './drag'
import { modelPlacement } from '../engine/poses'
import { isHdmiPort } from './bench-camera'
import { AirflowArrow } from './AirflowArrow'
import { instantiate } from './part-instance'
import { activeDepartureMm, activeRoute, type CableGuide } from './cable.ts'
import { HangingPlug, PlugCable } from './Cable.tsx'
import { evalCond } from '../engine/cond'
import { bindPose } from './pose-node'
import { createToolStroke } from './tool-stroke'
import type { BuildState, PartDef, Rotation, Transform } from '../engine/types'
import { playSound } from './sound'
import { createHintMessage } from './gesture-hint'
import { applyAction, assemblyLockReason, cableHeadAction, connectedTether } from '../engine/apply'

const up = new Vector3(0, 1, 0)
const yaw = new Quaternion()

function mountRotation(socket: Object3D | undefined, rotation: Rotation, result: Quaternion) {
  if (socket) socket.getWorldQuaternion(result)
  else result.identity()
  return result.multiply(yaw.setFromAxisAngle(up, MathUtils.degToRad(rotation)))
}

function pointerProjection(canvas: HTMLCanvasElement, camera: Camera) {
  const ray = new Raycaster(), ndc = new Vector2(), point = new Vector3()
  const plane = new Plane(), normal = new Vector3()
  function project(x: number, y: number, height: number, outside = false, face?: Object3D, frontOnly = false) {
    const rect = canvas.getBoundingClientRect()
    if (!outside && (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom)) return null
    ndc.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2)
    ray.setFromCamera(ndc, camera)
    if (face) {
      face.getWorldPosition(point)
      normal.copy(up).transformDirection(face.matrixWorld)
      if (frontOnly && normal.dot(ray.ray.direction) >= -1e-8) return null
      plane.setFromNormalAndCoplanarPoint(normal, point)
    } else plane.set(up, -height)
    return ray.ray.intersectPlane(plane, point)
  }
  // Query visible geometry only. The carried preview cannot occlude its own destination.
  function firstHit(scene: Object3D, carried: Object3D | null, far: number, ignore?: ReadonlySet<Object3D>) {
    const objects: Object3D[] = []
    function visit(node: Object3D) {
      if (!node.visible || node === carried) return
      if (!ignore?.has(node)) objects.push(node)
      node.children.forEach(visit)
    }
    visit(scene)
    ray.far = far
    const hit = ray.intersectObjects(objects, false)[0]?.object
    ray.far = Infinity
    return hit
  }
  const lastDeskRay = new Ray()
  let deskSession: DragSession | undefined, bare = false
  function overBareDesk(session: DragSession, scene: Object3D, carried: Object3D | null, x: number, y: number) {
    project(x, y, 0)
    // The world-space ray includes pointer, camera and viewport changes.
    if (session !== deskSession || !ray.ray.equals(lastDeskRay)) {
      deskSession = session
      lastDeskRay.copy(ray.ray)
      const hit = firstHit(scene, carried, Infinity)
      bare = !hit || hit.name === 'work-surface'
    }
    return bare
  }
  return { project, firstHit, overBareDesk, ray }
}

interface GhostProps extends Pick<InteractiveSceneProps, 'routes' | 'build'> {
  part: PartDef
  poses: Record<string, Transform>
  outlet?: Object3D
  via?: Object3D[]
  guide?: CableGuide
  rotation?: Rotation
  hanging?: PartDef[]
  carriedSourceRef?: RefObject<Object3D | null>
}

function Ghost(props: GhostProps) {
  const model = useModel(modelUrl(props.part.model))
  return model ? <LoadedGhost {...props} scene={model.scene} /> : null
}

function LoadedGhost({ scene, part, outlet, hanging, carriedSourceRef, poses, guide, rotation = 0, via, build, routes }: GhostProps & { scene: Group }) {
  useLayoutEffect(() => {
    if (carriedSourceRef) carriedSourceRef.current = scene
    return () => { if (carriedSourceRef) carriedSourceRef.current = null }
  }, [scene, carriedSourceRef])
  const { root, nodes } = useMemo(() => instantiate(scene), [scene])
  const bindings = useMemo(() => [...nodes].filter(([name]) => name.startsWith('PIVOT_'))
    .map(([name, node]) => ({ key: part.id + ':' + name, pivot: bindPose(node) })), [nodes, part.id])
  useLayoutEffect(() => {
    for (const { key, pivot } of bindings) if (poses[key]) pivot.setTarget(poses[key], true)
  }, [bindings, poses])
  // Evaluate a carried host's cable guides after it has left its socket.
  const carried = useMemo(() => {
    if (!build.placements[part.id]) return build
    const placements = { ...build.placements }
    delete placements[part.id]
    return { ...build, placements }
  }, [build, part.id])
  return <>
    <primitive object={root} dispose={null}>
      {part.id === 'rearFan' && <AirflowArrow />}
    </primitive>
    {part.tether && outlet && <PlugCable from={outlet} via={via} to={nodes.get('CABLE_plug.out') ?? root} lengthMm={part.tether.lengthMm} diameterMm={part.tether.diameterMm} departureMm={activeDepartureMm(part.tether, build)} terminalMm={part.tether.terminalMm} guide={guide} />}
    {hanging?.map(plug => {
      const source = nodes.get(plug.tether!.node)
      const via = activeRoute(plug.tether, carried, routes)
      return source && <Fragment key={plug.id}>{createPortal(
        <HangingPlug departureMm={activeDepartureMm(plug.tether, carried)} outlet={source} tether={plug.tether!} rotation={rotation} via={via}>
          <Ghost part={plug} outlet={source} poses={poses} via={via} build={carried} routes={routes} />
        </HangingPlug>, source)}</Fragment>
    })}
  </>
}

export function DragController({ drag, content, build, getBuild, sockets, routes, onAction, onFrame, rearFocus, poses, hint }: InteractiveSceneProps & { hint: RefObject<HTMLOutputElement | null> }) {
  const active = useStore(drag, state => state.active)
  const unplug = active && cableHeadAction(content, active.part.id, null)
  const locked = assemblyLockReason(content, build, unplug ?? undefined)
  const dragRotation = useStore(drag, state => state.rotation)
  const scene = useThree(state => state.scene)
  const camera = useThree(state => state.camera)
  const canvas = useThree(state => state.gl.domElement)
  const invalidate = useThree(state => state.invalidate)
  const message = useMemo(() => createHintMessage(() => hint.current, invalidate), [hint, invalidate])
  const ghost = useRef<Group>(null)
  const carriedSourceRef = useRef<Object3D>(null)
  const pointer = useRef({ x: 0, y: 0, maxTravel: 0 })
  const { project, firstHit, overBareDesk, ray } = useMemo(() => pointerProjection(canvas, camera), [canvas, camera])
  const world = useMemo(() => new Vector3(), [])
  const scratch = useMemo(() => ({ local: new Vector3(), constrained: new Vector3(), rotation: new Quaternion() }), [])
  const toolStroke = useMemo(() => createToolStroke(), [])
  const toolPosition = useRef<Vector3 | null>(null)
  const completedAt = useRef<{ x: number; y: number } | null>(null)
  const tool = useMemo(() => {
    const stages = content.gestures.filter(stage => stage.tool && stage.tool.part === active?.part.id)
    const eligible = stages.find(stage => evalCond(stage.when, build))
    if (eligible?.action) return { stage: eligible }
    const stage = eligible ?? stages[0]
    if (!stage) return
    const check = stage.action && applyAction(content, build, { type: 'do', action: stage.action })
    return { stage, blocked: check && !check.ok ? check.reason : stage.wrongHint }
  }, [active, build, content])
  // Captured DOM listeners and a pending port dwell read the latest committed scene.
  const latest = useRef({ build, getBuild, tool, onAction, onFrame, rearFocus })
  useLayoutEffect(() => {
    latest.current = { build, getBuild, tool, onAction, onFrame, rearFocus }
  }, [build, getBuild, tool, onAction, onFrame, rearFocus])
  // An edge grip stays under the pointer even when the destination socket is tilted.
  const projectOrigin = useMemo(() => {
    const offset = new Vector3()
    return (session: DragSession, x: number, y: number, height: number, orientation: Quaternion, outside = false) => {
      // The screw group slides across the vertical bulkhead in its head-on inspection view.
      if (session.part.id === 'rearFanScrews') return project(x, y, height, outside, sockets.get('case.rearFan.screws'))
      if (!session.grabOffset) return project(x, y, height, outside)
      offset.copy(session.grabOffset).applyQuaternion(orientation)
      return project(x, y, height + offset.y, outside)?.sub(offset) ?? null
    }
  }, [project, sockets])
  const pickSlot = useMemo(() => (session: DragSession, x: number, y: number, rotation: Rotation, radius: number) => {
    if (cableHeadAction(content, session.part.id, null)) {
      const rect = canvas.getBoundingClientRect()
      let nearest: SlotPose | null = null, distance = Infinity
      for (const slot of content.slots) {
        const face = slot.matingFace, socket = sockets.get(slot.id)
        const action = face && cableHeadAction(content, session.part.id, slot.id)
        if (!socket || !face || !action) continue
        const seat = socket.getWorldPosition(world)
        const center = projectScreen(seat, camera, rect)
        if (!center) continue
        const [cx, cy] = center
        const d = Math.hypot(x - cx, y - cy)
        if (d >= distance) continue
        if (radius === Infinity) {
          if (!project(x, y, 0, true, socket, true)) continue
        } else {
          const point = project(x, y, 0, false, socket, true)
          const exact = point && insideMatingFace(socket.worldToLocal(scratch.local.copy(point)), face) &&
            firstHit(scene, ghost.current, ray.ray.origin.distanceTo(point) + 1e-6) === socket
          if (!exact) {
            if (d > 36 || !project(cx, cy, 0, true, socket, true)) continue
            const host = drag.getState().models.get(slot.host)
            const blocker = firstHit(scene, ghost.current, ray.ray.origin.distanceTo(seat), host?.objects)
            if (blocker && blocker !== socket) continue
          }
        }
        const orientation = mountRotation(socket, 0, scratch.rotation)
        if (dragPosition(session, seat, orientation, scratch.constrained).distanceToSquared(seat) > 1e-16) continue
        nearest = { id: slot.id, kind: slot.kind, pos: seat.toArray() }
        distance = d
      }
      return nearest
    }
    const kinds = session.part.slotKinds
    const poses: SlotPose[] = content.slots.flatMap(slot => {
      const node = sockets.get(slot.id)
      if (!node || !kinds.includes(slot.kind)) return []
      const anchors = slot.snapOffsets ?? []
      return [node.getWorldPosition(world).toArray(), ...anchors.map(offset => node.localToWorld(world.fromArray(offset)).toArray())]
        .map(pos => ({ id: slot.id, kind: slot.kind, pos }))
    })
    if (!session.cable) {
      return findSnap(pose => projectOrigin(session, x, y, pose.pos[1], mountRotation(sockets.get(pose.id), rotation, scratch.rotation))
        ?.toArray() ?? null, poses, kinds, radius)
    }
    // Headers can be at different heights and orientations. Check the wire at
    // each seated pose before snap tolerance can pull it past its limit.
    return findSnap(pose => {
      const socket = sockets.get(pose.id)!
      const orientation = mountRotation(socket, rotation, scratch.rotation)
      socket.getWorldPosition(world)
      if (dragPosition(session, world, orientation, scratch.constrained).distanceToSquared(world) > 1e-16) return null
      const drop = project(x, y, pose.pos[1], radius === Infinity)
      return drop && dragPosition(session, drop, orientation, scratch.constrained).toArray()
    }, poses, kinds, radius)
  }, [content, sockets, world, scratch, project, projectOrigin, scene, firstHit, ray, canvas, camera, drag])

  // Preview and pointerup both sample the current camera, pointer and carried centre.
  const legalityRef = useRef<{ build: BuildState; session: DragSession; rotation: Rotation; checks: Map<string, boolean> } | null>(null)
  const sample = useCallback((active: DragSession, x: number, y: number, maxTravel: number, rotation: Rotation) => {
    camera.updateWorldMatrix(true, false)
    const { tool, getBuild, build } = latest.current
    const current = getBuild?.() ?? build
    const cache = legalityRef.current
    if (cache?.build !== current || cache.session !== active || cache.rotation !== rotation) {
      legalityRef.current = { build: current, session: active, rotation, checks: new Map() }
    }
    const checks = legalityRef.current!.checks
    function legal(id: string) {
      if (!checks.has(id)) {
        const action = cableHeadAction(content, active.part.id, id) ?? { type: 'place' as const, part: active.part.id, slot: id, rotation }
        checks.set(id, applyAction(content, current, action).ok)
      }
      return checks.get(id)!
    }
    const unplug = cableHeadAction(content, active.part.id, null)
    const slot = pickSlot(active, x, y, rotation, Infinity)
    const socket = slot ? sockets.get(slot.id) : active.from && sockets.get(active.from.slot)
    const surface = tool && sockets.get(tool.stage.tool!.surface)
    const seat = (surface || socket)?.getWorldPosition(world).y ?? 0
    const pickup = active.cable?.pickup
    const moved = maxTravel >= dragThresholdPx
    const pickupPose = moved ? undefined : pickup
    const carry = Math.max(seat, active.part.carryHeight ?? 0) + 0.005
    const height = pickup ? MathUtils.lerp(pickup.getWorldPosition(world).y, carry, Math.min(1, maxTravel / 40)) : carry
    const orientation = pickupPose ? pickupPose.getWorldQuaternion(scratch.rotation) : mountRotation(socket, rotation, scratch.rotation)
    // Until release the nose stays just outside the target panel.
    const externalPoint = unplug && socket && moved ? project(x, y, 0, true, socket, true)
      ?.addScaledVector(scratch.local.copy(up).applyQuaternion(orientation), .017) : undefined
    const point = pickupPose ? pickupPose.getWorldPosition(world) : externalPoint ??
      projectOrigin(active, x, y, height, orientation, !!active.cable || !!active.part.anchored)
    // Keep the carry pose independent of scratch vectors used for individual mating planes.
    const quaternion = orientation.clone()
    const position = point && dragPosition(active, point, quaternion, new Vector3())
    const part = active.part
    const minTravelPx = part.bodyGrip ? 40 : dragThresholdPx
    // Captured events still target the pickup element, even across the guide or tray.
    const hit = canvas.ownerDocument.elementFromPoint?.(x, y)
    let id: string | null
    if (active.from && maxTravel < minTravelPx) id = active.from.slot
    else if (!part.anchored && hit?.closest('.tray')) id = null
    else if (active.cable && !active.from && !moved) id = null
    else if (unplug || part.slotKinds.includes('panel2')) {
      id = pickSlot(active, x, y, rotation, dropRadius(part.slotKinds))?.id ?? null
    } else {
      const models = drag.getState().models
      const source = models.get(part.id)?.source ?? carriedSourceRef.current
      const center = source && position ? modelBounds(source).center.clone().applyQuaternion(quaternion).add(position) : null
      id = projectedDrop({
        camera, rect: canvas.getBoundingClientRect(), coveredByUi: hit !== undefined && hit !== canvas, models, sockets, slots: content.slots,
        session: active, pointer: [x, y], base: position, center, travelPx: maxTravel, minTravelPx, build: current, legal,
        overBareDesk: () => overBareDesk(active, scene, ghost.current, x, y),
        originFor: (anchor, node) => projectOrigin(active, x, y, anchor.y, mountRotation(node, rotation, scratch.rotation), !!active.cable),
        reachable: (seat, node) => (!active.cable && !active.hoses?.length) || dragPosition(active, seat, mountRotation(node, rotation, scratch.rotation),
          scratch.constrained).distanceToSquared(seat) <= 1e-16,
      })
    }
    return { position, quaternion, id, preview: id && legal(id) ? id : null }
  }, [drag, camera, canvas, content, pickSlot, project, projectOrigin, scratch, sockets, world, overBareDesk, scene])

  useFrame(() => {
    if (!active || active !== drag.getState().active) return
    if (assemblyLockReason(content, getBuild?.() ?? build, unplug ?? undefined)) {
      if (drag.getState().previewSlot) drag.setState({ previewSlot: null })
      return
    }
    const group = ghost.current
    const pose = drag.getState().livePose ?? group
    const { x, y, maxTravel } = pointer.current
    const rotation = drag.getState().rotation
    if (group && toolPosition.current) {
      group.visible = true
      group.position.copy(toolPosition.current)
      group.quaternion.identity()
      return
    }
    const result = sample(active, x, y, maxTravel, rotation)
    if (result.preview !== drag.getState().previewSlot) drag.setState({ previewSlot: result.preview })
    if (group) group.visible = !!result.position
    if (pose && result.position) {
      pose.quaternion.copy(result.quaternion)
      pose.position.copy(result.position)
    }
  }, active?.part.anchored ? -0.9 : -0.25) // Publish the board before its slot and pivots; move plug ghosts before cables.

  useEffect(() => {
    let inspect: ReturnType<typeof setTimeout> | undefined
    let approaching: string | undefined
    function stopInspection() {
      clearTimeout(inspect)
      approaching = undefined
    }
    function endIfLocked(session: DragSession, event: PointerEvent) {
      const { build, getBuild } = latest.current
      const current = getBuild?.() ?? build
      const reason = assemblyLockReason(content, current)
      if (!reason) return false
      const unplug = cableHeadAction(content, session.part.id, null)
      if (unplug && !assemblyLockReason(content, current, unplug)) return false
      message(reason, event)
      if (!session.committedToolStroke) playSound('deny')
      drag.getState().end()
      return true
    }
    function sampleTool(session: DragSession, event: PointerEvent) {
      const { tool, onAction } = latest.current
      if (!tool) return
      const { stage, blocked } = tool
      const { clientX: x, clientY: y } = event
      // A pointerup at the end of a successful stroke belongs to that stroke, even if React
      // has already advanced to the next diagonal (or finished the X).
      if (completedAt.current?.x === x && completedAt.current.y === y) return
      completedAt.current = null
      toolPosition.current = null
      const surface = sockets.get(stage.tool!.surface)
      const point = surface && project(x, y, surface.getWorldPosition(world).y)
      if (!point) {
        toolStroke.reset()
        message('')
        return
      }
      if (blocked) {
        if (!session.committedToolStroke && event.type === 'pointerup') playSound('deny')
        message(session.committedToolStroke ? '' : blocked, event)
        return
      }
      const sample = toolStroke.sample(stage, surface, point, [x, y], camera, canvas)
      toolPosition.current = sample.position ?? null
      if (sample.complete && stage.action) {
        toolStroke.reset()
        const action = { type: 'do' as const, action: stage.action }
        const result = session.committedToolStroke ? onAction(action, 'success-only') : onAction(action)
        if (result.ok) {
          session.committedToolStroke = true
          completedAt.current = { x, y }
        }
        message(result.ok ? '' : result.reason, event)
      } else {
        if (session.committedToolStroke && event.type === 'pointerup') message('')
        else message(sample.hint ?? (event.type === 'pointerup' ? stage.wrongHint : ''), event)
      }
    }
    function updatePointer(session: DragSession, event: PointerEvent) {
      const sample = pointer.current
      sample.x = event.clientX
      sample.y = event.clientY
      sample.maxTravel = Math.max(sample.maxTravel, Math.hypot(sample.x - session.startX, sample.y - session.startY))
    }
    function move(event: PointerEvent) {
      const session = drag.getState().active
      if (session && event.pointerId === session.pointerId) {
        if (endIfLocked(session, event)) return
        updatePointer(session, event)
        sampleTool(session, event)
        // Pause over a video port in the overview to inspect its small mouth.
        if (session.part.id === 'hdmiPlug' && latest.current.rearFocus === 'outputs' && latest.current.onFrame) {
          const candidate = pickSlot(session, event.clientX, event.clientY, 0, Infinity)
          const socket = candidate && sockets.get(candidate.id)
          const point = socket && project(event.clientX, event.clientY, 0, false, socket, true)
          const id = point && socket.worldToLocal(scratch.local.copy(point)).length() < .024 ? candidate?.id : undefined
          if (approaching !== id) {
            stopInspection()
            approaching = id
            if (isHdmiPort(id)) inspect = setTimeout(() => {
              approaching = undefined
              if (drag.getState().active === session && latest.current.rearFocus === 'outputs') {
                latest.current.onFrame?.('powerRear', id)
              }
            }, 450)
          }
        }
        invalidate()
      }
    }
    function release(event: PointerEvent) {
      const { active: session, rotation, end } = drag.getState()
      if (!session || event.pointerId !== session.pointerId) return
      const { tool, onAction, onFrame } = latest.current
      if (endIfLocked(session, event)) return
      if (tool) {
        sampleTool(session, event)
        end()
        return
      }
      stopInspection()
      updatePointer(session, event)
      const part = session.part
      const { id } = sample(session, event.clientX, event.clientY, pointer.current.maxTravel, rotation)
      end()
      const current = latest.current.getBuild?.() ?? latest.current.build
      const unplug = cableHeadAction(content, part.id, null)
      if (unplug) {
        if (modelPlacement(content, current, part.id)?.slot !== session.from?.slot || id === (session.from?.slot ?? null)) return
        const operation = id ? cableHeadAction(content, part.id, id) : unplug
        if (!operation) return
        const result = onAction(operation)
        if (!result.ok) message(result.reason, event)
        else if (id === 'psu.ac' || isHdmiPort(id)) onFrame?.('powerRear', id)
        return
      }
      if (id) {
        if (id !== session.from?.slot || rotation !== session.from.rotation) {
          onAction({ type: 'place', part: part.id, slot: id, rotation })
        }
      } else if (session.from && !part.anchored) onAction({ type: 'remove', part: part.id })
    }
    function cancel(event: PointerEvent) {
      if (event.pointerId === drag.getState().active?.pointerId) {
        if (latest.current.tool) message('')
        drag.getState().end()
      }
    }
    function rotate(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'r' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) drag.getState().rotate()
    }
    const unsubscribe = drag.subscribe(({ active, rotation }, previous) => {
      if (active !== previous.active) {
        stopInspection()
        if (active) message('')
        completedAt.current = null
        toolStroke.reset()
        toolPosition.current = null
      }
      if (active && active !== previous.active) pointer.current = { x: active.startX, y: active.startY, maxTravel: 0 }
      if (active !== previous.active || (active && rotation !== previous.rotation)) invalidate()
    })
    const blur = () => drag.getState().end()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('lostpointercapture', cancel)
    window.addEventListener('blur', blur)
    window.addEventListener('keydown', rotate)
    return () => {
      stopInspection()
      unsubscribe()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('lostpointercapture', cancel)
      window.removeEventListener('blur', blur)
      window.removeEventListener('keydown', rotate)
    }
  }, [drag, content, message, pickSlot, sample, invalidate, toolStroke, sockets, project, world, scratch, camera, canvas])

  return active && !locked && !active.part.anchored && !connectedTether(content, build, active.part.id) && <group ref={ghost} visible={false}>
    <Ghost part={active.part} carriedSourceRef={carriedSourceRef} rotation={dragRotation} poses={poses} guide={active.cable?.guide} outlet={active.cable?.outlet}
      via={active.cable?.via} build={build} routes={routes}
      hanging={content.parts.filter(plug => plug.tether?.host === active.part.id)} />
  </group>
}
