import type { Content } from '../types'

export const tether: Content = {
  parts: [
    { id: 'board', kind: 'board', name: '测试板', model: 'board', slotKinds: [], fixed: true },
    { id: 'host', kind: 'host', name: '测试宿主', model: 'host', slotKinds: ['mount'] },
    { id: 'plug', kind: 'plug', name: '测试插头', model: 'plug', slotKinds: ['header'],
      tether: { host: 'host', node: 'CABLE_host.out', lengthMm: 100 } },
  ],
  slots: [
    { id: 'mount', kind: 'mount', host: 'board' },
    { id: 'h1', kind: 'header', host: 'board', cableApproach: [0, 0.01, -0.02], validRotation: 0, rotationReason: '对准接口方向' },
    { id: 'h2', kind: 'header', host: 'board' },
  ],
  actions: [], steps: [], mistakes: [], postRules: [], poses: [], gestures: [],
  holds: [], oneHot: [], initialFlags: {}, sources: [],
}
