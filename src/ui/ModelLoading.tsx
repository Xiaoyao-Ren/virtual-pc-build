import { preloadModels, useModelCounts, useModelsReady } from '../scene/model-cache'

export function ModelLoading({ urls, first }: { urls: string[]; first: string[] }) {
  const { ready, failed } = useModelCounts(urls)
  const interactive = useModelsReady(first)
  if (ready === urls.length) return null
  return <div className={'model-loading' + (interactive || failed ? ' compact' : '')}>
    <span>模型已加载 {ready} / {urls.length}</span>
    <progress role="progressbar" aria-valuemin={0} aria-valuenow={ready} aria-valuemax={urls.length} aria-label="模型加载进度" value={ready} max={urls.length} />
    {failed > 0 && <div className="model-failure">
      <span role="status">有 {failed} 个模型没加载出来</span>
      <button type="button" onClick={() => preloadModels(urls, first, true)}>重试</button>
    </div>}
  </div>
}
