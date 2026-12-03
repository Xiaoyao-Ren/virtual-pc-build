import type { Content, SourceRef } from '../../engine/types'
import { all, any, isTurn, not } from '../am5/cooler'
import { at, disk, dataBoard, dataDrive, drivePower } from './conditions'
import { sataDrives, type SataDriveId } from './drives'

export function storageSetup(c: Content, drive: (typeof sataDrives)[SataDriveId]) {
  const large = drive === sataDrives.dm008
  const xl = c.parts.find((part) => part.id === 'case')!.model.includes('_xl')
  const refs: SourceRef[] = [{ id: xl ? 'storage.xl' : 'storage.north' }, { id: drive.source }]
  if (large) refs.push({ id: 'storage.dm008Manual' })
  const electrical = [
    { id: c.sources.some((s) => s.id === 'z790.board') ? 'z790.board' : 'asus.boardSpec' },
    { id: 'storage.lm048', note: '§6.2，7 针数据与 15 针供电' },
    { id: 'storage.rm' }, { id: 'storage.sataIO' },
  ]
  const bay = 'case.sataCarrier' + (large ? '35' : '25')
  const inBay = at('sataCarrier', bay)
  const looseCarrier = {
    when: all(disk, inBay, not(isTurn('carrier.lock', 1))),
    reason: '扶稳托架，先锁好托架螺丝。',
    sources: refs,
  }
  const connected = any(dataDrive, drivePower)
  const psuPorts = Array.from(
    { length: c.parts.find((p) => p.id === 'psu')!.model === 'psu_rm1000x' ? 5 : 3 },
    (_, i) => 'psu.sata' + (i + 1),
  )
  const psuPower = at('sataModular', psuPorts)
  const detected = all(disk, dataBoard, dataDrive, psuPower, drivePower)
  return { c, drive, large, xl, refs, electrical, bay, inBay, looseCarrier, connected, psuPorts, psuPower, detected }
}
export type StorageSetup = ReturnType<typeof storageSetup>
