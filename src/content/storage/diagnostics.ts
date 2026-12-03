import type { Cond, PostRuleDef } from '../../engine/types'
import { openCaseForRepair } from '../am5/case-access'
import { all, doAction, isTurn, not, put } from '../am5/cooler'
import {
  remove,
  always,
  flat,
  steelOn,
  disk,
  thumbs,
  thumbsAt,
  dataBoard,
  dataDrive,
  drivePower,
  turn,
} from './conditions'
import type { StorageSetup } from './setup'

export function storageDiagnostics({ c, drive, large, refs, electrical, inBay, psuPower }: StorageSetup) {
  const omissions: [step: string, missing: Cond, message: string, part: string][] = [
    ['sataBoard', not(dataBoard), '主板端的 SATA 数据头未接。', 'sataBoard'],
    ['sataData', not(dataDrive), '硬盘端的 7 针数据头未接。', 'sataDiskData'],
    ['sataModular', not(psuPower), '电源端的 6 针 SATA 模组线未接。', 'sataModular'],
    ['sataPower', not(drivePower), '硬盘端的 15 针电源头未接。', 'sataDiskPower'],
  ]
  const repairs = (step: string) =>
    step === 'sataBoard'
      ? [...openCaseForRepair, { when: always, step: 's.' + step }]
      : [
          { when: flat, step: 's.sataStand' },
          { when: all(steelOn, not(thumbsAt(0))), step: 's.sataSteelLoose' },
          { when: steelOn, step: 's.sataSteelOff' },
          { when: always, step: 's.' + step },
        ]
  const unplugForDemo = [
    doAction('storage.stand'),
    ...thumbs.map((i) => turn('steel.thumb' + i, 0)),
    put('sataSteel', 'bench.sataSteel'),
  ]
  const reclose = [
    put('sataSteel', 'case.steel'),
    ...thumbs.map((i) => turn('steel.thumb' + i, 1)),
    doAction('storage.lower'),
  ]
  const boot = ['power.acIn', 'power.switchOn', 'power.button'].map(doAction)
  const post: PostRuleDef[] = omissions.map(([step, missing, message, part]) => ({
    id: 'post.' + step,
    when: all(disk, missing),
    severity: 'warning',
    outcome: 'ok',
    certainty: 'confirmed',
    message: drive.name + ' 未识别。' + message,
    explanation: '断电后复核此端。SATA 硬盘需要数据与供电两条完整通路。',
    repairStep: repairs(step),
    sources: electrical,
    demo: {
      base: 'complete',
      actions:
        part === 'sataBoard'
          ? [
              ...c.steps
                .filter((s) => s.id === 's.casePanelScrews' || s.id === 's.casePanelOff')
                .flatMap((s) => s.solution),
              remove(part),
              ...c.steps.find((s) => s.id === 's.glassOn')!.solution,
              ...boot,
            ]
          : [doAction('display.off'), ...unplugForDemo, remove(part), ...reclose, doAction('display.toGpu'), ...boot],
    },
  }))
  const normalTail = c.steps.slice(c.steps.findIndex((s) => s.id === 's.pciScrews')).flatMap((s) => s.solution)
  post.push({
    id: 'post.sataAbsent',
    when: not(disk),
    severity: 'warning',
    outcome: 'ok',
    certainty: 'confirmed',
    message: '所选 SATA 硬盘尚未安装。',
    explanation: '机箱内未装入这块盘。空盘也可完成自检并进入 BIOS。',
    demo: { base: 's.sataBoard', actions: normalTail },
    sources: refs,
    repairStep: [
      { when: flat, step: 's.sataStand' },
      { when: all(steelOn, not(thumbsAt(0))), step: 's.sataSteelLoose' },
      { when: steelOn, step: 's.sataSteelOff' },
      { when: all(inBay, isTurn('carrier.lock', 1)), step: 's.sataLockOff' },
      { when: inBay, step: 's.sataTrayOff' },
      ...(large
        ? [
            { when: not(all({ occupied: 'carrier.pad1' }, { occupied: 'carrier.pad2' })), step: 's.sataPads0' },
            { when: not(all({ occupied: 'carrier.pad3' }, { occupied: 'carrier.pad4' })), step: 's.sataPads1' },
          ]
        : []),
      { when: always, step: 's.sataDisk' },
    ],
  })
  return post
}
