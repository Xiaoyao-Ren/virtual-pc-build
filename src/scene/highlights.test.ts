// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { Group, Mesh, MeshStandardMaterial } from 'three'
import { expect, it, vi } from 'vitest'
import { useHighlights } from './highlights'

it('reuses highlight materials for the same handles and disposes them when guidance changes', () => {
  const root = new Group()
  const original = new MeshStandardMaterial()
  const a = new Mesh(undefined, original), b = new Mesh(undefined, original)
  root.add(a, b)
  const model = { root, nodes: new Map([['A', a], ['B', b]]), meshes: [a, b] }
  const invalidate = vi.fn()
  const { rerender, unmount } = renderHook((names: string[]) => useHighlights(model, names, invalidate),
    { initialProps: ['A', 'B'] })
  const lit = a.material
  const dispose = vi.spyOn(lit, 'dispose')
  expect(lit).not.toBe(original)
  rerender(['B', 'A', 'A'])
  expect(invalidate).toHaveBeenCalledTimes(1)
  expect(a.material).toBe(lit)
  expect(b.material).toBe(lit)
  expect(dispose).not.toHaveBeenCalled()
  rerender([])
  expect(invalidate).toHaveBeenCalledTimes(2)
  expect(a.material).toBe(original)
  expect(b.material).toBe(original)
  expect(dispose).toHaveBeenCalledTimes(1)
  unmount()
})
