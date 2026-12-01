import type { Action, Cond, Content } from '../types'

const socketOpen = { flag: 'mb.socket.open', is: true }
const unlatchedA2: Cond = {
  all: [{ occupied: 'mb.dimm.A2' }, { flag: 'mb.dimm.A2.latched', is: false }],
}
const openSocket: Action = { type: 'do', action: 'mb.socket.open' }
const placeCpu: Action = { type: 'place', part: 'cpu', slot: 'mb.cpuSocket', rotation: 0 }
const installCpu: Action[] = [openSocket, placeCpu]
const placeRamA2: Action = { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 }

export const mini: Content = {
  parts: [
    { id: 'board', kind: 'board', name: '主板', model: 'board', slotKinds: [], fixed: true },
    { id: 'cpu', kind: 'cpu', name: '处理器', model: 'cpu', slotKinds: ['cpu'] },
    { id: 'ram1', kind: 'dimm', name: '内存条', model: 'dimm', slotKinds: ['dimm'] },
  ],
  slots: [
    {
      id: 'mb.cpuSocket', kind: 'cpu', host: 'board',
      requires: socketOpen, blockedReason: '先打开CPU插槽扣具',
      validRotation: 0, rotationReason: '方向不对，对准三角标记',
      removeRequires: socketOpen, removeBlockedReason: '先打开扣具再取CPU',
    },
    { id: 'mb.dimm.A2', kind: 'dimm', host: 'board', resetOnVacate: ['mb.dimm.A2.latched'] },
    { id: 'mb.dimm.B2', kind: 'dimm', host: 'board', resetOnVacate: ['mb.dimm.B2.latched'] },
  ],
  actions: [
    { id: 'mb.socket.open', label: '打开扣具', host: 'board', set: { 'mb.socket.open': true }, sources: [] },
    { id: 'mb.socket.close', label: '关闭扣具', host: 'board', set: { 'mb.socket.open': false }, sources: [] },
    {
      id: 'mb.dimm.A2.latch', label: '扣紧 A2 卡扣', host: 'board',
      requires: { occupied: 'mb.dimm.A2' }, blockedReason: '先装入内存条',
      set: { 'mb.dimm.A2.latched': true }, sources: [],
    },
  ],
  initialFlags: { 'mb.socket.open': false, 'mb.dimm.A2.latched': false, 'mb.dimm.B2.latched': false },
  steps: [
    {
      id: 's.openSocket', title: '打开 CPU 插槽扣具', body: '打开主板上的 CPU 插槽扣具。',
      done: { any: [socketOpen, { placed: 'cpu' }] }, after: [],
      solution: [openSocket], sources: [{ id: 'test' }],
    },
    {
      id: 's.placeCpu', title: '放入 CPU', body: '对准三角标记，将 CPU 放入插槽。',
      done: { placed: 'cpu' }, after: ['s.openSocket'],
      solution: [placeCpu], sources: [{ id: 'test' }],
    },
    {
      id: 's.closeSocket', title: '关闭 CPU 插槽扣具', body: '合上扣具，固定 CPU。',
      done: { all: [{ placed: 'cpu' }, { flag: 'mb.socket.open', is: false }] }, after: ['s.placeCpu'],
      solution: [{ type: 'do', action: 'mb.socket.close' }], sources: [{ id: 'test' }],
    },
    {
      id: 's.ram', title: '安装内存条', body: '将内存条装入 A2 插槽并扣紧卡扣。',
      done: { all: [{ placed: 'ram1', in: 'mb.dimm.A2' }, { flag: 'mb.dimm.A2.latched', is: true }] },
      after: [], solution: [placeRamA2, { type: 'do', action: 'mb.dimm.A2.latch' }], sources: [{ id: 'test' }],
    },
  ],
  mistakes: [
    {
      id: 'ram.unlatched.A2', when: unlatchedA2, hint: '内存卡扣还没扣上', certainty: 'confirmed',
      demo: { base: 'initial', actions: [placeRamA2] }, sources: [{ id: 'test' }],
    },
  ],
  postRules: [
    {
      id: 'noCpu', when: { not: { placed: 'cpu' } }, severity: 'fatal', outcome: 'no-post', led: 'CPU',
      message: '未安装处理器', explanation: '将处理器装入主板的 CPU 插槽。', certainty: 'confirmed',
      demo: { base: 'initial', actions: [] }, sources: [{ id: 'test' }],
    },
    {
      id: 'noRam', when: { not: { placed: 'ram1' } }, severity: 'fatal', outcome: 'no-post', led: 'DRAM',
      message: '未安装内存条', explanation: '将内存条装入主板的 A2 插槽。', certainty: 'confirmed',
      demo: { base: 'initial', actions: [...installCpu] }, sources: [{ id: 'test' }],
    },
    {
      id: 'ramUnlatched', when: unlatchedA2, severity: 'fatal', outcome: 'no-post', led: 'DRAM',
      message: '内存卡扣还没扣上', explanation: '检查 A2 插槽中的内存条，扣紧卡扣。', certainty: 'confirmed',
      demo: { base: 'initial', actions: [...installCpu, placeRamA2] }, sources: [{ id: 'test' }],
    },
    {
      id: 'ramInB2Only', when: { placed: 'ram1', in: 'mb.dimm.B2' }, severity: 'warning', outcome: 'ok',
      message: '单条内存装在 B2 插槽', explanation: '单条内存建议装在 A2 插槽。', certainty: 'hint',
      demo: {
        base: 'initial',
        actions: [...installCpu, { type: 'place', part: 'ram1', slot: 'mb.dimm.B2', rotation: 0 }],
      },
      sources: [{ id: 'test' }],
    },
  ],
  poses: [],
  gestures: [],
  holds: [],
  oneHot: [],
  sources: [],
}
