import type { Action, Cond, SlotDef, StepShot, Vec3 } from '../../engine/types'
import { all, doAction, isTurn, not } from '../am5/cooler'
import { isSet } from '../am5/flags'

export const at = (part: string, slot?: string | string[]): Cond => ({ placed: part, in: slot })
export const remove = (part: string): Action => ({ type: 'remove', part })
export const always = all()
export const upright = isSet('storage.upright')
export const flat = not(upright)
export const steelOn = at('sataSteel', 'case.steel')
export const open = all(upright, not(steelOn))
export const trayDesk = at('sataCarrier', 'bench.sataTray')
export const disk = at('sataDisk', 'carrier.drive')
export const boardPorts = Array.from({ length: 4 }, (_, i) => 'mb.sata' + (i + 1))
export const fixed = (n: number) => isTurn('carrier.fix' + n, 1)
export const nums = [1, 2, 3, 4]
export const thumbs = [1, 2]
export const allFixed = all(...nums.map(fixed))
export const thumbsAt = (n: number) => all(...thumbs.map((i) => isTurn('steel.thumb' + i, n)))
export const tilt = isSet('storage.flip')
export const dataBoard = at('sataBoard', boardPorts)
export const dataDrive = at('sataDiskData', 'drive.data7')
export const drivePower = at('sataDiskPower', 'drive.power15')
export const turn = (id: string, n: number) => doAction(id + '.to' + n)
export const seen = (id: string) => isSet('storage.' + id)
export const writes = (id: string) => ({ ['storage.' + id]: true })
export const fixSlot = (id: string, kind: string, host: string, acceptsPart: string): SlotDef => ({
  id,
  kind,
  host,
  acceptsPart,
  validRotation: 0,
})
export const shot = (
  anchor: string,
  span: number,
  polar = 0.38,
  azimuth = Math.PI,
  secondAnchor?: string,
  offset: Vec3 = [0, 0, 0],
): StepShot => ({ kind: 'case', anchor, secondAnchor, offset, lens: { span, polar, azimuth } })
