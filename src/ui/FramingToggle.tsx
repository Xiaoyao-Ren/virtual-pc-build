import type { FramingKind } from '../engine/types'

import type { RearFocus } from '../scene/bench-camera'

const shots: [FramingKind, RearFocus | undefined, string][] = [
  ['power', undefined, '开机总览'], ['powerRear', 'psu.ac', '机尾电源'],
  ['powerRear', 'outputs', '机尾视频接口'], ['powerRear', 'gpu.hdmi', '显卡 HDMI'], ['powerRear', 'mb.hdmi', '主板 HDMI'],
  ['powerRear', 'acPlug', '交流线头'], ['powerRear', 'hdmiPlug', 'HDMI 线头'],
  ['powerTop', undefined, '机顶按钮'], ['powerScreen', undefined, '读屏'],
]

export function FramingToggle({ value, focus, onChange }: { value: FramingKind; focus?: RearFocus; onChange(kind: FramingKind, focus?: RearFocus): void }) {
  return <div className="framing-toggle" role="group" aria-label="取景">
    <button type="button" aria-pressed={value === 'board'} onClick={() => onChange('board')}>主板</button>
    <button type="button" aria-pressed={value === 'case'} onClick={() => onChange('case')}>机箱</button>
    <button type="button" aria-pressed={value === 'rear'} onClick={() => onChange('rear')}>机尾</button>
    <select aria-label="开机取景" value={shots.findIndex(([kind, target]) => kind === value && (!target || target === focus))}
      onChange={event => { const [kind, target] = shots[Number(event.target.value)]; onChange(kind, target) }}>
      <option disabled value={-1}>开机取景</option>
      {shots.map(([, , label], i) => <option key={label} value={i}>{label}</option>)}
    </select>
  </div>
}
