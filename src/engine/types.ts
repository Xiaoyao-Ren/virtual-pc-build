export type PartId = string
export type SlotId = string
export type FlagId = string
export type StepId = string
export type FramingKind = 'board' | 'case' | 'detail' | 'panel' | 'rear' | 'power' | 'powerRear' | 'powerTop' | 'powerScreen'
export type ActionId = string
export type Rotation = 0 | 90 | 180 | 270

export type Cond =
  | { placed: PartId; in?: SlotId | SlotId[]; rotation?: Rotation }
  | { occupied: SlotId }
  | { flag: FlagId; is: boolean }
  | { not: Cond }
  | { all: Cond[] }
  | { any: Cond[] }

export type Certainty = 'confirmed' | 'hint'

export interface SourceRef {
  id: string
  note?: string
}

export interface SourceDef {
  id: string
  title: string
  url: string
  accessed: string
}

export interface PartDef {
  id: PartId
  kind: string
  name: string
  model: string
  slotKinds: string[]
  rotations?: Rotation[]
  autoAlign?: boolean
  wideFraming?: boolean
  benchAnchor?: string // Fixed accessory mounted on a named bench datum.
  fixed?: boolean
  anchored?: boolean
  bodyGrip?: true
  gripPoints?: Record<string, Vec3> // Local points on exposed handle material.
  grips?: string[]
  home?: SlotId
  position?: Vec3 // World coordinates for a fixed root part.
  carryHeight?: number
  tether?: {
    unplugArrowDistance?: number
    approaches?: Record<SlotId, Vec3>
    missingHostReason?: string
    host: PartId
    node: string
    lengthMm: number
    diameterMm?: number
    terminalMm?: number // Straight flexible section leaving the free plug’s wire entry along its local +Y.
    departureMm?: number // Straight approach out of the fixed boot along its local +Y.
    departureOverride?: { when: Cond; mm: number }
    route?: { part: PartId; node: string; when: Cond }[]
    routeRest?: Vec3 // Default offset in the final route node's axes.
    tipBelowOriginMm?: number // Projecting nose below a loose plug's seating datum.
    // The fan's outlet has separate calibrated clearances for its two mounting rotations.
    restOffsets?: Partial<Record<string, Vec3 | Partial<Record<Rotation, Vec3>>>>
  }
}

export interface Blocker {
  guideSteps?: { when: Cond; step: StepId }[]
  when: Cond
  reason: string
  certainty?: Certainty
  sources: SourceRef[]
}

export interface SlotDef {
  id: SlotId
  kind: string
  host: PartId
  requires?: Cond
  blockedReason?: string
  invariant?: Cond // Checked after actions and when restoring a build.
  invariantWhen?: 'occupied' | 'always' // Defaults to occupied.
  invariantReason?: string
  validRotation?: Rotation
  rotationReason?: string
  removeRequires?: Cond
  removeBlockedReason?: string
  wrongPartReason?: string
  setOnPlace?: Record<FlagId, boolean>
  acceptsPart?: PartId | PartId[]
  matingFace?: [number, number] // Pickable aperture width and height in socket-local X/Z, metres.
  dropZone?: { parts: PartId[] } | 'desk'
  snapOffsets?: Vec3[]
  // Footprint drawn instead of the snap rings, in socket axes, with dimensions in metres. The default plane is XZ.
  marker?: { center: Vec3; size: [number, number]; plane?: 'xz' | 'xy' }
  cableApproach?: Vec3 // Last cable control point relative to the seated plug end, in socket axes.
  blockers?: Blocker[]
  removeBlockers?: Blocker[]
  setOnVacate?: { when: Cond; set: Record<FlagId, boolean> }
  resetOnVacate?: FlagId[]
  sources?: SourceRef[]
}

export type SoundId = 'click' | 'snap' | 'plug' | 'unplug' | 'place' | 'thud' | 'slide' | 'ratchet' | 'tight' | 'peel' | 'spread' | 'rocker' | 'button' | 'deny'

export interface ActionDef {
  id: ActionId
  sound?: SoundId
  label: string
  host: PartId
  handle?: string
  cableHead?: { part: PartId; target: SlotId | null } // A null target means unplug this head.
  blockers?: Blocker[]
  set: Record<FlagId, boolean>
  setWhen?: { when: Cond; set: Record<FlagId, boolean> }[] // First match against the pre-action state overrides set.
  requires?: Cond
  blockedReason?: string
  sources: SourceRef[]
}

export type Action =
  | { type: 'place'; part: PartId; slot: SlotId; rotation: Rotation }
  | { type: 'remove'; part: PartId }
  | { type: 'do'; action: ActionId }

export interface Demo {
  base: 'initial' | 'complete' | StepId
  actions: Action[]
  legacyFlags?: Record<FlagId, boolean>
}

export interface StepShot {
  kind: FramingKind
  anchor: string // Live slot id or part:PART_ROOT.
  offset: Vec3 // In the anchor’s local axes.
  secondAnchor?: string // Frame the midpoint of two stationary mounts.
  when?: Cond
  lens?: { span: number; minHorizontalSpan?: number; polar: number; azimuth: number; fov?: number; distance?: number }
  narrow?: true
}

export interface StepDef {
  shot?: StepShot
  orderedGuidance?: true
  optional?: { flag: FlagId; when: Cond; label: string }
  firstBoot?: true
  access?: Blocker
  id: StepId
  framing?: FramingKind
  title: string
  body: string
  done: Cond
  deferWhen?: Cond // Keep the step unfinished while other ready steps can advance.
  after: StepId[]
  solution: Action[]
  // Ordered remaining actions for a non-canonical build. The first action can select its work view.
  guidedSolution?: { when: Cond; action: Action; framing?: FramingKind; shot?: StepShot; body?: string; turn?: 1 | -1 }[]
  turn?: 1 | -1 // A screw can reach an intermediate level from either direction.
  certainty?: Certainty
  rework?: ActionId[] // Alternate gestures needed when revisiting a step.
  variantNote?: string
  sources: SourceRef[]
}

export interface MistakeDef {
  deferDuring?: { step: StepId; when: Cond }
  id: string
  when: Cond
  hint: string
  certainty: Certainty
  demo: Demo
  sources: SourceRef[]
}

export type DebugLed = 'CPU' | 'DRAM' | 'VGA' | 'BOOT'
export type PostStage = 'power' | DebugLed | 'bios'
export type PostScreen = 'none' | 'no-signal' | 'fan-error' | 'bios'
export type PostOutcome = 'paused' | 'no-power' | 'no-post' | 'no-display' | 'ok'

export interface DisplayHint {
  when: Cond
  message: string
  sources: SourceRef[]
}

export interface PostRuleDef {
  id: string
  repairStep?: StepId | { when: Cond; step: StepId }[]
  // Live repair actions, in priority order, until the underlying problem is fixed.
  rework?: { while: Cond; body: string; actions: NonNullable<StepDef['guidedSolution']> }
  when: Cond
  inspectBeforeBoot?: true
  alsoCheck?: boolean // A physical defect visible before its diagnostic stage.
  severity: 'fatal' | 'warning'
  stage?: Exclude<PostStage, 'bios'>
  outcome: PostOutcome
  led?: DebugLed
  message: string
  details?: { when: Cond; message: string }[]
  explanation: string
  certainty: Certainty
  demo: Demo
  sources: SourceRef[]
}

export type Axis = 'x' | 'y' | 'z'
export type Vec3 = [number, number, number]

export interface Transform {
  anchor?: 'home'
  rot?: { axis: Axis; deg: number }[]
  pos?: Vec3
  visible?: boolean
}

export interface PoseRule {
  when: Cond
  pose: Transform
}

export interface PivotPoses {
  part: PartId
  node: string
  // First match wins. End with an unconditional { all: [] } rule.
  rules: PoseRule[]
}

export interface LiveTrack {
  part?: PartId
  node: string
  from: Transform
  via?: Transform[] // Equally spaced intermediate poses along the stroke.
  to: Transform
  range?: [number, number]
}

export type DragRegion = 'end-a' | 'end-b' | 'middle'

export interface GestureStage {
  id: string
  part: PartId
  handle: string
  when: Cond
  axis: Vec3
  // For a turn, axis points out of the head and distance is measured in revolutions.
  // 1 is clockwise as seen from the head, -1 is counterclockwise.
  turn?: 1 | -1
  turnRadiusPx?: number // Guide radius before projection onto the screw-head plane.
  distance: number
  maxTravelPx?: number
  resistance?: number
  action?: ActionId
  region?: DragRegion
  // Visual grip cues for a single gesture that accepts a hit anywhere on the handle.
  guideRegions?: DragRegion[]
  // An off-axis stroke can pick up the part when its mount allows removal.
  dragOff?: true
  // Plugged-in modules retain their reverse-axis withdrawal after seating.
  withdrawal?: { hint: string }
  roundTrip?: boolean
  // A held tray tool follows a short physical path on this mounting plane.
  tool?: { part: PartId; surface: SlotId; start: Vec3; end: Vec3 }
  live: LiveTrack[]
  wrongHint: string
  certainty?: Certainty
  sources?: SourceRef[] // For a hint-only stage with no action to cite.
  label?: string
  sound?: SoundId
}

export interface HoldDef {
  when: Cond
  releaseAction: ActionId
}

export interface BiosDef {
  board: string
  cpu: string
  integratedGraphics: boolean
  memory: { moduleGB: number; speedMTs: number; slots: { label: string; detected: Cond }[] }
  storage: { label: string; model: string; detected: Cond; ports?: { label: string; detected: Cond }[] }[]
  fanHeaders: { label: string; slot: SlotId }[]
  sources?: { training: SourceRef[]; firmware: SourceRef[] }
}

export interface Content {
  parts: PartDef[]
  slots: SlotDef[]
  actions: ActionDef[]
  steps: StepDef[]
  mistakes: MistakeDef[]
  postRules: PostRuleDef[]
  postDisplay?: { connected: Cond; signal: Cond; integratedSignal?: Cond; fanError: Cond; noSignalHint?: DisplayHint }
  bios?: BiosDef
  postEffects?: { fans: Record<string, Cond>; casePowerLight: Cond }
  poses: PivotPoses[]
  gestures: GestureStage[]
  holds: HoldDef[]
  atMostOne?: FlagId[][] // Such as SSD phases: all false while the drive is at the mouth.
  oneHot: FlagId[][]
  initialPlacements?: Record<PartId, Placement>
  initialFlags: Record<FlagId, boolean>
  power?: {
    completeBefore?: StepId
    bootChain: Cond
    breaks?: { ready: Cond; message: string }[]
    lockout: Blocker
    allowedActions: ActionId[]
    /** For each external cable, the first set flag identifies its physical port. */
    cableSlots?: Record<PartId, { flag: FlagId; slot: SlotId }[]>
  }
  sources: SourceDef[]
}

export interface Placement {
  slot: SlotId
  rotation: Rotation
}

export interface BuildState {
  placements: Record<PartId, Placement>
  flags: Record<FlagId, boolean>
}

export type ApplyResult =
  | { ok: true; state: BuildState }
  | { ok: false; state: BuildState; reason: string }

export interface PostResult {
  stage: PostStage | null
  screen: PostScreen
  training: boolean
  outcome: PostOutcome
  led?: DebugLed
  fatal?: PostRuleDef
  checks?: PostRuleDef[]
  warnings: PostRuleDef[]
}
