import { MathUtils, type Object3D, type PerspectiveCamera, Spherical, Vector3 } from 'three'
import { inCaseAzimuth, inCasePolar } from '../content/am5/shots'
import { caseModel } from '../content/am5/case'
import { frontPanelReady } from '../content/am5/frontpanel'
import { psuLocked } from '../content/am5/psu'
import { nextStep } from '../engine/guide'
import { cueNodeKey, stepGuidance } from './step-guidance'
import { evalCond } from '../engine/cond'
import type { BuildState, Content, FramingKind, PartDef, StepDef, StepShot, Vec3 } from '../engine/types'

export type { FramingKind } from '../engine/types'
export interface Framing {
  target: Vec3
  fov: number
  distance: number
  // Radians relative to the default board orbit.
  azimuthOffset?: number
  polarOffset?: number
  // An inspection view can align the live controls even after a user pan or orbit.
  alignment?: { polar: number; azimuth: number }
}

const psuCableHeads = ['epsPsu', 'epsPsu2', 'atx24Psu', 'atx10', 'pciePsu', 'pciePsu2']
const psuCableSteps = ['s.epsPsu', 's.epsPsu2', 's.atx24Psu', 's.pciePsu', 's.pciePsu2']
const caseCarryParts = ['rearFan', 'motherboard', 'glassPanel', 'psu', 'psuBracket', ...psuCableHeads]

export function cableDetail(content: Content, build: BuildState, guide: ReturnType<typeof stepGuidance>) {
  const source = guide.cues.find(cue => cue.role === 'source')?.node
  const target = guide.cues.find(cue => cue.role === 'target')?.node
  if (!source || !('part' in source) || !target || !('slot' in target)) return
  const part = content.parts.find(p => p.id === source.part)
  if (!part?.tether || !part.slotKinds.length) return
  const branch = part.id === 'atx10' && build.placements.psu?.slot === 'bench.psuDesk'
  if (!branch && (build.placements.motherboard?.slot !== 'case.tray' || target.slot.startsWith('psu.'))) return
  return { part: part.id, source: cueNodeKey(source), target: target.slot }
}

export function dragCloseUp(build: BuildState, draggedPart?: PartDef): FramingKind | undefined {
  if (draggedPart?.id === 'acPlug' || draggedPart?.id === 'hdmiPlug') return 'powerRear'
  if (draggedPart?.id === 'rearFanScrews') return 'rear'
  if ((draggedPart?.id === 'fpPwr' || draggedPart?.id === 'fpPled') && evalCond(frontPanelReady, build)) return 'panel'
  if (draggedPart && (caseCarryParts.includes(draggedPart.id) || draggedPart.kind === 'standoff')) return 'case'
}

export function chooseFraming({ draggedPart, step, build, content, manual, detail }: {
  draggedPart?: PartDef; step?: StepDef | null; build: BuildState; content: Content; manual?: FramingKind
  detail?: ReturnType<typeof cableDetail> | null
}): FramingKind {
  const removing = step?.solution[0]
  if (removing?.type === 'remove' && step?.framing && removing.part === draggedPart?.id && !manual) return step.framing
  const cable = detail === undefined && step ? cableDetail(content, build, stepGuidance(content, build, step)) : detail
  const closeUp = dragCloseUp(build, draggedPart)
  if (closeUp && !(cable?.part === 'atx10' && draggedPart?.id === cable.part && !manual)) return closeUp
  if (step && manual) return manual
  if (step && cable && (!draggedPart || draggedPart.id === cable.part)) return 'detail'
  if (draggedPart?.id === 'rearFanPlug') return 'board'
  if (manual) return manual
  if (step?.firstBoot && build.flags['power.on']) return 'power'
  if (step?.framing) return step.framing
  if (!draggedPart && content.power && !step) {
    const pending = nextStep(content, build)
    if (build.flags['power.ac'] || !pending || pending.framing?.startsWith('power')) return 'power'
  }
  const parked = content.parts.some(part => build.placements[part.id]?.slot === 'mb.cooler.towerDesk')
  return parked && build.placements.motherboard?.slot !== 'desk.board' ? 'case' : 'board'
}

export function viewingRearFanMount({ draggedPart, step, manual }: { draggedPart?: PartDef; step?: StepDef | null; manual?: FramingKind }) {
  if (draggedPart) return draggedPart.id === 'rearFan'
  const first = step?.solution[0]
  return !manual && step?.framing === 'case' && (step.id === 's.rearFan' || first?.type === 'remove' && first.part === 'rearFan')
}

export type PsuWorkArea = 'desk' | 'bay' | 'deskSockets' | 'baySockets'

// The AC face points in opposite directions on the desk and at the bay.
export function psuWorkArea({ build, step, draggedPart }: { build: BuildState; step?: StepDef | null; draggedPart?: PartDef }): PsuWorkArea | undefined {
  if (draggedPart ? psuCableHeads.includes(draggedPart.id) : step && psuCableSteps.includes(step.id)) {
    if (build.placements.psu?.slot === 'bench.psuDesk') return 'deskSockets'
    return build.flags['case.psu.inserted'] ? 'bay' : 'baySockets'
  }
  if (draggedPart) {
    if (!['psu', 'psuBracket', 'psuScrews'].includes(draggedPart.id)) return
  } else if (step) {
    if (!step.id.startsWith('s.psu')) return
  } else {
    const openCase = build.placements.motherboard?.slot === 'desk.board' && build.placements.glassPanel?.slot === 'bench.glassDesk'
    if (!openCase || evalCond(psuLocked, build)) return
  }
  return build.placements.psuBracket?.slot === 'case.psuBracket' || build.placements.psu?.slot === 'case.psu' ? 'bay' : 'desk'
}

export const benchCamera = { position: [0.19, 0.26, 0.145] as Vec3, fov: 39, near: 0.002, far: 5 }
export const MAX_POLAR = Math.PI * 0.48
const PANEL_POLAR = .0001
const PANEL_CENTER_IN_BOARD = new Vector3(.109, .00405, .1475)

export function towerFraming(parts: readonly PartDef[], placements: BuildState['placements'], draggedId?: string) {
  return parts.some(part => part.wideFraming && (part.id === draggedId || !!placements[part.id]))
}

export function benchFov(towerOut: boolean) {
  return towerOut ? 55 : benchCamera.fov
}

const isNarrow = (width: number, height: number) => width <= 640 || width < height * 1.1

export function initialOrbitTarget(width: number, height: number): Vec3 {
  return isNarrow(width, height) ? [0.05, 0, -0.075] : [0.01, 0, -0.04]
}

export function benchTarget(width: number, height: number, towerOut = false): Vec3 {
  const narrow = isNarrow(width, height)
  if (towerOut) return narrow ? [0.015, 0.15, -0.04] : [-0.02, 0.065, -0.125]
  if (!narrow) return initialOrbitTarget(width, height)
  // Centre the socket holes and the parked M.2 cover together. On tall screens
  // move back along the initial sightline to leave room for a full turn circle.
  const back = Math.max(0, 0.68 * height / Math.max(width, 1) - 1)
  const sightline = new Vector3(...benchCamera.position).sub(new Vector3(...initialOrbitTarget(width, height)))
  return new Vector3(0.025, 0, -0.074).addScaledVector(sightline, back).toArray()
}

export function benchZoom(height: number) {
  // Keep short phone canvases above the 24 CSS px minimum for a usable projected stroke.
  return Math.max(1, 426 / Math.max(1, height))
}

type HdmiPort = 'gpu.dp1' | 'gpu.dp2' | 'gpu.dp3' | 'gpu.dp4' | 'mb.dp' | 'gpu.hdmi' | 'gpu.hdmi2' | 'mb.hdmi'
export type HdmiTarget = HdmiPort | 'outputs'
export type RearFocus = 'psu.ac' | HdmiTarget | 'acPlug' | 'hdmiPlug'

export function isHdmiPort(id?: string | null): id is HdmiPort {
  return ['gpu.dp1', 'gpu.dp2', 'gpu.dp3', 'gpu.dp4', 'mb.dp'].includes(id ?? '') || id === 'gpu.hdmi' || id === 'gpu.hdmi2' || id === 'mb.hdmi'
}

interface PowerView { focus?: RearFocus; subject?: Vec3; azimuth?: number }

const subject = new Vector3(), direction = new Vector3()

export function powerView(kind: FramingKind, focus: RearFocus, nodes: Map<string, Object3D>): PowerView {
  const key = kind === 'powerTop' ? 'button' : kind === 'powerScreen' ? 'screen' : focus
  if (kind !== 'powerRear' && kind !== 'powerTop' && kind !== 'powerScreen') return {}
  const node = nodes.get(key)
  if (key === 'outputs') {
    const gpuPort = nodes.has('gpu.dp1') ? 'gpu.dp1' : 'gpu.hdmi'
    const boardPort = nodes.has('mb.dp') ? 'mb.dp' : 'mb.hdmi'
    const gpu = nodes.get(gpuPort), board = nodes.get(boardPort)
    if (board && gpu) return { focus, subject: board.getWorldPosition(subject).lerp(gpu.getWorldPosition(direction), .5).toArray() }
    return powerView(kind, gpu ? gpuPort : boardPort, nodes)
  }
  if (!node) return { focus }
  const point = node.getWorldPosition(subject)
  if (key === 'psu.ac') {
    // Midpoint of the inlet and adjacent rocker, in the PSU's own flipped frame.
    node.localToWorld(point.set(-.0125, 0, -.0045))
    const normal = direction.set(0, 1, 0).transformDirection(node.matrixWorld)
    return { focus, subject: point.toArray(), azimuth: Math.atan2(normal.x, normal.z) }
  }
  return { focus, subject: point.toArray() }
}

export function stepShot(build: BuildState, step?: StepDef | null, part?: PartDef, content?: Content) {
  if (!step?.shot || (step.shot.when && !evalCond(step.shot.when, build))) return
  if (!part || step.solution.some(action => action.type === 'do'
    ? content?.actions.find(def => def.id === action.action)?.cableHead?.part === part.id
    : action.part === part.id)) return step.shot
}

export function resolveShot(shot: StepShot | undefined, anchor?: Object3D, second?: Object3D) {
  if (!shot || !anchor || (shot.secondAnchor && !second)) return
  const target = anchor.localToWorld(new Vector3(...shot.offset))
  if (second) target.lerp(second.getWorldPosition(new Vector3()), .5)
  return { ...shot, target: target.toArray() }
}

const casePoint = (x: number, y: number, z: number): Vec3 =>
  new Vector3(...caseModel.position).add(new Vector3(x, y, z)).toArray()

export function frameFor(kind: FramingKind, width: number, height: number, ctx: PowerView & {
  detail?: [Vector3, Vector3]; detailPart?: string; shot?: ReturnType<typeof resolveShot>; carrying?: string; boardOrigin: Vec3; towerOut: boolean; boardInCase: boolean; glassMounted?: boolean; psuArea?: PsuWorkArea; rearFanMount?: boolean
}): Framing {
  const offset = new Vector3(...benchCamera.position).sub(new Vector3(...initialOrbitTarget(width, height)))
  const orbit = new Spherical().setFromVector3(offset)
  const shot = (target: Vec3, span: number, polar: number, azimuth: number, fov = 32): Framing => ({
    target, fov, alignment: { polar, azimuth },
    distance: span * Math.max(1, height / Math.max(width, 1)) * benchZoom(height) / (2 * Math.tan(MathUtils.degToRad(fov / 2))),
  })
  if (kind === 'detail' && ctx.detail && !(ctx.shot?.kind === 'detail' && ctx.shot.lens)) {
    const [source, target] = ctx.detail
    const middle = source.clone().lerp(target, .5).toArray()
    if (ctx.detailPart === 'atx10') return shot(middle, Math.max(.10, source.distanceTo(target) * 1.6), MathUtils.degToRad(55), MathUtils.degToRad(275))
    // Keep the adjacent 20-mm-pitch EPS sockets individually reachable on a phone.
    const minimumSpan = ctx.detailPart === 'epsCpu2' ? .096 : .16
    const span = Math.max(source.distanceTo(target) * 1.6, minimumSpan)
    // A 60° horizontal shot clears the case rim. Fit the same span on a tall
    // canvas by dollying back once the vertical lens reaches its portrait limit.
    const aspectScale = Math.max(1, height / Math.max(width, 1)) * benchZoom(height)
    // The EPS head hangs directly below the folded rear rail. At 390 × 844
    // its centre is occluded up to 84°, but is reachable at 85°.
    const limit = (ctx.detailPart === 'epsCpu' || ctx.detailPart === 'epsCpu2') ? 85 : 75
    const fov = Math.min(limit, MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 6) * aspectScale)))
    const panel = ctx.detailPart === 'fpPwr' || ctx.detailPart === 'fpPled'
    return shot(middle, span, panel ? PANEL_POLAR : inCasePolar, inCaseAzimuth, fov)
  }
  const work = ctx.shot?.kind === kind && (!ctx.shot.narrow || width <= 640) ? ctx.shot : undefined
  if (work?.lens) {
    const { span, minHorizontalSpan = 0, polar, azimuth, distance } = work.lens
    const fit = Math.max(span, minHorizontalSpan * Math.min(1, height / width))
    // A fixed eye point preserves clearance past the cooler across canvas sizes.
    const fov = distance ? MathUtils.radToDeg(2 * Math.atan(fit * Math.max(1, height / width) * benchZoom(height) / (2 * distance))) : work.lens.fov
    return shot(work.target, fit, polar, azimuth, fov)
  }
  if (kind === 'power') return shot(casePoint(.135, .1502, -.055), 1.28, 1.06, -2.12, 44)
  if (kind === 'powerScreen') return shot(ctx.subject ?? [.29, .30, -.38], .53, MAX_POLAR, MathUtils.degToRad(-112))
  if (kind === 'powerTop') return shot(ctx.subject ?? casePoint(.181, .1722, -.223), .105, 1.40, Math.PI)
  if (kind === 'powerRear') {
    const loose = ctx.focus === 'acPlug' || ctx.focus === 'hdmiPlug'
    const hdmi = isHdmiPort(ctx.focus)
    const span = ctx.focus === 'outputs' ? .215 : hdmi ? .045 : loose ? .077 : .084
    return shot(ctx.subject ?? casePoint(-.218, .0702, .17), span, loose ? .66 : MAX_POLAR, ctx.azimuth ?? -Math.PI / 2)
  }
  if (kind === 'panel') {
    // Look between the 2.54 mm pins with the same screen orientation as the loose heads.
    const target = new Vector3(...ctx.boardOrigin).add(PANEL_CENTER_IN_BOARD)
    const fov = 24
    const span = Math.max(.024, .029 * height / Math.max(width, 1))
    return { target: target.toArray(), fov,
      distance: span * benchZoom(height) / (2 * Math.tan(MathUtils.degToRad(fov / 2))),
      alignment: { polar: PANEL_POLAR, azimuth: inCaseAzimuth } }
  }
  if (kind === 'rear' || (kind === 'case' && ctx.rearFanMount)) {
    // Aim at the inner grille from above the open side and from the front (+X).
    // The exterior screw view looks in from behind the case (−X).
    const inside = kind === 'case'
    const target = new Vector3(...caseModel.position).add(new Vector3(-.20305, .145, -.112))
    const fov = 34
    const span = (inside ? .30 : .18) * Math.max(1, height / Math.max(width, 1))
    return { target: target.toArray(), fov,
      distance: .018 + span * benchZoom(height) / (2 * Math.tan(MathUtils.degToRad(fov / 2))),
      alignment: inside ? { polar: MathUtils.degToRad(42), azimuth: MathUtils.degToRad(112) }
        : { polar: MAX_POLAR, azimuth: -Math.PI / 2 } }
  }
  if (kind === 'case') {
    // Extents about the overview target, including the rear-left case, desk board
    // and parked glass. Fit the horizontal span on phones and the vertical span on desktops.
    const fov = 44
    const halfSpan = Math.max(.60, .65 * height / Math.max(width, 1))
    const distance = .45 + halfSpan * benchZoom(height) / Math.tan(MathUtils.degToRad(fov / 2))
    if (ctx.psuArea === 'deskSockets' || ctx.psuArea === 'baySockets') {
      const desk = ctx.psuArea === 'deskSockets'
      if (desk && ctx.subject) return shot(ctx.subject, .07, MathUtils.degToRad(55), MathUtils.degToRad(275))
      // Face the modular panel. At the rear staging position look across the gap beside the case.
      const span = Math.max(.14, .15 * height / Math.max(width, 1))
      return { target: desk ? [-.80, .045, .12] : casePoint(-.235, .1002, .175), fov,
        distance: .16 + span * benchZoom(height) / Math.tan(MathUtils.degToRad(fov / 2)),
        alignment: { polar: MathUtils.degToRad(desk ? 55 : 45), azimuth: MathUtils.degToRad(desk ? 275 : 15) } }
    }
    if (ctx.psuArea) {
      const bay = ctx.psuArea === 'bay'
      return { target: bay ? casePoint(.045, .0652, .24) : casePoint(-.065, .0652, .305), fov, distance,
        polarOffset: MathUtils.degToRad(bay ? 50 : 16) - orbit.phi,
        azimuthOffset: MathUtils.degToRad(bay ? 245 : 110) - orbit.theta }
    }
    if (ctx.glassMounted && ctx.boardInCase && !ctx.carrying) {
      // Face the captive heads at the rear edge so clockwise screen motion tightens them.
      return shot(casePoint(-.015, .1502, .005), .84, MathUtils.degToRad(45), MathUtils.degToRad(-80), fov)
    }
    const openTray = ctx.boardInCase
    return { target: casePoint(openTray ? .015 : .165, .0652, .24), fov, distance,
      polarOffset: MathUtils.degToRad(openTray ? 15 : 20) - orbit.phi,
      azimuthOffset: (openTray ? inCaseAzimuth : MathUtils.degToRad(110)) - orbit.theta }
  }
  if (ctx.boardInCase) {
    const fov = benchFov(ctx.towerOut)
    // Include the rear captive screws above the tray and the flipped M.2 cover on the desk.
    const target = new Vector3(...ctx.boardOrigin).add(new Vector3(.015, .04, -.015))
    const halfSpan = Math.max(.32, .47 * height / Math.max(width, 1))
    const distance = .15 + halfSpan * benchZoom(height) / Math.tan(MathUtils.degToRad(fov / 2))
    return { target: target.toArray(), fov, polarOffset: inCasePolar - orbit.phi,
      azimuthOffset: inCaseAzimuth - orbit.theta,
      distance }
  }
  const includeTower = ctx.towerOut
  const target = new Vector3(...benchTarget(width, height, includeTower)).add(new Vector3(...(work?.target ?? ctx.boardOrigin)))
  return { target: target.toArray(), fov: benchFov(includeTower), distance: offset.length() }
}

// The nominal target tracks only the framing contribution. Pan, dolly and orbit
// remain on the live controls, including input received during a transition.
export function createFramingMotion(camera: PerspectiveCamera, orbitTarget: Vector3) {
  const nominal = orbitTarget.clone()
  const displacement = new Vector3(), destination = new Vector3()
  let start: number | null = null
  let durationMs: number
  let fromFov = camera.fov, toFov = camera.fov, previous = 0
  const sightline = new Vector3(), orbit = new Spherical()
  let fromDistance = 0, toDistance = 0
  let nominalPolar = 0, polarDelta = 0, nominalAzimuth = 0, azimuthDelta = 0

  const shortest = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians))
  const epsilon = 1e-9
  const pole = .0002
  let paused = false
  const near = (a?: number, b?: number) => a === b || (a !== undefined && b !== undefined && Math.abs(a - b) < epsilon)
  let request: { fov: number; distance?: number; polar: number; azimuth: number; aligned: boolean } | undefined
  const requestedTarget = new Vector3()
  const right = new Vector3()
  function liveOrbit() {
    orbit.setFromVector3(sightline)
    if (orbit.phi < pole) {
      // At the pole the horizontal position can be roundoff. The camera's right
      // axis still gives its displayed roll, including the user's last orbit.
      right.set(1, 0, 0).applyQuaternion(camera.quaternion)
      orbit.theta = Math.atan2(-right.z, right.x)
    }
  }

  return {
    pause() { paused = true },
    retarget(target: Vec3, fov: number, now: number, distance?: number, polarOffset = 0, azimuthOffset = 0, alignment?: Framing['alignment']) {
      const polar = alignment?.polar ?? polarOffset, azimuth = alignment?.azimuth ?? azimuthOffset
      const sameAngles = request && request.aligned === !!alignment && near(request.polar, polar) && near(shortest(request.azimuth - azimuth), 0)
      if (request && !paused && sameAngles && near(request.fov, fov) && near(request.distance, distance) &&
          requestedTarget.distanceToSquared(sightline.fromArray(target)) < epsilon ** 2) return
      paused = false
      requestedTarget.fromArray(target)
      destination.copy(requestedTarget)
      request = { fov, distance, polar, azimuth, aligned: !!alignment }
      displacement.subVectors(destination, nominal)
      fromFov = camera.fov
      toFov = fov
      fromDistance = camera.position.distanceTo(orbitTarget)
      toDistance = distance ?? fromDistance
      const remaining = start === null ? 0 : 1 - previous
      const sameDirection = alignment && sameAngles
      if (sameDirection) {
        polarDelta *= remaining
        azimuthDelta *= remaining
      } else {
        polarDelta = polarOffset - nominalPolar
        azimuthDelta = azimuthOffset - nominalAzimuth
      }
      if (alignment) {
        // Subtract the user's pan/orbit only for this shot. Accumulating that
        // displacement in nominal space restores it on the next ordinary frame.
        displacement.subVectors(destination, orbitTarget)
        destination.addVectors(nominal, displacement)
        if (!sameDirection) {
          sightline.subVectors(camera.position, orbitTarget)
          liveOrbit()
          polarDelta = alignment.polar - orbit.phi
          azimuthDelta = alignment.polar < pole && orbit.phi < pole ? 0 : alignment.azimuth - orbit.theta
        }
      }
      azimuthDelta = shortest(azimuthDelta)
      if (Math.abs(azimuthDelta) < epsilon) azimuthDelta = 0
      if (Math.abs(polarDelta) < epsilon) polarDelta = 0
      const angleDegrees = MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(Math.cos(azimuthDelta / 2) * Math.cos(polarDelta / 2)))))
      durationMs = MathUtils.clamp(3 * angleDegrees, 250, 700)
      previous = 0
      start = displacement.lengthSq() < epsilon ** 2 && Math.abs(fromFov - toFov) < epsilon && Math.abs(fromDistance - toDistance) < epsilon && polarDelta === 0 && azimuthDelta === 0 ? null : now
    },
    // Return true only if the demand loop needs a subsequent frame.
    advance(now: number) {
      if (paused || start === null) return false
      const t = MathUtils.clamp((now - start) / durationMs, 0, 1)
      const eased = t * t * (3 - 2 * t)
      const step = eased - previous
      orbitTarget.addScaledVector(displacement, step)
      camera.position.addScaledVector(displacement, step)
      nominal.addScaledVector(displacement, step)
      if (step && (toDistance !== fromDistance || polarDelta || azimuthDelta)) {
        sightline.subVectors(camera.position, orbitTarget)
        if (polarDelta || azimuthDelta) {
          liveOrbit()
          orbit.theta += azimuthDelta * step
          nominalAzimuth += azimuthDelta * step
          const previousPhi = orbit.phi
          // Downward-facing sockets on an upright case have an authored low eye point.
          const limit = Math.max(MAX_POLAR, request?.aligned ? request.polar : 0, previousPhi)
          orbit.phi = MathUtils.clamp(previousPhi + polarDelta * step, 1e-6, limit)
          nominalPolar += orbit.phi - previousPhi
          sightline.setFromSpherical(orbit)
        }
        // A wheel zoom during the transition remains a factor of the eased distance.
        const lastRadius = MathUtils.lerp(fromDistance, toDistance, previous)
        if (toDistance !== fromDistance && lastRadius > 0) {
          sightline.multiplyScalar(MathUtils.lerp(fromDistance, toDistance, eased) / lastRadius)
        }
        camera.position.copy(orbitTarget).add(sightline)
        if (polarDelta || azimuthDelta) camera.lookAt(orbitTarget)
      }
      previous = eased
      camera.fov = MathUtils.lerp(fromFov, toFov, eased)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      if (t === 1) {
        nominal.copy(destination)
        start = null
      }
      return start !== null
    },
  }
}
