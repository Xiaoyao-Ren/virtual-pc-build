import { useState } from 'react'
import { buildList, configurationProblems, defaultSelection, flagshipSelection, gamingSelection, selectedParts, cpus, chassisOptions, coolers, memories, storageOptions, selectorGroups, systemPower, type BuildSelection } from '../content/catalog'
import { configHref } from '../app/config-route'
import './build-picker.css'

export function BuildPicker({ initialSelection, initialGuide, notice }: {
  initialSelection: BuildSelection; initialGuide: boolean; notice?: string
}) {
  const [selection, setSelection] = useState(initialSelection)
  const [guide, setGuide] = useState(initialGuide)
  const href = configHref(selection, guide)
  const power = systemPower(selection)
  const problems = configurationProblems(selection)
  const parts = selectedParts(selection)
  const chassis = chassisOptions[parts.chassis]
  return <main className="build-picker">
    <header className="picker-masthead">
      <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width="30" height="30" />
      <span>虚拟装机台</span>
    </header>
    <div className="picker-body">
      <section className="picker-choices" aria-labelledby="picker-title">
        <h1 id="picker-title">选择装机配置</h1>
        {notice && <p className="picker-notice" role="alert">{notice}</p>}
        <div className="picker-presets" role="group" aria-label="整机预设">
          <button type="button" onClick={() => setSelection(defaultSelection)}>原版入门</button>
          <button type="button" onClick={() => setSelection(gamingSelection)}>AMD 游戏机</button>
          <button type="button" onClick={() => setSelection(flagshipSelection)}>载入 i7 + RTX 5090 配置</button>
        </div>
        <div className="picker-specs">
          <label>处理器与主板<select name="cpu" value={parts.cpu} onChange={event => {
            const cpu = event.target.value as keyof typeof cpus
            setSelection({ ...parts, cpu, platform: cpus[cpu].platform })
          }}>{Object.entries(cpus).map(([id, cpu]) => <option value={id} key={id}>{cpu.name} · {cpu.platform === 'am5' ? 'B650' : 'Z790'}</option>)}</select></label>
          <label>CPU 散热<select name="cooler" value={parts.cooler} onChange={event => setSelection({ ...parts, cooler: event.target.value as keyof typeof coolers })}>
            {Object.entries(coolers).map(([id, cooler]) => <option key={id} value={id}>{cooler.detail} · {cooler.name}</option>)}
          </select></label>
          <label>内存套装<select name="memory" value={parts.memory} onChange={event => setSelection({ ...parts, memory: event.target.value as keyof typeof memories })}>
            {Object.entries(memories).map(([id, memory]) => <option key={id} value={id}>{memory.name}</option>)}
          </select></label>
          <label>存储组合<select name="storage" value={parts.storage} onChange={event => setSelection({ ...parts, storage: event.target.value as keyof typeof storageOptions })}>
            {Object.entries(storageOptions).map(([id, disk]) => <option key={id} value={id}>{disk.detail} · {disk.name}</option>)}
          </select></label>
        </div>
        {selectorGroups.map(group => <fieldset key={group.key} className="part-group">
          <legend>{group.label}</legend>
          <div className={'part-options part-options-' + group.key}>{group.options.map(option => <label className="part-option" key={option.id}>
            <input type="radio" name={group.key} value={option.id} checked={parts[group.key] === option.id}
              onChange={() => setSelection(current => ({ ...current, [group.key]: option.id }))} />
            <span className="part-check" aria-hidden="true" />
            <img className="part-photo" src={option.image} alt="" width="200" height="108" />
            <strong>{option.name}</strong>
            <small>{option.detail}</small>
          </label>)}</div>
        </fieldset>)}
      </section>
      <aside className="picker-summary" aria-labelledby="summary-title">
        <div className="picker-case">
          <img src={chassis.image} alt="" width="160" height="120" />
          <div><small>机箱</small><strong>{chassis.name}</strong><span>{chassis.finish}</span></div>
        </div>
        <div className="picker-checkout">
          <h2 id="summary-title">整机清单</h2>
          <dl className="build-list">
            {buildList(selection).map(([label, name]) => <div key={label}><dt>{label}</dt><dd>{name}</dd></div>)}
          </dl>
          <dl className="power-readout" aria-label="电源功率">
            <div><dt>{parts.gpu === 'rtxpro6000' ? '本演练选用电源' : '显卡厂商建议电源'}</dt><dd>{power.recommended} <small>W</small></dd></div>
            <div><dt>所选额定功率</dt><dd>{power.rated} <small>W</small></dd></div>
          </dl>
          {parts.gpu === 'rtxpro6000' && <p>本演练选用 {memories[parts.memory].moduleGB * 2} GB 系统内存，止于 BIOS。NVIDIA 要求系统内存至少等于 96 GB 显存，建议配备 192 GB。<a href="https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=4">安装指南第 4 页</a></p>}
          {problems.length > 0 && <div className="picker-problems" aria-live="polite">
            {problems.map(problem => <div key={problem.label}><p>{problem.reason}</p>
              <button type="button" onClick={() => setSelection(current => ({ ...current, ...problem.change }))}>{problem.label}</button>
              {problem.alternative && <button type="button" onClick={() => setSelection(current => ({ ...current, ...problem.alternative!.change }))}>{problem.alternative.label}</button>}</div>)}
          </div>}
          <label className="picker-guide"><input type="checkbox" checked={guide} onChange={event => setGuide(event.target.checked)} />开启安装引导</label>
          {problems.length ? <button className="start-build" type="button" disabled>调整配置后开始装机</button>
            : <a className="start-build" href={href}>开始装机 <span aria-hidden="true">→</span></a>}
        </div>
      </aside>
    </div>
  </main>
}
