import { useState } from 'react'
import App from '../App'
import { buildContent, type BuildSelection } from '../content/builds'
import { DebugPage } from '../debug/DebugPage'
import { encodeConfig } from './config-route'
import { resolveStartState } from './start'
import { createAppStore } from './store'
import type { readUrlParams } from './url'

export default function BenchSession({ selection, params }: {
  selection: BuildSelection; params: ReturnType<typeof readUrlParams>
}) {
  const [content] = useState(() => buildContent(selection))
  const [store] = useState(() => createAppStore(content, resolveStartState(content, params), params.guide))
  return params.debug
    ? <DebugPage content={content} config={encodeConfig(selection)} />
    : <App store={store} selection={selection} />
}
