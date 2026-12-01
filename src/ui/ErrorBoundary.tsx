import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert">
      <p>页面出错了，当前进度无法继续显示。</p>
      <button type="button" onClick={() => location.assign(location.pathname)}>从头开始</button>
    </main>
  }
}
