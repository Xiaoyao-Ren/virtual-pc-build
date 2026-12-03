import { useRef, useState } from 'react'
import type { StoreApi } from 'zustand'
import { configHref, encodeConfig } from '../app/config-route'
import { progressUrl } from '../app/progress-link'
import type { AppState } from '../app/store'
import { buildList, selectedParts, chassisOptions, type BuildSelection } from '../content/catalog'
import { releaseActions } from '../engine/holds'

export function BuildMenu({ store, selection }: { store: StoreApi<AppState>; selection: BuildSelection }) {
  const chassis = chassisOptions[selectedParts(selection).chassis]
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const linkField = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState('')
  const [copied, setCopied] = useState(false)
  const [manualCopy, setManualCopy] = useState(false)
  function open() {
    const state = store.getState()
    const stable = !releaseActions(state.content, state.build).length
    setProgress(stable ? progressUrl(state, encodeConfig(selection)).href : '')
    setCopied(false)
    setManualCopy(false)
    dialog.current?.showModal()
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(progress)
      setCopied(true)
    } catch {
      setManualCopy(true)
      linkField.current?.focus()
      linkField.current?.select()
    }
  }
  return <>
    <button type="button" ref={trigger} onClick={open} aria-haspopup="dialog">配置</button>
    <dialog className="build-dialog" ref={dialog} aria-labelledby="active-build-title" onClose={() => trigger.current?.focus()}>
      <h2 id="active-build-title">本机配置</h2>
      <dl><div><dt>机箱</dt><dd>{chassis.name} · {chassis.finish}</dd></div>
        {buildList(selection).map(([label, name]) => <div key={label}><dt>{label}</dt><dd>{name}</dd></div>)}</dl>
      <label htmlFor="current-progress">进度链接</label>
      {progress ? <>
        <input id="current-progress" ref={linkField} type="text" readOnly value={progress} onFocus={event => event.target.select()} />
        <button type="button" onClick={copyLink}>复制进度链接</button>
        <small role="status">{copied ? '已复制' : manualCopy ? '请手动复制上方链接' : ''}</small>
      </> : <p>完成当前连续动作后即可保存进度。</p>}
      <div className="build-dialog-actions">
        <a href={configHref(selection, store.getState().guideOn, 'picker')} onClick={() => {
          if (progress) history.replaceState(null, '', progress)
        }}>重新选配</a>
        <button type="button" onClick={() => dialog.current?.close()}>继续装机</button>
      </div>
    </dialog>
  </>
}
