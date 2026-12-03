// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, extend } from '@react-three/fiber'
import { Box3, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, Scene, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { am5Content } from '../content/am5'
import { SlotMarker } from './SlotMarker'

extend({ Group, Mesh, PlaneGeometry, RingGeometry, MeshBasicMaterial })

it('draws the rear seat in socket XY and keeps the tower desk footprint in socket XZ', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const canvas = document.createElement('canvas'), scene = new Scene(), root = createRoot(canvas)
  const gl = { domElement: canvas, setSize() {}, setPixelRatio() {}, render() {} }
  try {
    await root.configure({ gl, scene, size: { left: 0, top: 0, width: 320, height: 300 }, frameloop: 'never' })
    for (const [id, normal] of [['case.rearFan', [0, 0, 1]], ['mb.cooler.towerDesk', [0, 1, 0]]] as const) {
      const slot = am5Content.slots.find(s => s.id === id)!
      await act(async () => { root.render(<SlotMarker slot={slot} />) })
      scene.updateMatrixWorld(true)
      const marker = scene.getObjectByName('slot-marker')!
      expect(marker.children).toHaveLength(5)
      const [fill, ...border] = marker.children as Mesh<PlaneGeometry, MeshBasicMaterial>[]
      expect(fill.geometry.parameters).toMatchObject({ width: slot.marker!.size[0], height: slot.marker!.size[1] })
      expect(new Vector3(0, 0, 1).transformDirection(fill.matrixWorld).dot(new Vector3(...normal))).toBeCloseTo(1)
      expect(fill.material.transparent).toBe(true)
      expect(fill.material.opacity).toBeLessThan(1)
      expect(border.every(mesh => mesh.material.opacity === 1)).toBe(true)
      const guideOpacity = fill.material.opacity
      await act(async () => { root.render(<SlotMarker slot={slot} preview />) })
      expect(fill.material.opacity).toBeGreaterThan(guideOpacity)
      for (const mesh of [fill, ...border]) {
        expect(mesh.material).toMatchObject({ side: DoubleSide, depthTest: false, depthWrite: false })
        expect(mesh.raycast).not.toBe(Mesh.prototype.raycast)
      }
    }
    for (const preview of [false, true]) {
      const socket = { ...am5Content.slots[0], matingFace: [.016, .007] as [number, number] }
      await act(async () => { root.render(<SlotMarker slot={socket} preview={preview} />) })
      scene.updateMatrixWorld(true)
      const border = scene.getObjectByName('slot-marker')!.children
      expect(border).toHaveLength(4)
      for (const bar of border) {
        const box = new Box3().setFromObject(bar)
        expect(box.containsPoint(new Vector3(0, .0001, 0))).toBe(false)
      }
    }
    const multiple = am5Content.slots.find(s => s.id === 'mb.screws')!
    await act(async () => { root.render(<SlotMarker slot={multiple} />) })
    const cueBounds = new Box3().setFromObject(scene.getObjectByName('slot-marker')!)
    for (const offset of multiple.snapOffsets!) expect(cueBounds.containsPoint(new Vector3(...offset))).toBe(true)
    const slot = am5Content.slots.find(s => s.id === 'bench.bracketDesk')!
    const ringWidth = () => {
      const mesh = scene.getObjectByName('slot-marker')!.children[0] as Mesh<RingGeometry>
      return mesh.geometry.parameters.outerRadius - mesh.geometry.parameters.innerRadius
    }
    await act(async () => { root.render(<SlotMarker slot={slot} />) })
    const guideWidth = ringWidth()
    await act(async () => { root.render(<SlotMarker slot={slot} preview />) })
    expect(ringWidth()).toBeGreaterThan(guideWidth)
  } finally {
    await act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
