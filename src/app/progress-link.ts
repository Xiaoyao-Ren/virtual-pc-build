import type { AppState } from './store'
import { serializeProgress } from '../engine/serialize'

export function progressUrl(state: Pick<AppState, 'build' | 'content' | 'repairRule' | 'guideOn'>, config?: string): URL {
  const url = new URL(location.href)
  url.searchParams.delete('step')
  url.searchParams.delete('pick')
  if (config) url.searchParams.set('config', config)
  url.searchParams.set('state', serializeProgress(state.content, state.build, config))
  if (state.repairRule) url.searchParams.set('repair', state.repairRule.id)
  else url.searchParams.delete('repair')
  if (state.guideOn) url.searchParams.delete('guide')
  else url.searchParams.set('guide', '0')
  return url
}
