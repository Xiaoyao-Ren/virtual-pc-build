import type { Action, Cond, SlotDef, StepShot, Vec3 } from '../../engine/types'
import { all, doAction, isTurn, not } from '../am5/cooler'
import { isSet } from '../am5/flags'

export const releaseData = '断电后握住数据头外壳，按住金属弹片，沿插拔轴平直退出。'
export const releaseModular = '断电后按住电源端 6 针头的塑料扣，握壳平直退出。'
export const releasePower = '断电后握住盘端 15 针头外壳，沿接口平直退出。'
export const modularOrder = '本演练在电源入仓、机箱立起且钢板打开后才接 SATA 模组头。真机可在断电时先预接，视仓口空间而定。'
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
