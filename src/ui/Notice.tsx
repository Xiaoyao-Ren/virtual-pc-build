import { useEffect } from 'react'
import { useStore, type StoreApi } from 'zustand'
import type { AppState } from '../app/store'

export function Notice({ store }: { store: StoreApi<AppState> }) {
  const notice = useStore(store, state => state.notice)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function refresh({ notice, clearNotice }: AppState) {
      clearTimeout(timer)
      if (notice) timer = setTimeout(clearNotice, 3000)
    }
    refresh(store.getState())
    const unsubscribe = store.subscribe(refresh)
    return () => { unsubscribe(); clearTimeout(timer) }
  }, [store])
  return <div className="notice" role="status">{notice &&
    <button onClick={store.getState().clearNotice} aria-label={`${notice} 点击关闭`}>{notice}　×</button>
  }</div>
}
