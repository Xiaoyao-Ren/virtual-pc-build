import { afterEach, expect, it, vi } from 'vitest'
import { modelUrl } from '../scene/model-url'
import { perfEnabled } from './url'

it('only enables the performance overlay for perf=1', () => {
  expect(perfEnabled('?perf=1')).toBe(true)
  expect(perfEnabled('?step=x')).toBe(false)
  expect(perfEnabled('?perf=0')).toBe(false)
})

afterEach(() => vi.unstubAllEnvs())

it('loads models under the configured Vite base', () => {
  vi.stubEnv('BASE_URL', '/sub/')
  expect(modelUrl('cpu_am5')).toBe('/sub/models/cpu_am5.glb')
})
