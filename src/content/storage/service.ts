import type { Action, Blocker, Content, StepDef } from '../../engine/types'
import { all, any, doAction, not, put } from '../am5/cooler'
import { at, remove, upright, steelOn, releaseData, releaseModular } from './conditions'
import { isSet } from '../am5/flags'

type Guides = NonNullable<StepDef['guidedSolution']>
const boardData = at('sataBoard'),
  modular = at('sataModular')
const touching = (action: Action, name: string) => action.type === 'do' && action.action === name
const boardPull = 'case.board.lift',
  supplyPull = 'case.psu.pull'

export function storageService(c: Content): Content {
  const steps = new Map(c.steps.map((s) => [s.id, s]))
  const view = (id: string) => steps.get('s.' + id)?.shot
  const boardBlock: Blocker = {
    when: boardData,
    reason: '先拔下主板端的 SATA 数据线。' + releaseData,
    sources: [{ id: 'storage.sataIO' }],
  }
  const supplyBlock: Blocker = {
    when: modular,
    reason: '先打开钢侧板。' + releaseModular,
    sources: [{ id: 'storage.rm' }],
  }
  const beforePsu: Guides = [
    {
      when: all(modular, not(upright), any(isSet('display.gpu'), isSet('display.board'))),
      action: doAction('display.off'),
      framing: 'powerRear',
    },
    { when: all(modular, not(upright)), action: doAction('storage.stand'), shot: view('sataStand') },
    ...[1, 2].map((n) => ({
      when: all(modular, steelOn, isSet('steel.thumb' + n + '.turn1')),
      action: doAction('steel.thumb' + n + '.to0'),
      shot: view('sataSteelLoose'),
      turn: -1 as const,
    })),
    { when: all(modular, steelOn), action: put('sataSteel', 'bench.sataSteel'), shot: view('sataSteelOff') },
    { when: modular, action: remove('sataModular'), body: releaseModular, shot: view('sataModular') },
    { when: all(upright, not(steelOn)), action: put('sataSteel', 'case.steel'), shot: view('sataSteelOn') },
    ...[1, 2].map((n) => ({
      when: all(upright, steelOn, isSet('steel.thumb' + n + '.turn0')),
      action: doAction('steel.thumb' + n + '.to1'),
      shot: view('sataSteelTight'),
      turn: 1 as const,
    })),
    { when: upright, action: doAction('storage.lower'), shot: view('sataLower') },
  ]
  function expand(rows: Guides): Guides {
    return rows.flatMap((row) => {
      if (touching(row.action, boardPull))
        return [
          {
            ...row,
            when: all(row.when, boardData),
            action: remove('sataBoard'),
            shot: view('sataBoard'),
            body: boardBlock.reason,
          },
          row,
        ]
      if (touching(row.action, supplyPull))
        return [
          ...beforePsu.map((pre) => ({
            ...pre,
            framing: pre.framing ?? ('case' as const),
            when: all(row.when, pre.when),
          })),
          row,
        ]
      return [row]
    })
  }
  return {
    ...c,
    actions: c.actions.map((a) =>
      a.id === boardPull || a.id === supplyPull
        ? { ...a, blockers: [...(a.blockers ?? []), a.id === boardPull ? boardBlock : supplyBlock] }
        : a,
    ),
    slots: c.slots.map((s) =>
      s.id === 'case.tray' || s.id === 'case.psu'
        ? { ...s, removeBlockers: [...(s.removeBlockers ?? []), s.id === 'case.tray' ? boardBlock : supplyBlock] }
        : s,
    ),
    steps: c.steps.map((s) => (s.guidedSolution ? { ...s, guidedSolution: expand(s.guidedSolution) } : s)),
    postRules: c.postRules.map((rule) => {
      const r = rule.rework ? { ...rule, rework: { ...rule.rework, actions: expand(rule.rework.actions) } } : rule
      if (r.id !== 'post.extraStandoff') return r
      return {
        ...r,
        demo: {
          ...r.demo,
          actions: r.demo.actions.flatMap((a) => {
            if (touching(a, boardPull)) return [remove('sataBoard'), a]
            if (touching(a, 'case.board.seat')) return [a, put('sataBoard', 'mb.sata1')]
            return [a]
          }),
        },
      }
    }),
  }
}
