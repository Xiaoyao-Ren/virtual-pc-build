import { applyAction, assemblyLockReason, createInitialState } from '../engine/apply'
import { deserializeState, serializeState } from '../engine/serialize'
import { acceptsPart, condRefs, evalCond } from '../engine/cond'
import type { Action, Blocker, BuildState, Cond, Content, Demo, SourceRef } from '../engine/types'

function checkInitialPlacements(c: Content, issues: string[]) {
  const placements = c.initialPlacements ?? {}
  for (const part of c.parts) {
    if (part.anchored && !Object.hasOwn(placements, part.id)) issues.push(`锚定零件 ${part.id} 缺少初始位置`)
  }
  const occupied = new Set<string>()
  for (const [id, placement] of Object.entries(placements)) {
    const part = c.parts.find(part => part.id === id)
    if (!part) issues.push(`initialPlacements 引用了未知零件：${id}`)
    if (!placement?.slot) {
      issues.push(`initialPlacements.${id} 缺少初始槽位`)
      continue
    }
    const slot = c.slots.find(slot => slot.id === placement.slot)
    if (!slot) issues.push(`initialPlacements.${id} 引用了未知槽位：${placement.slot}`)
    if (part?.fixed) issues.push(`固定零件 ${id} 不能设置初始位置`)
    if (part && slot && !part.slotKinds.includes(slot.kind)) issues.push(`零件 ${id} 与初始槽位 ${slot.id} 种类不匹配`)
    if (occupied.has(placement.slot)) issues.push(`初始槽位 ${placement.slot} 被重复占用`)
    occupied.add(placement.slot)
  }
}

export function validateContent(c: Content): string[] {
  const issues: string[] = []
  checkInitialPlacements(c, issues)
  if (!deserializeState(c, serializeState(createInitialState(c)))) {
    issues.push('初始状态无法从保存链接恢复')
  }
  const seen = new Set<string>()
  function ids(definitions: { id: string }[]) {
    for (const { id } of definitions) {
      if (seen.has(id)) issues.push(`重复的 id：${id}`)
      seen.add(id)
    }
    return new Set(definitions.map(def => def.id))
  }

  const parts = ids(c.parts)
  const slots = ids(c.slots)
  const actions = ids(c.actions)
  const steps = ids(c.steps)
  const sources = ids(c.sources)
  ids(c.mistakes)
  ids(c.postRules)
  const writableFlags = new Set(c.actions.flatMap(action =>
    [action.set, ...(action.setWhen ?? []).map(rule => rule.set)].flatMap(set => Object.keys(set))))
  const flags = new Set([...Object.keys(c.initialFlags), ...writableFlags])

  function ref(owner: string, field: string, id: string, known: Set<string>) {
    if (!known.has(id)) issues.push(`${owner}.${field} 引用了未知 id：${id}`)
  }

  function condition(owner: string, cond: Cond) {
    const refs = condRefs(cond)
    refs.parts.forEach(id => ref(owner, 'placed', id, parts))
    refs.slots.forEach(id => ref(owner, 'slot', id, slots))
    refs.flags.forEach(id => ref(owner, 'flag', id, flags))
  }

  function checkActions(owner: string, sequence: Action[]) {
    for (const a of sequence) {
      if (a.type === 'do') ref(owner, 'action', a.action, actions)
      else ref(owner, 'part', a.part, parts)
      if (a.type === 'place') ref(owner, 'slot', a.slot, slots)
    }
  }

  function demo(owner: string, d: Demo) {
    if (d.base !== 'initial' && d.base !== 'complete') ref(owner, 'demo.base', d.base, steps)
    checkActions(owner + '.demo', d.actions)
    for (const key of Object.keys(d.legacyFlags ?? {})) ref(owner, 'demo.legacyFlags', key, flags)
  }

  function citations(owner: string, list: SourceRef[] = []) {
    if (!list.length) issues.push(`${owner} 缺少出处`)
    list.forEach(source => ref(owner, 'sources', source.id, sources))
  }

  function guard(owner: string, cond: Cond | undefined, reason: string | undefined, field: string) {
    if (!cond) return
    condition(owner, cond)
    if (!reason?.trim()) issues.push(`${owner} 缺少 ${field}`)
  }

  function guideSteps(owner: string, rule: Blocker) {
    for (const row of rule.guideSteps ?? []) {
      ref(owner, 'guideSteps', row.step, steps)
      condition(owner, row.when)
    }
  }

  function checkOneHotWrite(owner: string, set: Record<string, boolean>) {
    for (const group of c.oneHot) {
      const missing = group.filter(flag => !Object.hasOwn(set, flag))
      if (missing.length > 0 && missing.length < group.length) {
        issues.push(`${owner} 必须写全 oneHot 组，缺少 ${missing.join(', ')}`)
      } else if (!missing.length && group.filter(flag => set[flag]).length !== 1) {
        issues.push(owner + ' 必须选择一个 oneHot 位置')
      }
    }
  }

  const tetherHosts = new Map<string, string>()
  for (const { id, tether } of c.parts) {
    if (!tether) continue
    ref(id, 'tether.host', tether.host, parts)
    if (tether.host === id) issues.push(`${id}.tether.host 不能是自身`)
    else tetherHosts.set(id, tether.host)
    if (c.parts.find(part => part.id === tether.host)?.tether) issues.push(`${id}.tether.host 不能是拴着的零件：${tether.host}`)
    for (const slot of Object.keys(tether.approaches ?? {})) ref(id, 'tether.approaches', slot, slots)
    if (tether.departureOverride) condition(id + '.tether.departureOverride.when', tether.departureOverride.when)
    for (const point of tether.route ?? []) {
      ref(id, 'tether.route.part', point.part, parts)
      if (!point.node.startsWith('ROUTE_')) issues.push(`${id}.tether.route.node 必须以 ROUTE_ 开头：${point.node}`)
      condition(id + '.tether.route.when', point.when)
    }
    for (const anchor of Object.keys(tether.restOffsets ?? {})) {
      if (anchor !== 'outlet' && !tether.route?.some(point => point.node === anchor)) {
        issues.push(`${id}.tether.restOffsets 引用了未声明的走线节点：${anchor}`)
      }
    }
    if (!tether.node.trim()) issues.push(`${id}.tether.node 缺少出线点`)
    if (tether.tipBelowOriginMm !== undefined && (!Number.isFinite(tether.tipBelowOriginMm) || tether.tipBelowOriginMm < 0)) {
      issues.push(`${id}.tether.tipBelowOriginMm 必须为非负数`)
    }
    if (tether.diameterMm !== undefined && (!Number.isFinite(tether.diameterMm) || tether.diameterMm <= 0)) {
      issues.push(`${id}.tether.diameterMm 必须为正数`)
    }
    if (!Number.isFinite(tether.lengthMm) || tether.lengthMm <= 0) issues.push(`${id}.tether.lengthMm 必须为正数`)
  }
  const checked = new Set<string>()
  for (const start of tetherHosts.keys()) {
    if (checked.has(start)) continue
    const path = new Set<string>()
    let id: string | undefined = start
    while (id !== undefined && !checked.has(id)) {
      checked.add(id)
      path.add(id)
      id = tetherHosts.get(id)
    }
    if (id !== undefined && path.has(id)) {
      const chain = [...path]
      const cycle = [...chain.slice(chain.indexOf(id)), id]
      issues.push(`${id}.tether.host 形成循环：${cycle.join(' → ')}`)
    }
  }
  for (const slot of c.slots) {
    ref(slot.id, 'host', slot.host, parts)
    guard(slot.id, slot.requires, slot.blockedReason, 'blockedReason')
    if (slot.invariant) condition(slot.id + '.invariant', slot.invariant)
    guard(slot.id, slot.removeRequires, slot.removeBlockedReason, 'removeBlockedReason')
    for (const id of [slot.acceptsPart ?? []].flat()) ref(slot.id, 'acceptsPart', id, parts)
    if (slot.setOnPlace) {
      checkOneHotWrite(slot.id + '.setOnPlace', slot.setOnPlace)
      for (const flag of Object.keys(slot.setOnPlace)) ref(slot.id, 'setOnPlace', flag, flags)
    }
    const reset = Object.fromEntries((slot.resetOnVacate ?? []).map(flag => [flag, false]))
    if (slot.resetOnVacate) checkOneHotWrite(slot.id + '.vacate', reset)
    if (slot.setOnVacate) {
      condition(slot.id, slot.setOnVacate.when)
      checkOneHotWrite(slot.id + '.vacate', { ...reset, ...slot.setOnVacate.set })
      for (const flag of Object.keys(slot.setOnVacate.set)) ref(slot.id, 'setOnVacate', flag, flags)
    }
    if (slot.sources) citations(slot.id, slot.sources)
    for (const rule of [...(slot.blockers ?? []), ...(slot.removeBlockers ?? [])]) {
      guideSteps(slot.id, rule)
      guard(slot.id, rule.when, rule.reason, 'reason')
      citations(slot.id, rule.sources)
    }
    slot.resetOnVacate?.forEach(flag => ref(slot.id, 'resetOnVacate', flag, flags))
  }
  for (const action of c.actions) {
    ref(action.id, 'host', action.host, parts)
    for (const rule of action.blockers ?? []) {
      guideSteps(action.id, rule)
      guard(action.id, rule.when, rule.reason, 'reason')
      citations(action.id, rule.sources)
    }
    guard(action.id, action.requires, action.blockedReason, 'blockedReason')
    checkOneHotWrite(action.id + '.set', action.set)
    for (const rule of action.setWhen ?? []) {
      condition(action.id + '.setWhen', rule.when)
      checkOneHotWrite(action.id + '.setWhen', { ...action.set, ...rule.set })
    }
    citations(action.id, action.sources)
  }
  if (c.bios) {
    for (const dimm of c.bios.memory.slots) condition('bios.memory.' + dimm.label, dimm.detected)
    for (const drive of c.bios.storage) {
      condition('bios.storage.' + drive.label, drive.detected)
      for (const port of drive.ports ?? []) condition('bios.storage.' + port.label, port.detected)
    }
    for (const header of c.bios.fanHeaders) ref('bios.fanHeaders', header.label, header.slot, slots)
    if (c.bios.sources) {
      citations('bios.sources.training', c.bios.sources.training)
      citations('bios.sources.firmware', c.bios.sources.firmware)
    }
  }
  if (c.postEffects) {
    for (const [fan, power] of Object.entries(c.postEffects.fans)) condition('postEffects.' + fan, power)
    condition('postEffects.casePowerLight', c.postEffects.casePowerLight)
  }
  if (c.postDisplay) {
    const { noSignalHint, ...conditions } = c.postDisplay
    for (const [name, cond] of Object.entries(conditions)) condition('postDisplay.' + name, cond)
    if (noSignalHint) {
      condition('postDisplay.noSignalHint', noSignalHint.when)
      citations('postDisplay.noSignalHint', noSignalHint.sources)
    }
  }
  if (c.power) {
    for (const [part, sockets] of Object.entries(c.power.cableSlots ?? {})) {
      ref('power.cableSlots', 'part', part, parts)
      for (const { flag, slot } of sockets) {
        ref(part, 'flag', flag, flags)
        ref(part, 'slot', slot, slots)
      }
    }
    if (c.power.completeBefore) ref('power', 'completeBefore', c.power.completeBefore, steps)
    condition('bootChain', c.power.bootChain)
    guard('power.lockout', c.power.lockout.when, c.power.lockout.reason, 'reason')
    citations('power.lockout', c.power.lockout.sources)
    c.power.allowedActions.forEach(id => ref('power.lockout', 'allowedActions', id, actions))
  }
  for (const step of c.steps) {
    if (step.optional) {
      ref(step.id, 'optional.flag', step.optional.flag, flags)
      condition(step.id + '.optional', step.optional.when)
    }
    if (step.access) {
      condition(step.id, step.access.when)
      guideSteps(step.id, step.access)
    }
    step.after.forEach(id => ref(step.id, 'after', id, steps))
    condition(step.id, step.done)
    if (step.deferWhen) condition(step.id + '.deferWhen', step.deferWhen)
    step.rework?.forEach(id => ref(step.id, 'rework', id, actions))
    checkActions(step.id + '.solution', step.solution)
    for (const { when, action } of step.guidedSolution ?? []) {
      condition(step.id + '.guidedSolution', when)
      checkActions(step.id + '.guidedSolution', [action])
    }
    citations(step.id, step.sources)
  }
  for (const { id, deferDuring } of c.mistakes) {
    if (deferDuring) {
      ref(id, 'deferDuring', deferDuring.step, steps)
      condition(id + '.deferDuring', deferDuring.when)
    }
  }
  for (const { id, repairStep, rework, details } of c.postRules) {
    for (const row of details ?? []) condition(id + '.details', row.when)
    if (rework) {
      condition(id + '.rework', rework.while)
      for (const { when, action } of rework.actions) {
        condition(id + '.rework', when)
        checkActions(id + '.rework', [action])
      }
    }
    if (typeof repairStep === 'string') ref(id, 'repairStep', repairStep, steps)
    else for (const row of repairStep ?? []) {
      condition(id, row.when)
      ref(id, 'repairStep', row.step, steps)
    }
  }
  for (const rule of [...c.mistakes, ...c.postRules]) {
    condition(rule.id, rule.when)
    demo(rule.id, rule.demo)
    citations(rule.id, rule.sources)
  }
  for (const pivot of c.poses) {
    ref(pivot.node, 'part', pivot.part, parts)
    for (const rule of pivot.rules) condition(pivot.node, rule.when)
    const last = pivot.rules.at(-1)?.when
    if (!last || !('all' in last) || !Array.isArray(last.all) || last.all.length || Object.keys(last).length !== 1) {
      issues.push(`${pivot.node} 的最后一条姿态规则必须为 { all: [] }`)
    }
  }
  const gestureActions = new Set<string>()
  for (const stage of c.gestures) {
    condition(stage.id, stage.when)
    if (stage.tool) {
      ref(stage.id, 'tool.part', stage.tool.part, parts)
      ref(stage.id, 'tool.surface', stage.tool.surface, slots)
    }
    if (stage.sources) citations(stage.id, stage.sources)
    ref(stage.id, 'part', stage.part, parts)
    if (!stage.handle.trim()) issues.push(`${stage.id} 缺少 handle`)
    if (stage.guideRegions !== undefined) {
      if (stage.region !== undefined) issues.push(`${stage.id}.guideRegions 不能与 region 同时使用`)
      if (!Array.isArray(stage.guideRegions) || stage.guideRegions.some(region => !['end-a', 'end-b', 'middle'].includes(region))) {
        issues.push(`${stage.id}.guideRegions 只能包含 end-a、end-b 或 middle`)
      }
    }
    if (stage.action !== undefined) {
      ref(stage.id, 'action', stage.action, actions)
      gestureActions.add(stage.action)
    }
    for (const [field, value] of [['distance', stage.distance], ['resistance', stage.resistance ?? 1]] as const) {
      if (!Number.isFinite(value) || value <= 0) issues.push(`${stage.id}.${field} 必须为正数`)
    }
    if (stage.turn !== undefined) {
      if (stage.turn !== 1 && stage.turn !== -1) issues.push(`${stage.id}.turn 必须为 1 或 -1`)
      if (!Number.isInteger(stage.distance)) issues.push(`${stage.id}.distance 必须为正整数`)
    }
    for (const track of stage.live) {
      if (track.part !== undefined) ref(stage.id, track.node + '.part', track.part, parts)
      if (!track.range) continue
      const [start, end] = track.range
      if (!(0 <= start && start < end && end <= 1)) {
        issues.push(`${stage.id}.${track.node}.range 必须满足 0 ≤ 起点 < 终点 ≤ 1`)
      }
    }
  }
  for (const hold of c.holds) {
    condition(hold.releaseAction, hold.when)
    ref('hold', 'releaseAction', hold.releaseAction, actions)
    if (gestureActions.has(hold.releaseAction)) issues.push(`${hold.releaseAction} 同时用于松手和手势`)
  }
  const initialFlags = new Set(Object.keys(c.initialFlags))
  for (const group of c.oneHot) {
    group.forEach(flag => ref('oneHot', 'flag', flag, initialFlags))
    if (group.filter(flag => c.initialFlags[flag] === true).length !== 1) {
      issues.push(`oneHot [${group.join(', ')}] 必须恰好有一个初始位置为 true`)
    }
  }
  for (const group of c.atMostOne ?? []) {
    group.forEach(flag => ref('atMostOne', 'flag', flag, initialFlags))
    if (group.filter(flag => c.initialFlags[flag]).length > 1) issues.push(`互斥标志同时生效：${group.join(', ')}`)
  }
  if (!issues.length) {
    checkSolutionReplay(c, issues)
    for (const turn of c.gestures.filter(stage => stage.turn !== undefined)) {
      for (const line of c.gestures) {
        if (line.turn !== undefined || line.part !== turn.part || line.handle !== turn.handle) continue
        if (canMatchTogether(c, { all: [turn.when, line.when] })) {
          issues.push(`${turn.id} 与 ${line.id} 同时成立：同一把手不能同时使用转圈和直线手势`)
        }
      }
    }
  }
  return issues
}

// Mixed handles can also be reached during rework, outside the step solutions.
// Enumerate just the flags and possible placements that these two guards can observe.
function canMatchTogether(c: Content, guard: Cond): boolean {
  const refs = condRefs(guard)
  const flags = new Set(refs.flags)
  const groups = new Set<string[]>()
  // A shared flag can link two oneHot groups. Include every connected group.
  for (const flag of flags) {
    for (const group of c.oneHot) {
      if (!groups.has(group) && group.includes(flag)) {
        groups.add(group)
        group.forEach(member => flags.add(member))
      }
    }
  }
  const flagIds = [...flags]
  const initial: BuildState['placements'] = {}
  for (const part of c.parts) {
    if (!part.anchored) continue
    const home = c.initialPlacements?.[part.id]
    if (!home?.slot) return false // checkInitialPlacements reports the missing home.
    initial[part.id] = home
  }
  const state: BuildState = { flags: {}, placements: { ...initial } }
  const candidates = c.parts.map(part => ({ part, slots: c.slots.filter(slot =>
    part.slotKinds.includes(slot.kind) && acceptsPart(slot, part.id)) }))
  const byHome = new Map(candidates.filter(({ part }) => part.anchored).map(candidate =>
    [initial[candidate.part.id].slot, candidate]))
  // Include alternate mounts and any anchored occupants they would have to displace.
  const relevant = new Set(refs.slots)
  for (const { part, slots } of candidates) {
    if (refs.parts.includes(part.id)) for (const slot of slots) relevant.add(slot.id)
  }
  for (const id of relevant) for (const slot of byHome.get(id)?.slots ?? []) relevant.add(slot.id)
  const parts = candidates.flatMap(({ part, slots }) => {
    if (part.anchored) return relevant.has(initial[part.id].slot) ? [{ part, slots }] : []
    const observed = slots.filter(slot => refs.parts.includes(part.id) || refs.slots.includes(slot.id))
    return observed.length ? [{ part, slots: observed }] : []
  })
  const occupied = new Set(Object.values(initial).map(p => p.slot))
  for (const { part } of parts) if (part.anchored) occupied.delete(initial[part.id].slot)

  function placementsMatch(index: number): boolean {
    if (index === parts.length) return evalCond(guard, state)
    const { part, slots } = parts[index]
    if (!part.anchored && placementsMatch(index + 1)) return true
    for (const slot of slots) {
      if (occupied.has(slot.id)) continue
      occupied.add(slot.id)
      const angles = part.rotations ?? [0, 90, 180, 270] as const
      for (const rotation of angles) {
        if (slot.validRotation !== undefined && rotation !== slot.validRotation) continue
        state.placements[part.id] = { slot: slot.id, rotation }
        if (placementsMatch(index + 1)) return true
      }
      if (part.anchored) state.placements[part.id] = initial[part.id]
      else delete state.placements[part.id]
      occupied.delete(slot.id)
    }
    return false
  }

  function flagsMatch(index: number): boolean {
    for (const group of groups) {
      if (group.filter(flag => state.flags[flag]).length > 1 ||
        group.every(flag => state.flags[flag] === false)) return false
    }
    if (index === flagIds.length) return placementsMatch(0)
    const flag = flagIds[index]
    state.flags[flag] = false
    if (flagsMatch(index + 1)) return true
    state.flags[flag] = true
    if (flagsMatch(index + 1)) return true
    delete state.flags[flag]
    return false
  }
  return flagsMatch(0)
}

// Step entries and completion are boundaries in the same ordered solution replay.
function checkSolutionReplay(c: Content, issues: string[]) {
  let state = createInitialState(c)
  const reported = new Set<string>()
  function checkState() {
    for (const stage of c.gestures) {
      if (!stage.action || reported.has(stage.id) || !evalCond(stage.when, state)) continue
      const action = { type: 'do' as const, action: stage.action }
      if (!assemblyLockReason(c, state, action) && !applyAction(c, state, action).ok) {
        issues.push(`${stage.id}.when 成立时不满足 ${stage.action}.requires`)
        reported.add(stage.id)
      }
    }
  }
  checkState()
  for (const step of c.steps) {
    for (const action of step.solution) {
      const result = applyAction(c, state, action)
      if (!result.ok) {
        issues.push(`${step.id}.solution 无法执行：${result.reason}`)
        return
      }
      state = result.state
      checkState()
    }
  }
}
