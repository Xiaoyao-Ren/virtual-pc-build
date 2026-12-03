import type { StepShot, Vec3 } from '../../engine/types'

const caseRoot = 'case:PART_ROOT'
const boardRoot = 'motherboard:PART_ROOT'
const caseShot = (offset: Vec3, span: number, polar: number, azimuth: number, fov?: number): StepShot =>
  ({ kind: 'case', anchor: caseRoot, offset, lens: { span, polar, azimuth, fov } })

export const glassRearShot = caseShot([-.015, .1502, .005], .84, Math.PI / 4, -80 * Math.PI / 180, 44)
export const glassScrewsShot: StepShot = { kind: 'case', anchor: 'glassPanel:HANDLE_glass.screwT',
  secondAnchor: 'glassPanel:HANDLE_glass.screwB', offset: [0, 0, 0],
  lens: { span: .44, minHorizontalSpan: .60, polar: 1.26, azimuth: -Math.PI / 2, distance: .95 } }
export const frameScrewsShot = caseShot([-.219, .1092, .175], .28, 1.39, -Math.PI / 2)
export const inCaseAzimuth = Math.PI
export const inCasePolar = Math.PI / 15
export const emptyTrayShot: StepShot = { kind: 'case', anchor: 'case.tray', offset: [0, .01, 0],
  lens: { span: .48, polar: Math.PI / 12, azimuth: inCaseAzimuth } }
export const unplugDisplayShot = (port: string): StepShot => ({ kind: 'powerRear', anchor: port, offset: [0, .06, 0],
  lens: { span: .21, fov: 54, polar: inCasePolar, azimuth: inCaseAzimuth } })
export const psuTransferShot = caseShot([-.29, .075, .245], .58, .76, -Math.PI / 2)
export const motherboardScrewsShot: StepShot = { kind: 'case', anchor: 'mb.screws', offset: [.00276, .00323, -.00945],
  lens: { span: .338, minHorizontalSpan: .362, polar: .31, azimuth: 1.75, distance: 1.592 } }
export const rearCableShot = (part: string, port: string, span: number, distance: number): StepShot => ({
  kind: 'power', anchor: part + ':HANDLE_plug.body', secondAnchor: port, offset: [0, 0, 0],
  lens: { span, distance, polar: Math.PI * .48, azimuth: -Math.PI / 2 },
})
export const pciHeadsShot = caseShot([-.211, .1622, .021], .065, inCasePolar, inCaseAzimuth)
export const boardTransferShot: StepShot = { kind: 'case', anchor: 'desk.board', secondAnchor: 'case.tray',
  offset: [0, .04, 0], lens: { span: .76, polar: inCasePolar, azimuth: inCaseAzimuth } }
export const glassTransferShot: StepShot = { kind: 'case', anchor: 'bench.glassDesk', secondAnchor: 'case.side',
  offset: [0, 0, 0], lens: { span: .83, minHorizontalSpan: 1.12, polar: Math.PI / 4, azimuth: -80 * Math.PI / 180 }, when: { placed: 'glassPanel', in: 'bench.glassDesk' } }
const boardOffset = (offset: Vec3): StepShot => ({ kind: 'board', anchor: boardRoot, offset, narrow: true })
export const m2ScrewsShot = boardOffset([-.017, 0, .009])
export const m2LatchShot = boardOffset([-.05, 0, .032])
export const m2FlippedShot = boardOffset([-.025, 0, -.045])
