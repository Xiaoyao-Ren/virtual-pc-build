import { Group, Mesh } from 'three'
import { expect, it } from 'vitest'
import { instantiate } from './part-instance'

it('hides defaultVisible=false on each instance and keeps the source available for later poses', () => {
  const scene = new Group()
  const paste = new Group()
  paste.userData = { name: 'PIVOT_cpu.paste.used', defaultVisible: false }
  paste.add(new Mesh())
  const lid = new Mesh()
  lid.userData.name = 'IHS'
  scene.add(lid, paste)

  const first = instantiate(scene)
  const pivot = first.nodes.get(paste.userData.name)!
  expect(pivot.visible).toBe(false)
  expect(first.nodes.get('IHS')!.visible).toBe(true)
  expect(paste.visible).toBe(true)
  const visible: Mesh[] = []
  first.root.traverseVisible(node => { if (node instanceof Mesh) visible.push(node) })
  expect(visible).toEqual([first.nodes.get('IHS')])
  pivot.visible = true
  expect(instantiate(scene).nodes.get(paste.userData.name)!.visible).toBe(false)
})
