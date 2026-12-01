export function createHintMessage(getHint: () => HTMLOutputElement | null, invalidate: () => void) {
  return (text: string, event?: MouseEvent) => {
    const label = getHint()
    if (!label) return
    if (!text || !event) {
      if (!label.hidden) {
        label.hidden = true
        invalidate()
      }
      return
    }
    label.hidden = false
    if (label.textContent !== text) label.textContent = text
    label.style.left = Math.max(4, Math.min(event.clientX + 14, window.innerWidth - label.offsetWidth - 4)) + 'px'
    label.style.top = Math.max(4, Math.min(event.clientY + 16, window.innerHeight - label.offsetHeight - 4)) + 'px'
    invalidate()
  }
}
