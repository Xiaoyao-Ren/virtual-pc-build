import { Matrix4, Object3D, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { bindPose } from './pose-node'

it('reports rest, movement to a new target, and the exact settled pose', () => {
  const node = new Object3D()
  const pivot = bindPose(node)
  pivot.setTarget({}, true)
  expect(pivot.advance(1 / 60)).toBe(true)
  pivot.setTarget({ pos: [0, 0.01, 0], rot: [{ axis: 'x', deg: 30 }] }, false)
  expect(pivot.advance(1 / 60)).toBe(false)
  expect(node.position.y).toBeGreaterThan(0)
  for (let i = 0; i < 90; i++) pivot.advance(1 / 60)
  expect(pivot.advance(1 / 60)).toBe(true)
  expect(node.position.y).toBe(0.01)
  expect(node.rotation.x).toBeCloseTo(Math.PI / 6)
  pivot.override({})
  expect(pivot.advance(1 / 60)).toBe(true)
  pivot.release()
  expect(pivot.advance(1 / 60)).toBe(false)
})

it('refreshes a home target when the board moves, leaving a local target attached', () => {
  const root = new Object3D(), parked = new Object3D(), mounted = new Object3D()
  root.add(parked, mounted)
  const home = { root, homeWorld: new Matrix4() }
  const a = bindPose(parked, home), b = bindPose(mounted, home)
  a.setTarget({ pos: [0.1, 0, 0], anchor: 'home' }, true)
  b.setTarget({ pos: [0.1, 0, 0] }, true)
  root.position.x = 0.5
  expect(a.refresh()).toBe(true)
  expect(a.refresh()).toBe(false)
  expect(b.refresh()).toBe(false)
  expect(parked.getWorldPosition(new Vector3()).x).toBeCloseTo(0.1, 12)
  expect(mounted.getWorldPosition(new Vector3()).x).toBeCloseTo(0.6, 12)
})

it('resolves nested live poses and their interpolation in the current parent frame', () => {
  const root = new Object3D(), mount = new Object3D(), piece = new Object3D()
  root.position.set(0.4, 0.2, 0)
  root.rotation.y = 0.5
  mount.position.x = 0.12
  mount.rotation.z = -0.2
  piece.position.y = 0.02
  root.add(mount)
  mount.add(piece)
  root.updateMatrixWorld(true)
  const pivot = bindPose(piece, { root, homeWorld: root.matrixWorld.clone() })
  const from = { pos: [0, 0, 0] as [number, number, number] }
  const to = { pos: [0.1, 0.01, 0] as [number, number, number], anchor: 'home' as const }
  pivot.override(to)
  const parked = piece.getWorldPosition(new Vector3())
  const rotation = piece.getWorldQuaternion(piece.quaternion.clone())
  root.position.x += 0.5
  root.rotation.y += 0.8
  pivot.refresh()
  expect(piece.getWorldPosition(new Vector3()).distanceTo(parked)).toBeLessThan(1e-10)
  expect(piece.getWorldQuaternion(piece.quaternion.clone()).angleTo(rotation)).toBeLessThan(1e-7)
  pivot.override(from)
  const start = piece.getWorldPosition(new Vector3())
  pivot.overrideTrack({ node: 'piece', from, to }, 0.5)
  expect(piece.getWorldPosition(new Vector3()).distanceTo(start.lerp(parked, 0.5))).toBeLessThan(1e-10)
})
