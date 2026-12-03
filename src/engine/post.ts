import { evalCond } from './cond'
import type { BuildState, Content, PostOutcome, PostResult, PostRuleDef, PostScreen } from './types'

const stageOrder = { power: 0, CPU: 1, DRAM: 2, VGA: 3, BOOT: 4 }

function stoppedAt(rule: PostRuleDef) {
  return rule.stage ?? rule.led ?? null
}

function monitorScreen(c: Content, s: BuildState, outcome: PostOutcome): PostScreen {
  const display = c.postDisplay
  if (!display) return 'none'
  if (outcome === 'no-post') return 'no-signal'
  const integrated = c.bios?.integratedGraphics && display.integratedSignal && evalCond(display.integratedSignal, s)
  if (!evalCond(display.connected, s) || (!evalCond(display.signal, s) && !integrated)) return 'no-signal'
  return evalCond(display.fanError, s) ? 'fan-error' : 'bios'
}

export function evaluatePost(c: Content, s: BuildState): PostResult {
  if (c.power && !s.flags['power.on']) {
    const matching = s.flags['power.attempt'] ? c.postRules.filter(rule => evalCond(rule.when, s)) : []
    const stops = matching.filter(rule => rule.outcome === 'paused')
    const breaks = matching.filter(rule => rule.outcome === 'no-power')
    const fatal = stops[0] ?? breaks[0]
    const checks = [...stops, ...breaks, ...matching.filter(rule => rule.alsoCheck)].filter(rule => rule !== fatal)
    return { outcome: fatal?.outcome ?? 'no-power', stage: fatal ? stoppedAt(fatal) : 'power',
      fatal, checks, warnings: [], screen: s.flags['power.attempt'] && c.postDisplay ? 'no-signal' : 'none', training: false }
  }

  let fatal: PostRuleDef | undefined
  const warnings: PostRuleDef[] = []
  for (const rule of c.postRules) {
    if (!evalCond(rule.when, s)) continue
    if (rule.severity === 'warning') warnings.push(rule.details ? { ...rule, message: rule.details.filter(row => evalCond(row.when, s)).map(row => row.message).join('') } : rule)
    // Only two explicitly staged rules can displace table order. An unstaged rule keeps its place.
    else if (!fatal || (rule.stage && fatal.stage && stageOrder[rule.stage] < stageOrder[fatal.stage])) fatal = rule
  }
  const outcome = fatal?.outcome ?? 'ok'
  const stage = fatal ? stoppedAt(fatal) : 'bios'
  const screen = monitorScreen(c, s, outcome)
  const checks = warnings.filter(rule => rule.alsoCheck && screen !== 'fan-error')
  return { outcome, stage, led: fatal?.led, fatal, checks, warnings: warnings.filter(rule => !checks.includes(rule)), screen, training: false }
}
