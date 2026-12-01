import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

export function PerfOverlay() {
  const gl = useThree(state => state.gl)
  const samples = useRef<number[]>([])
  useFrame(() => { samples.current.push(performance.now()) })

  useEffect(() => {
    const panel = document.createElement('pre')
    panel.className = 'perf-overlay'
    panel.setAttribute('aria-label', '渲染性能')
    gl.domElement.parentElement!.append(panel)
    function refresh() {
      const cutoff = performance.now() - 1000
      const times = samples.current
      let expired = 0
      while (expired < times.length && times[expired] < cutoff) expired++
      times.splice(0, expired)
      const count = times.length
      let longest = 0
      for (let i = 1; i < count; i++) longest = Math.max(longest, times[i] - times[i - 1])
      const average = count > 1 ? ((times[count - 1] - times[0]) / (count - 1)).toFixed(1) + ' ms' : '—'
      const { calls, triangles, frame } = gl.info.render
      const lines = [
        `帧率 ${count} 帧/秒`,
        `近 1 秒帧间隔　平均 ${average}　最长 ${count > 1 ? longest.toFixed(1) + ' ms' : '—'}`,
        `绘制调用 ${calls}　三角面 ${triangles}`,
        `几何体 ${gl.info.memory.geometries}　像素比 ${gl.getPixelRatio()}`,
        `累计渲染帧数 ${frame}`,
      ].join('\n')
      if (panel.textContent !== lines) panel.textContent = lines
    }
    refresh()
    // Read completed render counters even when the canvas is asleep.
    const timer = window.setInterval(refresh, 250)
    return () => {
      window.clearInterval(timer)
      panel.remove()
    }
  }, [gl])
  return null
}
