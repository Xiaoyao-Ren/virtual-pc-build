// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Scene, PerspectiveCamera } from 'three'
import { am5Content } from '../content/am5'
import { createDragStore } from '../scene/drag'
import { WalkthroughProbe } from './WalkthroughProbe'

vi.mock('@react-three/fiber', () => ({ useThree: () => ({ scene: new Scene(), camera: new PerspectiveCamera(), gl: {} }) }))

it.each(['', '?e2e=0', '?e2e=1'])('mounts a frozen, read-only probe only for the explicit flag (%s)', query => {
  history.replaceState(null, '', '/' + query)
  const mounted = render(<WalkthroughProbe content={am5Content} drag={createDragStore()} guidance={{ highlight: [], cues: [], arrows: [] }}
    poses={{}} cameraReadyRef={{ current: true }} pressedRef={{ current: null }} />)
  try {
    expect('__bench' in window).toBe(query === '?e2e=1')
    if (query) {
      const descriptor = Object.getOwnPropertyDescriptor(window, '__bench')
      if (query === '?e2e=1') {
        expect(descriptor?.writable).toBe(false)
        expect(Object.isFrozen(descriptor?.value)).toBe(true)
      }
    }
  } finally { mounted.unmount(); history.replaceState(null, '', '/') }
  expect('__bench' in window).toBe(false)
})
