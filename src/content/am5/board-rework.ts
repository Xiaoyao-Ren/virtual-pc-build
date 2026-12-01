import type { Action, Cond, FramingKind, StepDef } from '../../engine/types'
import { emptyTrayShot, pciHeadsShot, unplugDisplayShot } from './shots'
import { frontPanelParts } from './frontpanel'
import { boardHeaders } from './fans'
import { cardSeated } from './gpu'
import { boardInCase, boardPhase, boardScrew, extraHoles, factorySupports, locatorAt, looseAt, missingAt, screwHoles, threaded } from './case'
import { all, doAction, isTurn, not, put } from './cooler'
import { isSet, pcieLatch, pciRows, pciScrew } from './flags'

export const remove = (part: string): Action => ({ type: 'remove', part })
export const guide = (when: Cond, action: Action, framing: FramingKind = 'board') => ({ when, action, framing })
export const takeOut = (part: string) => guide({ placed: part }, remove(part))
export function loosen(ids: string[], levels: number, mounted: Cond, framing: FramingKind) {
  return Array.from({ length: levels }, (_, index) => levels - index).flatMap(level => ids.map(id =>
    guide(all(mounted, isTurn(id, level)), doAction(id + '.to' + (level - 1)), framing)))
}

const disconnectPowerLeads = ['atx24Mb', 'epsCpu', 'pcieGpu'].map(takeOut)
export const clearTray = [
  ...disconnectPowerLeads,
  ...(['gpu', 'board'] as const).map(output => ({
    ...guide(isSet('display.' + output), doAction('display.off'), 'powerRear'),
    shot: unplugDisplayShot(output === 'gpu' ? 'gpu.hdmi' : 'mb.hdmi'),
  })),
  ...loosen(pciRows.map(pciScrew), 2, cardSeated, 'case').map(row => ({ ...row, shot: pciHeadsShot })),
  guide(all(cardSeated, isSet(pcieLatch.closed)), doAction('pcieLatch.open')),
  guide(cardSeated, doAction('gpu.lift')), takeOut('gpu'),
  guide({ placed: 'frontFanUpperPlug', in: boardHeaders }, remove('frontFanUpperPlug')),
  ...['frontFanLowerPlug', 'rearFanPlug', ...frontPanelParts.map(p => p.id)].map(takeOut),
  ...screwHoles.flatMap(h => loosen([boardScrew(h)], 2, all({ placed: 'mbScrews' }, threaded(h)), 'case')), takeOut('mbScrews'),
  guide(all(boardInCase, isSet(boardPhase.seated)), doAction('case.board.lift'), 'case'),
  guide(all(boardInCase, isSet(boardPhase.pushed)), doAction('case.board.pull'), 'case'),
  guide(boardInCase, put('motherboard', 'desk.board'), 'case'),
]

const wrongH = all({ occupied: 'case.hole.H' }, not(locatorAt('H')))
const ordinary = [...screwHoles.map(h => 'standoff.' + h), 'standoff.spare']
const supportRows: NonNullable<StepDef['guidedSolution']> = []

function clearHole(h: string, wrong: Cond, parts: string[], body: string) {
  const slot = 'case.hole.' + h
  supportRows.push(...loosen([slot], 3, wrong, 'case').map(row => ({ ...row, body, turn: -1 as const })),
    ...parts.map(part => ({ when: all(wrong, { placed: part, in: slot }, isTurn(slot, 0)), action: remove(part), body })))
}
clearHole('H', wrongH, ordinary, '中央 H 孔装了普通柱。取下它，换回本演练的定位柱。')
for (const h of [...screwHoles, ...extraHoles]) clearHole(h, locatorAt(h), ['standoff.H'], '定位柱装错了孔。取下它，移回中央 H 孔。')

for (const h of ['H', ...screwHoles]) {
  const slot = 'case.hole.' + h
  const parts = h === 'H' ? ['standoff.H'] : ['standoff.' + h, ...ordinary.filter(p => p !== 'standoff.' + h)]
  const body = h === 'H' ? '把本演练的定位柱装入中央 H 孔。' : '把普通内牙柱装到 ' + h + ' 孔。'
  supportRows.push(...parts.map(part => ({ when: all(missingAt(h), not({ placed: part })), action: put(part, slot), body })),
    ...[0, 1, 2].map(n => ({ when: all(looseAt(h), isTurn(slot, n)), action: doAction(slot + '.to' + (n + 1)),
      body: '用套筒拧紧 ' + h + ' 孔的柱。', turn: 1 as const })))
}
for (const h of extraHoles) clearHole(h, looseAt(h), ordinary, '取下多余孔里松动的螺丝柱。')
for (const h of extraHoles) clearHole(h, { occupied: 'case.hole.' + h }, ordinary, '取下多余孔的普通柱，移到缺柱的主板安装孔。')

export const supportGuide: NonNullable<StepDef['guidedSolution']> = [
  ...clearTray.map(row => ({ ...row, when: all(boardInCase, not(factorySupports), row.when),
    body: '断电后解除高亮的连接和固定件，托住主板移回桌面，再复核托盘柱位。', turn: -1 as const })),
  ...supportRows.map(row => ({ ...row, when: all(not(boardInCase), not(factorySupports), row.when), shot: emptyTrayShot })),
]
