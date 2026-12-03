import { activeMistakes } from '../engine/mistakes'
import { evaluatePost } from '../engine/post'
import { demoState } from '../engine/presets'
import { serializeProgress } from '../engine/serialize'
import type { Content, MistakeDef, PostRuleDef } from '../engine/types'

type Rule = MistakeDef | PostRuleDef

function inspectDemo(content: Content, rule: Rule, config?: string) {
  try {
    const state = demoState(content, rule.demo)
    const params = new URLSearchParams({ state: serializeProgress(content, state, config) })
    if (config) params.set('config', config)
    const href = '?' + params
    if ('severity' in rule) {
      const post = evaluatePost(content, state)
      const triggered = [post.fatal, ...post.warnings, ...post.checks ?? []].some(item => item?.id === rule.id)
      return { triggered, href, post }
    }
    return { triggered: activeMistakes(content, state).some(item => item.id === rule.id), href }
  } catch (error) {
    return { triggered: false, error: error instanceof Error ? error.message : String(error) }
  }
}

const cellStyle = { padding: '.65rem', borderBottom: '1px solid #cbd7d4' }

export function DebugPage({ content, config }: { content: Content; config?: string }) {
  const sources = new Map(content.sources.map(source => [source.id, source]))
  return <main style={{ padding: '1rem', overflowX: 'auto' }}>
    <h1>规则调试页</h1>
    <table style={{ borderCollapse: 'collapse', textAlign: 'start', lineHeight: 1.5 }}>
      <thead><tr>
        {['规则标识', '提示与说明', '确定性', '开机自检', '资料出处', '演示结果'].map(title =>
          <th key={title} scope="col" style={cellStyle}>{title}</th>)}
      </tr></thead>
      <tbody>{[...content.mistakes, ...content.postRules].map(rule => {
        const post = 'severity' in rule
        const result = inspectDemo(content, rule, config)
        return <tr key={`${post ? 'post' : 'mistake'}:${rule.id}`} style={{ verticalAlign: 'top' }}>
          <th scope="row" style={cellStyle}><code>{rule.id}</code></th>
          <td style={cellStyle}>{post ? <><strong>{result.post?.warnings.find(row => row.id === rule.id)?.message ?? rule.message}</strong><div>{rule.explanation}</div></> : rule.hint}</td>
          <td style={cellStyle}>{rule.certainty === 'confirmed' ? '已确认' : '提示'}（{rule.certainty}）</td>
          <td style={cellStyle}>{post ? <>
            <div>严重性：{rule.severity}</div>
            <div>声明结果：{rule.outcome}</div><div>声明指示灯：{rule.led ?? '—'}</div>
            {result.post && <>
              <strong>实际求值</strong>
              <div>结果：{result.post.outcome}</div><div>阶段：{result.post.stage ?? '未注明'}</div>
              <div>指示灯：{result.post.led ?? '—'}</div><div>画面：{result.post.screen}</div>
              {result.post.outcome === 'paused' && <div>模拟在通电前停下</div>}
              {result.post.fatal?.id === 'post.noAc' && <div>主机没有获得启动所需的电源。</div>}
              {result.post.outcome === 'no-post' && <div>本次故障的风扇转态未模拟。</div>}
              {result.post.outcome === 'no-display' && <div>独显没有画面</div>}
              {result.post.checks?.map(check => <div key={check.id}>另需检查：{check.message}</div>)}
            </>}
          </> : '—'}</td>
          <td style={cellStyle}>{rule.sources.map((ref, index) => {
            const source = sources.get(ref.id)
            return <div key={`${ref.id}:${index}`}>{source ? <a href={source.url}>{source.title}</a> : ref.id}</div>
          })}</td>
          <td style={cellStyle}>
            <strong style={{ whiteSpace: 'nowrap', padding: '.1rem .45rem', borderRadius: '.4rem', background: result.triggered ? '#deefe5' : '#ffe4c0' }}>
              {result.triggered ? '通过' : '未触发'}
            </strong>
            {result.error && <div>{result.error}</div>}
            {result.href && <div><a href={result.href}>打开演示</a></div>}
          </td>
        </tr>
      })}</tbody>
    </table>
  </main>
}
