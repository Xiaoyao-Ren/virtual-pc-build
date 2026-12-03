// @vitest-environment jsdom
import { flagshipSelection } from '../content/catalog'
import { completeState } from '../engine/presets'
import { progressUrl } from './progress-link'
import { expect, it } from 'vitest'
import { buildContent, defaultSelection, type BuildSelection } from '../content/builds'
import { createInitialState } from '../engine/apply'
import { serializeState } from '../engine/serialize'
import { configHref, encodeConfig, resolveBuildRoute } from './config-route'
import { resolveStartState } from './start'
import { readUrlParams } from './url'

const upgraded: BuildSelection = { ...defaultSelection, gpu: 'pulse9060xt', psu: 'rm1000x' }

it('sends only the fresh entry to the picker and preserves legacy direct links', () => {
  expect(resolveBuildRoute('').view).toBe('picker')
  for (const search of ['?step=s.ramA2', '?state=old', '?repair=a', '?guide=0', '?debug=1', '?e2e=1', '?perf=1']) {
    expect(resolveBuildRoute(search)).toEqual({ view: 'bench', selection: defaultSelection })
  }
})

it('restores the chosen parts and guide mode when entering or changing the build', () => {
  const start = configHref(upgraded, false)
  expect(resolveBuildRoute(start)).toEqual({ view: 'bench', selection: upgraded })
  expect(readUrlParams(start).guide).toBe(false)
  expect(resolveBuildRoute(configHref(upgraded, false, 'picker'))).toEqual({ view: 'picker', selection: upgraded })
})

it.each(['v2.dual5060ti.rm850x', 'v1.unknown.rm850x', 'v1.dual5060ti', 'v1.dual5060ti.rm850x.extra', '', 'v1.dual5060ti.rm850x&config=other'])(
  'sends an unrecognized configuration %s to the picker with a notice', value => {
    expect(resolveBuildRoute('?config=' + value + '&step=complete')).toMatchObject({ view: 'picker', notice: expect.any(String) })
  })

it('binds a saved build to its exact configuration and still loads a legacy unlabelled save', () => {
  const content = buildContent(upgraded)
  const state = createInitialState(content)
  const saved = serializeState(state, encodeConfig(upgraded))
  const restore = (search: string) => resolveStartState(content, readUrlParams(search))
  expect(restore(configHref(upgraded, true) + '&state=' + saved)).toEqual({ state })
  expect(restore(configHref(defaultSelection, true) + '&state=' + saved).notice).toBeTruthy()
  expect(restore('?state=' + saved).notice).toBeTruthy()
  const legacy = serializeState(createInitialState(buildContent(defaultSelection)))
  expect(restore(configHref(upgraded, true) + '&state=' + legacy).notice).toBeTruthy()
  const original = (search: string) => resolveStartState(buildContent(defaultSelection), readUrlParams(search))
  expect(original('?state=' + legacy)).toEqual(original(configHref(defaultSelection, true) + '&state=' + legacy))
  expect(original('?state=' + legacy).notice).toBeUndefined()
})

it('recovers mismatched catalogue combinations without losing the requested parts', () => {
  const mismatch = { platform: 'am5', gpu: 'rtx5090fe', psu: 'rm850x' } as const
  expect(resolveBuildRoute(configHref(mismatch, true))).toMatchObject({ view: 'picker', selection: mismatch, notice: expect.any(String) })
  for (const invalid of ['v2.am5.dual5060ti.rm850x', 'v1.rtx5090fe.rm1000x', 'v2.constructor.rtx5090fe.rm1000x']) {
    expect(resolveBuildRoute('?config=' + invalid)).toMatchObject({ view: 'picker', selection: defaultSelection, notice: expect.any(String) })
  }
})

it('restores an assembled flagship from the compact link including explicit overrides of factory flags', () => {
  const content = buildContent(flagshipSelection)
  const build = completeState(content)
  const config = encodeConfig(flagshipSelection)
  const url = progressUrl({ content, build, guideOn: false, repairRule: null }, config)
  expect(url.searchParams.get('state')!.length).toBeLessThan(8000)
  expect(resolveStartState(content, readUrlParams(url.search))).toEqual({ state: build })
})

it('round-trips a customised CPU, case, cooler, memory, GPU and mixed-disk build', () => {
  const selection = { cpu: 'i514400f', platform: 'z790', chassis: 'north', cooler: 'ba120', memory: 'fury64',
    gpu: 'rtx5070fe', psu: 'rm850x', storage: 'nm790-lm048' } as const
  const key = encodeConfig(selection)
  expect(key).toBe('v3.i514400f.north.ba120.rtx5070fe.rm850x.fury64.nm790-lm048')
  expect(resolveBuildRoute(configHref(selection, false, 'picker')).selection).toEqual(selection)
  for (const changed of [key + '.x', key.replace('lm048', 'xxx'), key.replace('ba120', '__proto__')]) {
    expect(resolveBuildRoute('?config=' + changed)).toMatchObject({ view: 'picker', notice: expect.any(String) })
  }
  const c = buildContent(selection)
  const build = completeState(c)
  const saved = progressUrl({ content: c, build, guideOn: false, repairRule: null }, key)
  expect(saved.href.length).toBeLessThan(8000)
  expect(resolveStartState(c, readUrlParams(saved.search))).toEqual({ state: build })
  saved.searchParams.set('config', encodeConfig({ ...selection, memory: 'fury32' }))
  expect(resolveStartState(c, readUrlParams(saved.search)).notice).toBeTruthy()
})
