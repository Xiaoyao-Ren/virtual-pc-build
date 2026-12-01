import { useLayoutEffect, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3, type Camera, type Object3D } from 'three'
import { modelBounds, projectScreen, type DropModel } from './snap'
import { createBodyCuePicker } from './body-surface'
import { slotMarkerName } from './SlotMarker'
import { cueNodeKey, type StepCue } from './step-guidance'
import type { BuildState } from '../engine/types'

const radius = 22
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

function projectCue(point: Vector3, camera: Camera, rect: DOMRect) {
  const { width, height } = rect
  const projected = projectScreen(point, camera, rect)
  let x: number, y: number
  if (projected) {
    x = projected[0] - rect.left
    y = projected[1] - rect.top
    if (x >= 0 && x <= width && y >= 0 && y <= height) return { x, y }
  } else {
    // Points behind the eye project through a mirrored frustum. Use their camera
    // bearing, including a directly rearward point with no lateral component.
    const local = point.clone().applyMatrix4(camera.matrixWorldInverse)
    const dx = local.x, dy = -local.y || (dx ? 0 : 1)
    const scale = 1 / Math.max(Math.abs(dx) / width, Math.abs(dy) / height)
    x = width / 2 + dx * scale
    y = height / 2 + dy * scale
  }
  const edgeX = clamp(x, radius, width - radius), edgeY = clamp(y, radius, height - radius)
  return { x: edgeX, y: edgeY, angle: Math.atan2(y - edgeY, x - edgeX) }
}

type Layer = RefObject<HTMLDivElement | null>
export function CueLayer({ cues, layer }: { cues: StepCue[]; layer: Layer }) {
  return <div className="step-cues" ref={layer} aria-hidden="true">{cues.map(cue =>
    <div key={cue.role + cueNodeKey(cue.node)} data-role={cue.role} data-kind={cue.kind} data-slot={'slot' in cue.node ? cue.node.slot : undefined}
      data-part={'part' in cue.node ? cue.node.part : undefined} data-handle={'name' in cue.node ? cue.node.name : undefined} className="step-cue" hidden>
      <i className="cue-marker" /><i className="cue-leader" hidden />
    </div>)}</div>
}

function projectedMarker(cue: StepCue, node: Object3D, camera: Camera, rect: DOMRect, bodyCentre?: Vector3) {
  // Only measure the actual grip or slot marker. The part root can contain
  // other mounted parts, cables and overlays.
  const shape = 'slot' in cue.node ? node.children.find(child => child.name === slotMarkerName)
    : cue.node.name === 'PART_ROOT' ? undefined : node
  const bounds = shape && modelBounds(shape)
  const center = bodyCentre ?? (bounds && shape ? shape.localToWorld(bounds.center.clone()) : node.getWorldPosition(new Vector3()))
  const position = projectCue(center, camera, rect)
  let diameter = radius * 2
  if (position.angle === undefined && bounds && shape) {
    for (const corner of bounds.corners) {
      const screen = projectScreen(shape.localToWorld(corner.clone()), camera, rect)
      if (screen) diameter = Math.max(diameter, 2 * Math.hypot(screen[0] - rect.left - position.x, screen[1] - rect.top - position.y))
    }
  }
  return { ...position, diameter }
}

export function StepCues({ layer, cues, sockets, models, poseRevision, placements }: {
  layer: Layer; cues: StepCue[]; sockets: Map<string, Object3D>; models?: Map<string, DropModel>
  poseRevision?: RefObject<number>; placements?: BuildState['placements']
}) {
  const [pickBody] = useState(createBodyCuePicker)
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => { invalidate() }, [cues, placements, invalidate])
  useFrame(({ camera, gl, scene }) => {
    const root = layer.current
    if (!root) return
    const rect = gl.domElement.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const visible = cues.flatMap((cue, i) => {
      const element = root.children[i] as HTMLDivElement | undefined
      if (!element) return []
      const node = sockets.get(cueNodeKey(cue.node))
      element.hidden = !node
      if (!node) return []
      const marker = element.children[0] as HTMLElement
      const body = 'name' in cue.node && cue.node.name === 'PART_ROOT' ? models?.get(cue.node.part) : undefined
      const leader = element.children[1] as HTMLElement
      const centre = body && (scene ? pickBody(body, scene, camera, rect, poseRevision?.current ?? 0, invalidate, placements)
        : body.root.localToWorld(modelBounds(body.source).center.clone()))
      return [{ ...projectedMarker(cue, node, camera, rect, centre), marker, leader }]
    })
    for (const [i, cue] of visible.entries()) {
      const source = visible[0]
      let { x, y, diameter } = cue
      cue.leader.hidden = true
      if (i && Math.hypot(x - source.x, y - source.y) < (diameter + source.diameter) / 2 + 8) {
        // Keep the source centred. Put a compact destination ring beside it with
        // a line ending at the exact socket, including when the projections coincide.
        diameter = radius * 2
        const separation = (source.diameter + diameter) / 2 + 12
        const bearing = Math.atan2(y - source.y, x - source.x)
        for (let j = 0; j < 24; j++) {
          const turn = Math.ceil(j / 2) * (j % 2 ? 1 : -1) * Math.PI / 12
          const cx = clamp(source.x + separation * Math.cos(bearing + turn), radius + 3, rect.width - radius - 3)
          const cy = clamp(source.y + separation * Math.sin(bearing + turn), radius + 3, rect.height - radius - 3)
          if (Math.hypot(cx - source.x, cy - source.y) < separation - 1) continue
          const dx = cx - x, dy = cy - y
          Object.assign(cue.leader.style, { left: x + 'px', top: y + 'px', width: Math.max(0, Math.hypot(dx, dy) - radius) + 'px',
            transform: 'rotate(' + Math.atan2(dy, dx) + 'rad)' })
          cue.leader.hidden = false
          x = cx
          y = cy
          break
        }
      }
      Object.assign(cue.marker.style, { width: diameter + 'px', height: diameter + 'px', left: x + 'px', top: y + 'px' })
      cue.marker.classList.toggle('edge', cue.angle !== undefined)
      cue.marker.style.setProperty('--bearing', (cue.angle ?? 0) + 'rad')
    }
    // The CSS pulse does not request another WebGL frame.
  })
  return null
}
