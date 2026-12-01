import type { StepId } from '../engine/types'

export function perfEnabled(search: string): boolean {
  return new URLSearchParams(search).get('perf') === '1'
}

export function readUrlParams(search: string): { step?: StepId; state?: string; repair?: string; guide: boolean; debug: boolean } {
  const params = new URLSearchParams(search)
  const step = params.get('step')
  const state = params.get('state')
  const repair = params.get('repair')
  return {
    ...(step !== null && { step }),
    ...(state !== null && { state }),
    ...(repair !== null && { repair }),
    guide: params.get('guide') !== '0',
    debug: params.get('debug') === '1',
  }
}
