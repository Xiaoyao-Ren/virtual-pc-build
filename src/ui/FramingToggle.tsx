import { useSyncExternalStore } from 'react'
import type { FramingKind, StepDef } from '../engine/types'
import type { RearFocus } from '../scene/bench-camera'

const shots: [FramingKind, RearFocus | undefined, string][] = [
  ['power', undefined, '开机总览'], ['powerRear', 'psu.ac', '机尾电源'],
  ['powerRear', 'outputs', '机尾视频接口'], ['powerRear', 'gpu.hdmi', '显卡 HDMI'], ['powerRear', 'gpu.hdmi2', '显卡 HDMI 2'], ['powerRear', 'mb.hdmi', '主板 HDMI'],
  ['powerRear', 'acPlug', '交流线头'], ['powerRear', 'hdmiPlug', 'HDMI 线头'],
  ['powerTop', undefined, '机顶按钮'], ['powerScreen', undefined, '读屏'],
]

const compactLayout = typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 900px)') : undefined
function subscribeLayout(change: () => void) {
  compactLayout?.addEventListener('change', change)
  return () => compactLayout?.removeEventListener('change', change)
}
const isCompact = () => compactLayout?.matches ?? false

const primaryViews: [FramingKind, string][] = [['board', '主板'], ['case', '机箱'], ['rear', '机尾']]

export function FramingToggle({ value, focus, secondGpuHdmi, inspection, onChange }: {
  inspection?: { id: string; steps: StepDef[]; change(id: string): void }
  value: FramingKind; focus?: RearFocus; secondGpuHdmi?: boolean; onChange(kind: FramingKind, focus?: RearFocus): void }) {
  const compact = useSyncExternalStore(subscribeLayout, isCompact, () => false)
  const selectedShot = shots.findIndex(([kind, target]) => kind === value && (!target || target === focus))
  const shotOptions = shots.map(([, target, label], i) => (target !== 'gpu.hdmi2' || secondGpuHdmi) &&
    <option key={label} value={i}>{target === 'gpu.hdmi' && secondGpuHdmi ? '显卡 HDMI 1' : label}</option>)
  const stepOptions = inspection?.steps.map(step => <option key={step.id} value={step.id}>{step.title}</option>)
  function select(value: string) {
    if (value.startsWith('s.')) { inspection?.change(value); return }
    const primary = primaryViews.find(([kind]) => kind === value)
    if (primary) { onChange(primary[0]); return }
    const shot = shots[Number(value)]
    if (shot) onChange(shot[0], shot[1])
  }
  const currentView = primaryViews.find(([kind]) => kind === value)
  const active = inspection?.id || (selectedShot >= 0 ? selectedShot : currentView?.[0] ?? '')
  return <div className="framing-toggle" role="group" aria-label="取景">
    {compact ? (
      <select aria-label="场景取景" value={active} onChange={event => select(event.target.value)}>
        <option disabled value="">切换取景</option>
        <optgroup label="工作台">{primaryViews.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</optgroup>
        <optgroup label="开机取景">{shotOptions}</optgroup>
        {inspection && <optgroup label="查看安装位置">{stepOptions}</optgroup>}
      </select>
    ) : <>
      {primaryViews.map(([kind, label]) => <button key={kind} type="button"
        aria-pressed={value === kind} onClick={() => onChange(kind)}>{label}</button>)}
      <select aria-label="开机取景" value={selectedShot} onChange={event => select(event.target.value)}>
        <option disabled value={-1}>开机取景</option>
        {shotOptions}
      </select>
      {inspection && <select aria-label="查看安装位置" title="切换镜头，保留装机进度" value={inspection.id} onChange={e => inspection.change(e.target.value)}>
        <option value="">查看安装位置</option>
        {stepOptions}
      </select>}
    </>}
  </div>
}
