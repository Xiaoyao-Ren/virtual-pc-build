import type { Content, GestureStage, Transform } from '../types'

const part = 'board'
const handle = 'HANDLE_screw'
export const screwPivot = 'PIVOT_screw'
const positions = ['turn0', 'turn1', 'turn2']
const at = (i: number) => ({ flag: positions[i], is: true })
const flags = (i: number) => Object.fromEntries(positions.map((key, j) => [key, i === j]))
const pose = (i: number): Transform => ({ rot: [{ axis: 'z', deg: -360 * i }], pos: [0, 0, -0.001 * i] })
const sources = [{ id: 'fixture' }]

function stage(from: number, to: number): GestureStage {
  const id = `turn${from}-${to}`
  return {
    id, part, handle, action: id, when: at(from), axis: [0, 0, 1], turn: to > from ? 1 : -1,
    distance: 1, wrongHint: to > from ? '顺时针转动。' : '逆时针转动。',
    live: [{ node: screwPivot, from: pose(from), to: pose(to) }],
  }
}
const transitions = [[0, 1], [1, 0], [1, 2], [2, 1]].map(([from, to]) => ({
  gesture: stage(from, to), set: flags(to),
}))

export const screwContent: Content = {
  parts: [{ id: part, name: '主板', kind: 'board', model: 'board', fixed: true, slotKinds: [] }],
  slots: [], initialFlags: flags(0), oneHot: [positions],
  actions: transitions.map(({ gesture, set }) => ({
    id: gesture.id, host: part, handle, label: '转动', set, sources,
  })),
  gestures: transitions.map(({ gesture }) => gesture), poses: [{ node: screwPivot, part, rules: [
    { when: at(2), pose: pose(2) }, { when: at(1), pose: pose(1) }, { when: { all: [] }, pose: pose(0) },
  ] }],
  steps: [{ id: 'tighten', title: '拧紧', body: '拧两圈。', done: at(2), after: [],
    solution: [{ type: 'do', action: 'turn0-1' }, { type: 'do', action: 'turn1-2' }], sources }],
  mistakes: [], postRules: [], holds: [], sources: [{ id: 'fixture', title: '夹具', url: '', accessed: '' }],
}
