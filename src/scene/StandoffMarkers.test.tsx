// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Object3D } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content } from '../content/am5'
import { atxHoles } from '../content/am5/case'
import { put, turns } from '../content/am5/cooler'
import { demoState } from '../engine/presets'
import { createDragStore } from './drag'
import { StandoffMarkers } from './StandoffMarkers'

const invalidate = vi.fn()
vi.mock('@react-three/fiber', () => ({
  createPortal: (children: ReactElement<{ children: ReactNode }>, socket: Object3D) =>
    <output data-slot={socket.name} data-color={Children.toArray(children.props.children)
      .filter(child => isValidElement<{ color?: string }>(child) && child.type === 'meshBasicMaterial')
      .map(child => (child as ReactElement<{ color: string }>).props.color).join('')} />,
  useThree: (select: (state: { invalidate: typeof invalidate }) => unknown) => select({ invalidate }),
}))

it('mounts at the tray sockets only during board drags and requests one frame on each visibility change', () => {
  const nodes = new Map([...atxHoles, 'B'].map(hole => {
    const socket = new Object3D()
    socket.name = 'SLOT_case.hole.' + hole
    return [socket.name, socket] as const
  }))
  const drag = createDragStore()
  // An unavailable socket should simply omit that ring.
  nodes.delete('SLOT_case.hole.J')
  const pick = (id: string) => act(() => {
    const part = am5Content.parts.find(p => p.id === id)!
    drag.getState().begin(part, new PointerEvent('pointerdown', { isPrimary: true, button: 0 }))
  })
  const build = demoState(am5Content, { base: 's.boardIntoCase', actions: [
    ...turns('case.hole.F', 2, 1, 0), put('standoff.F', 'case.hole.B'), ...turns('case.hole.B', 1),
    ...turns('case.hole.H', 2, 1, 0), put('standoff.H', 'case.hole.F'), ...turns('case.hole.F', 1, 2, 3),
  ] })
  render(<StandoffMarkers build={build} drag={drag} nodes={nodes} />)
  pick('glassPanel')
  expect(screen.queryAllByRole('status')).toHaveLength(0)
  act(() => drag.getState().end())
  expect(invalidate).not.toHaveBeenCalled()
  pick('motherboard')
  expect(screen.getAllByRole('status').map(marker => marker.dataset.slot)).toEqual([...nodes.keys()])
  const colors = new Map(screen.getAllByRole('status').map(marker => [marker.dataset.slot, marker.dataset.color]))
  expect(new Set(['F', 'H', 'B', 'K'].map(hole => colors.get('SLOT_case.hole.' + hole))).size).toBe(4)
  expect(invalidate).toHaveBeenCalledTimes(1)
  act(() => drag.getState().end())
  expect(screen.queryAllByRole('status')).toHaveLength(0)
  expect(invalidate).toHaveBeenCalledTimes(2)
})
