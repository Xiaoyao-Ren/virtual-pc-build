import { useState } from 'react'
import { isSoundEnabled, setSoundEnabled } from '../scene/sound'

export function SoundToggle() {
  const [enabled, setEnabled] = useState(isSoundEnabled)
  return <button type="button" aria-pressed={enabled} onClick={() => {
    const next = !enabled
    setSoundEnabled(next)
    setEnabled(next)
  }}>{enabled ? '声音：开' : '声音：关'}</button>
}
