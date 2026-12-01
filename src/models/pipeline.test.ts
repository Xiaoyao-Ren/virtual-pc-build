/// <reference types="node" />
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { expect, it } from 'vitest'

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'

it.skipIf(!existsSync(BLENDER))('从 Blender 零件脚本生成带交互节点的 GLB 和预览图', async ({ onTestFinished }) => {
  const outputRoot = mkdtempSync(join(tmpdir(), 'pc-build-models-'))
  onTestFinished(() => rmSync(outputRoot, { recursive: true, force: true }))
  const model = join(outputRoot, 'public/models/_pipeline_test.glb')
  const preview = join(outputRoot, 'previews/_pipeline_test.png')

  const build = spawnSync(process.execPath, ['scripts/build-models.mjs', '_pipeline_test'], {
    env: { ...process.env, MODEL_BUILD_ROOT: outputRoot },
    encoding: 'utf8',
    timeout: 115_000,
  })
  expect(build.status, [build.error?.message, build.stdout, build.stderr].join('\n')).toBe(0)
  const root = (await new NodeIO().read(model)).getRoot()
  const nodes = new Map(root.listNodes().map(node => [node.getName(), node]))
  expect([...nodes.keys()].sort()).toEqual([
    'HANDLE_test.open', 'PART_ROOT', 'PART_ROOT.Brass', 'PART_ROOT.Enamel',
    'PIVOT_test.lid', 'PIVOT_test.lid.Enamel', 'Retained pin', 'SLOT_test.a',
  ].sort())
  for (const material of ['Brass', 'Enamel']) {
    const primitives = nodes.get('PART_ROOT.' + material)!.getMesh()!.listPrimitives()
    expect(primitives.map(p => p.getMaterial()!.getName())).toEqual([material])
  }
  const grip = nodes.get('HANDLE_test.open')!.getMesh()!.listPrimitives()[0]
  // The rib extends to local Y = 2.5 mm in the handle's glTF coordinates.
  expect(grip.getAttribute('POSITION')!.getMax([])[1]).toBeCloseTo(0.0025, 7)
  const pin = nodes.get('Retained pin')!.getMesh()!.listPrimitives()[0]
  // The linked 32-sided pin must keep its original two caps and 32 quads.
  expect(pin.getIndices()!.getCount() / 3).toBe(2 * 30 + 2 * 32)
  expect(existsSync(preview)).toBe(true)
  expect(statSync(preview).size).toBeGreaterThan(1024)
}, 120_000)
