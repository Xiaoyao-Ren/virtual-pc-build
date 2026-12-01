import { caseActions } from './case'
import { coolerActions, cpuBlocked, all, not, towerSeated } from './cooler'
import { m2Actions } from './m2'
import type { Action, ActionDef, SourceRef } from '../../engine/types'
import { coverRaised, coverStored, isSet, lever, plate, selectPosition } from './flags'
import { releaseFlat, releaseOnCpu } from './holds'
import { leverHandle, socketStages } from './gestures'
import { dimmInteractions } from './dimm-interactions'

const openSources: SourceRef[] = [{ id: 'asus.cpuOpen', note: '图 1–2' }, { id: 'asus.am5', note: 'AM5 步骤 1' }, { id: 'community.hardwareTea.cpu' }]
const closeSources: SourceRef[] = [{ id: 'asus.cpuLock', note: '图 4–5' }, { id: 'community.hardwareTea.cpu' }]
const locked = selectPosition(lever, 'locked')
const sprung = selectPosition(lever, 'sprung')
const down = selectPosition(lever, 'down')
const flat = selectPosition(plate, 'flat')

export const openLeverSequence: Action[] = ['lever.press', 'lever.unhook', 'lever.raise'].map(action => ({ type: 'do', action }))

function stageAction(id: keyof typeof socketStages, set: ActionDef['set'], blockedReason: string, sources: SourceRef[]): ActionDef {
  const { handle, label, when } = socketStages[id]
  return { id, host: 'motherboard', handle, label, requires: all(not(towerSeated), when), blockers: [cpuBlocked], blockedReason, set, sources }
}

export const actions: ActionDef[] = [
  stageAction('lever.press', selectPosition(lever, 'pressed'), '压杆扣在挂钩下时，握住末端往下压。', openSources),
  stageAction('lever.unhook', selectPosition(lever, 'released'), '先往下压住压杆末端，再向外拨。', openSources),
  stageAction('lever.raise', selectPosition(lever, 'open'), '先下压并向外拨出挂钩，再抬起压杆。', openSources),
  stageAction('plate.open', selectPosition(plate, 'open'), '先打开压杆，再勾住载板下沿上翻。', openSources),
  stageAction('plate.closeOnCpu', selectPosition(plate, 'resting'), '先把 CPU 放平在翻开的插槽里，再合上载板。', closeSources),
  stageAction('plate.closeEmpty', flat, '插槽空着、载板已翻开时，可以把载板合平。', openSources),
  stageAction('lever.pushDown.flatten', { ...down, ...flat }, '先把载板合到 CPU 上，再按下压杆。', closeSources),
  stageAction('lever.pushDown.retry', { ...down, ...flat }, '握住半开的压杆，确认舌片对正，再按下压杆。', closeSources),
  stageAction('lever.pushDown', down, '先合好载板，再把脱钩的压杆压到底。', closeSources),
  stageAction('lever.tuck.popCover', { ...locked, [coverRaised]: true }, '放好 CPU，合上载板，再把压杆压到底并勾回挂钩。', closeSources),
  stageAction('lever.tuck', locked, '先把压杆压到底，再向内勾回挂钩。', closeSources),
  {
    id: 'lever.release.toLocked', label: '松手，压杆回到挂钩下', host: 'motherboard', handle: leverHandle,
    blockers: [cpuBlocked], requires: isSet(lever.pressed), blockedReason: '压杆压下且还在挂钩下时，松手会回到锁定位。',
    set: locked, sources: openSources,
  },
  {
    id: 'lever.release.toResting', label: '松手，压杆回弹', host: 'motherboard', handle: leverHandle,
    blockers: [cpuBlocked], requires: releaseOnCpu, blockedReason: '压杆压着载板但还没勾进挂钩时，松手会回弹。',
    set: { ...sprung, ...selectPosition(plate, 'resting') }, sources: closeSources,
  },
  {
    id: 'lever.release.toReleased', label: '松手，压杆回弹到半开位', host: 'motherboard', handle: leverHandle,
    blockers: [cpuBlocked], requires: releaseFlat, blockedReason: '压杆已经压到底且还未勾住时，松手会弹起。',
    set: sprung, sources: closeSources,
  },
  {
    id: 'mb.socket.storeCover', sound: 'place', label: '收好弹出的保护盖', host: 'motherboard',
    requires: { all: [{ flag: coverRaised, is: true }, { flag: coverStored, is: false }] },
    blockedReason: '不要用手抠保护盖。首次装好 CPU 并扣紧压杆后，再取走已顶出的盖子。',
    set: { [coverStored]: true }, sources: [{ id: 'asus.cpuOpen', note: '页首禁抠保护盖示意' }, { id: 'asus.am5', note: 'AM5 图 5、问答 3' }],
  },
  ...dimmInteractions.flatMap(slot => slot.actions),
  ...m2Actions,
  ...coolerActions,
  ...caseActions,
]
