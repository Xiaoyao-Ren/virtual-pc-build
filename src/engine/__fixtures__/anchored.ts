import type { Content } from '../types'

export const anchored: Content = {
  parts: [
    { id: 'root', kind: 'root', name: '工作台', model: 'root', slotKinds: [], fixed: true },
    { id: 'board', kind: 'board', name: '主板', model: 'board', slotKinds: ['mount'], anchored: true },
    { id: 'chip', kind: 'chip', name: '芯片', model: 'chip', slotKinds: ['socket'] },
  ],
  slots: [
    { id: 'root.a', kind: 'mount', host: 'root' },
    { id: 'root.b', kind: 'mount', host: 'root' },
    { id: 'board.s', kind: 'socket', host: 'board' },
  ],
  initialPlacements: { board: { slot: 'root.a', rotation: 0 } },
  actions: [], steps: [], mistakes: [], postRules: [], poses: [], gestures: [],
  holds: [], oneHot: [], initialFlags: {}, sources: [],
}
