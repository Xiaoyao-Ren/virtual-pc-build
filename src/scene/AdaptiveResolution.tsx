import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const frameBudgetMs = 1000 / 60
const windowFrames = 60

export function AdaptiveResolution({ low, setLow }: { low: boolean; setLow(low: boolean): void }) {
  const sample = useRef({ lastEnd: -Infinity, frames: 0, qualifying: 0 })
  useFrame(({ gl, scene, camera }) => {
    const start = performance.now()
    gl.render(scene, camera)
    const end = performance.now()
    const cost = end - start
    const window = sample.current
    if (start - window.lastEnd > 100) {
      window.frames = 0
      window.qualifying = 0
    }
    window.lastEnd = end
    window.frames++
    if (low ? cost < frameBudgetMs / 2 : cost > frameBudgetMs) window.qualifying++
    if (window.frames === windowFrames) {
      if (window.qualifying >= windowFrames * 0.75) setLow(!low)
      window.frames = 0
      window.qualifying = 0
    }
  }, 1) // Positive priority takes over R3F's single draw after controls and animations update.
  return null
}
