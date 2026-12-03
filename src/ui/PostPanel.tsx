import { memo, useContext, useEffect, useLayoutEffect, useRef } from 'react'
import { useStore, type StoreApi } from 'zustand'
import { canDispatchPowerCommand, type AppState } from '../app/store'
import { modelPlacement } from '../engine/poses'
import { evalCond } from '../engine/cond'
import { postLeds, PostTimelineContext, PostTimelineProvider, type PostTimeline } from '../scene/post-timeline'
import { fanErrorLines, firmwareDrives } from '../scene/monitor-screen'
import type { BuildState, Content, PostResult, PostRuleDef, SourceRef } from '../engine/types'

const stoppedTitles = { power: '按开机键没有反应', CPU: '自检停在 CPU', DRAM: '自检停在内存',
  VGA: '独显没有画面', BOOT: '自检停在启动设备', bios: '自检未通过' }

function resultTitle(post: PostResult, screen: PostTimeline['screen']) {
  if (post.outcome === 'paused') return '模拟在通电前停下'
  if (post.outcome === 'no-display') return '独显没有画面'
  if (post.fatal?.id === 'post.noEps') return post.fatal.message.replace(/。$/, '')
  if (post.outcome === 'no-power') return '按开机键没有反应'
  if (post.fatal) return post.stage ? stoppedTitles[post.stage] : '自检未通过'
  if (screen === 'fan-error') return 'CPU 风扇转速报错'
  return screen === 'bios' ? '进入 BIOS' : '没有画面'
}

function Sources({ label, content, refs }: { label: string; content: Content; refs: SourceRef[] }) {
  return <details><summary>{label}</summary>
    {refs.map(({ id, note }) => {
      const source = content.sources.find(source => source.id === id)
      return source && <a key={id + (note ?? '')} href={source.url} target="_blank" rel="noreferrer">{source.title}{note && ' · ' + note}</a>
    })}
  </details>
}

function RuleItem({ rule, content, repair, check }: { check?: boolean; rule: PostRuleDef; content: Content; repair: AppState['repair'] }) {
  return <li data-rule={rule.id}>
    <small>{check ? '装配检查' : rule.outcome === 'paused' ? '通电前检查' : rule.severity === 'fatal' ? '排查' : '装配提醒'} · {rule.certainty === 'confirmed' ? '已确认' : '提示'}</small>
    <p><strong>{rule.message}</strong></p>
    <p>{rule.explanation}</p>
    <Sources label="资料出处" content={content} refs={rule.sources} />
    <button onClick={() => repair(rule.id)}>排错</button>
  </li>
}

function Readout({ timeline, content, repair, confirmF1, displayNote }: {
  timeline: PostTimeline; content: Content; repair: AppState['repair']; confirmF1: AppState['confirmF1']; displayNote?: string
}) {
  const { lit, checking, post, screen: image, training, f1Confirmed, displayHint } = timeline
  const breaks = !timeline.build.flags['power.on'] ? content.power?.breaks?.filter(row => !evalCond(row.ready, timeline.build)) : undefined
  const disks = image === 'bios' ? firmwareDrives(content.bios, timeline.build).filter(disk => disk.detected) : undefined
  const rules = post.fatal ? [post.fatal, ...post.warnings] : post.warnings
  return <div className="post-readout">
    <h3 aria-live="polite">{checking ? '正在自检' : resultTitle(post, image)}</h3>
    <ol className="post-leds" aria-label="Q-LED 指示灯">{postLeds.map(led =>
      <li key={led} data-led={led} aria-current={lit === led ? 'step' : undefined}>{led}</li>)}</ol>
    {post.fatal?.id === 'post.noAc' && <p>主机没有获得启动所需的电源。</p>}
    {post.outcome === 'no-post' && <p>本次故障的风扇转动状态未模拟。</p>}
    {post.outcome === 'ok' || post.outcome === 'no-display' ? <p>已接线并固定的风扇以慢速演示。本演练让已接妥供电的显卡风扇慢转，方便观察。真机轻载时可停扇，不能单靠风扇判断供电是否正常。</p> : null}
    {training && <div role="status">
      <p>首次或更换内存配置后可能较久无画面，请先等待。</p>
      <small>本演练的训练黄灯和时长均为示意。</small>
      {content.bios?.sources && <Sources label="内存训练依据" content={content} refs={content.bios.sources.training} />}
    </div>}
    <section className="post-monitor" aria-label="显示器画面">
      {image === 'none' && <span>黑屏</span>}
      {image === 'no-signal' && <span>无信号</span>}
      {image === 'fan-error' && <>
        {fanErrorLines.map(line => <p key={line} lang="en">{line}</p>)}
        <button onClick={confirmF1}>按 F1</button>
      </>}
      {image === 'bios' && <><strong>BIOS</strong> 教学简图{f1Confirmed && post.screen === 'fan-error' && <p>CPU_FAN 未检测到转速</p>}</>}
    </section>
    {image === 'no-signal' && <p>“无信号”是显示器自身的提示，因机型而异。</p>}
    {image === 'no-signal' && post.outcome === 'no-display' && !displayNote && displayHint && <>
      <p>{displayHint.message}</p>
      <Sources label="主板显示输出依据" content={content} refs={displayHint.sources} />
    </>}
    {image === 'fan-error' && <p>提示 · F1 错误画面为教学重绘。未检测到 CPU_FAN 转速时，固件可能报错并等待 F1。按屏幕提示按 F1 进入设置，在 Monitor 核对转速，未检测到时可能显示 N/A。</p>}
    {image === 'bios' && <>
      {disks && <section aria-label="固件存储识别">
        <h4>已识别的硬盘</h4>
        {disks.length ? <ul>{disks.map(disk => <li key={disk.label}>{disk.label} · {disk.model}</li>)}</ul> : <p>未检测到硬盘。</p>}
        <p>本演练使用空盘，没有可引导的操作系统。</p>
      </section>}
      <p>真机开机时按 Del 或 F2 进入，本演练自动进入。遇到风扇转速报错时先按 F1。</p>
      {content.bios?.sources && <Sources label="Q-LED 顺序、颜色与 BIOS 简图的出处" content={content} refs={content.bios.sources.firmware} />}
    </>}
    {!!breaks?.length && <>
      <h4>启动供电链的断点</h4>
      <ul>{breaks.map(row => <li key={row.message}>{row.message}</li>)}</ul>
    </>}
    {!checking && displayNote && <p>{displayNote}</p>}
    {!checking && rules.length > 0 && <ul className="post-rules" aria-label="自检诊断">{rules.map(rule =>
      <RuleItem key={rule.id} rule={rule} content={content} repair={repair} />)}</ul>}
    {!checking && !!post.checks?.length && <>
      <h4>另外还要检查</h4>
      <ul className="post-rules">{post.checks.map(rule =>
        <RuleItem key={rule.id} rule={rule} content={content} repair={repair} check />)}</ul>
    </>}
  </div>
}

type PanelProps = { store: StoreApi<AppState>; repairAction?: string }

const PowerAssist = memo(function PowerAssist({ store, build, repairAction }: PanelProps & { build: BuildState }) {
  const { content, dispatch } = store.getState()
  const repairRevision = useStore(store, state => state.repairRevision)
  const details = useRef<HTMLDetailsElement>(null)
  const lastRequest = useRef(repairRevision)
  useLayoutEffect(() => {
    const requested = repairRevision !== lastRequest.current
    lastRequest.current = repairRevision
    const target = details.current?.querySelector<HTMLButtonElement>('button[aria-current="step"]')
    if (!target || !details.current) return
    details.current.open = true
    if (requested || details.current.contains(document.activeElement)) target.focus()
  }, [repairAction, repairRevision])

  return <details className="post-assist" ref={details}><summary>辅助操作</summary>
    <div className="post-actions">{content.actions.filter(action => content.power?.allowedActions.includes(action.id)).map(action => {
      const head = action.cableHead
      const sameSocket = head && (modelPlacement(content, build, head.part)?.slot ?? null) === head.target
      const switchPosition = action.set['power.switch']
      const samePosition = switchPosition !== undefined && switchPosition === build.flags['power.switch']
      const unavailable = sameSocket || samePosition || !canDispatchPowerCommand(content, build, action.id)
      return <button key={action.id} aria-disabled={unavailable}
        aria-current={repairAction === action.id ? 'step' : undefined}
        onClick={() => { if (!unavailable) dispatch({ type: 'do', action: action.id }) }}>{action.label}</button>
    })}</div>
  </details>
})

export function PostPanel(props: PanelProps) {
  return <PostTimelineProvider store={props.store}><PostControls {...props} /></PostTimelineProvider>
}

function PostControls({ store, repairAction }: PanelProps) {
  const timeline = useContext(PostTimelineContext)!
  const { build, post: result } = timeline
  const content = useStore(store, state => state.content)
  const { repair, confirmF1 } = store.getState()
  useEffect(() => {
    if (timeline.screen !== 'fan-error') return
    function keyDown(event: KeyboardEvent) {
      if (event.key !== 'F1' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      confirmF1()
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  }, [timeline.screen, confirmF1])

  const attempted = build.flags['power.attempt'] || build.flags['power.on']
  const mounting = attempted || !build.flags['power.ac'] ? [] : content.postRules.filter(rule => rule.inspectBeforeBoot && evalCond(rule.when, build))
  const output = modelPlacement(content, build, 'hdmiPlug')?.slot
  let displayNote: string | undefined
  if (result.outcome === 'ok' && !output) displayNote = '显示线未接。'
  const boardDisplay = output === 'mb.dp' ? 'DP' : 'HDMI'
  const onBoard = output === 'mb.hdmi' || output === 'mb.dp'
  if (result.outcome === 'ok' && result.screen !== 'no-signal' && content.bios?.integratedGraphics && onBoard && !build.placements.gpu) {
    displayNote = '未安装独显。主板 ' + boardDisplay + ' 使用 ' + content.bios.cpu + ' 核显输出。'
  }
  if (onBoard && result.screen === 'no-signal' && content.bios?.integratedGraphics === false) {
    displayNote = content.bios.cpu + ' 需要独立显卡输出。装好显卡并接好供电后，将 ' + boardDisplay + ' 线接到显卡挡板。'
  }
  return <section className="post-panel" aria-label="开机自检">
    <h2>开机自检</h2>
    <PowerAssist store={store} build={build} repairAction={repairAction} />
    {!!mounting.length && <section aria-label="箱内固定检查">
      <h3>箱内固定检查</h3>
      <ul className="post-rules">{mounting.map(rule => <RuleItem key={rule.id} rule={rule} content={content} repair={repair} check />)}</ul>
    </section>}
    {attempted && <Readout timeline={timeline} content={content} repair={repair} confirmF1={confirmF1} displayNote={displayNote} />}
  </section>
}
