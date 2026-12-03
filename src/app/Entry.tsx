import { lazy, Suspense } from 'react'
import { resolveBuildRoute } from './config-route'
import { readUrlParams } from './url'
import { BuildPicker } from '../ui/BuildPicker'

const BenchSession = lazy(() => import('./BenchSession'))

export function Entry({ search }: { search: string }) {
  const route = resolveBuildRoute(search)
  const params = readUrlParams(search)
  if (route.view === 'picker') {
    return <BuildPicker initialSelection={route.selection} initialGuide={params.guide} notice={route.notice} />
  }
  return <Suspense fallback={<p className="session-loading" role="status">正在打开装机台…</p>}>
    <BenchSession selection={route.selection} params={params} />
  </Suspense>
}
