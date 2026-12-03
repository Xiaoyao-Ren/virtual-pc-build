import type { Content, Vec3 } from '../../engine/types'
import { at, boardPorts } from './conditions'
import { sataDrives, storageSources, type SataDriveId, type StorageSelection } from './drives'
import { withoutNvme } from './no-nvme'
import { storageService } from './service'
import { storageSetup } from './setup'
import { storageHardware } from './hardware'
import { storageMechanisms } from './mechanisms'
import { storageSteps } from './steps'
import { storageDiagnostics } from './diagnostics'

export { sataDrives, type StorageSelection } from './drives'

export function withStorage(base: Content, storage: StorageSelection = 'nm790'): Content {
  if (storage === 'nm790') return base
  const mixed = storage.startsWith('nm790-')
  const drive = sataDrives[(mixed ? storage.slice(6) : storage) as SataDriveId]
  if (!drive) throw new Error('未知 SATA 配置 ' + storage)
  const c = mixed ? base : withoutNvme(base)
  const setup = storageSetup(c, drive)
  const { bay, detected } = setup
  const { parts, slots } = storageHardware(setup)
  const { actions, gestures, poses, groups, flags } = storageMechanisms(setup)
  const steps = storageSteps(setup)
  const post = storageDiagnostics(setup)
  const firstSataStep = steps[0].id
  const resultSteps = c.steps.flatMap((s) =>
    s.id === 's.pciScrews' ? [...steps, { ...s, after: [...s.after, steps.at(-1)!.id] }] : [s],
  )
  if (!resultSteps.some((s) => s.id === firstSataStep)) throw new Error('找不到 SATA 装配插入位置')
  return storageService({
    ...c,
    parts: [
      ...c.parts.map((p) =>
        p.id === 'case' ? { ...p, gripPoints: { ...p.gripPoints, 'HANDLE_case.stand': [0, 0.00061, 0] as Vec3 } } : p,
      ),
      ...parts,
    ],
    slots: [...c.slots, ...slots],
    actions: [...c.actions, ...actions],
    steps: resultSteps,
    poses: [...c.poses, ...poses],
    gestures: [...c.gestures, ...gestures],
    oneHot: [...c.oneHot, ...groups],
    initialFlags: { ...c.initialFlags, ...flags },
    initialPlacements: {
      ...c.initialPlacements,
      sataSteel: { slot: 'case.steel', rotation: 0 },
      sataCarrier: { slot: bay, rotation: 0 },
    },
    sources: [...c.sources, ...storageSources],
    bios: c.bios && {
      ...c.bios,
      storage: [
        ...c.bios.storage,
        {
          label: 'SATA 6G',
          model: drive.name,
          detected,
          ports: boardPorts.map((port, i) => ({ label: 'SATA6G_' + (i + 1), detected: at('sataBoard', port) })),
        },
      ],
    },
    postRules: [
      ...c.postRules.map((r) =>
        r.id === 'post.m2Absent'
          ? {
              ...r,
              message: 'M.2_1 未识别到 NVMe 固态。',
              explanation: '如果另装了 SATA 硬盘，可在 BIOS 中查看它的独立识别结果。',
            }
          : r,
      ),
      ...post,
    ],
  })
}
