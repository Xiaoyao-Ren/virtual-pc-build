import { readFile } from 'node:fs/promises'
import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { NodeIO, Primitive } from '@gltf-transform/core'
import type { ModelStats } from './budgets'

export async function glbStats(path: string): Promise<ModelStats> {
  const bytes = await readFile(path)
  const document = await new NodeIO().registerExtensions([KHRMeshQuantization]).readBinary(bytes)
  const stats = { draws: 0, triangles: 0, bytes: bytes.byteLength }
  for (const mesh of document.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      stats.draws++
      const count = (primitive.getIndices() ?? primitive.getAttribute('POSITION'))!.getCount()
      switch (primitive.getMode()) {
        case Primitive.Mode.TRIANGLES:
          stats.triangles += Math.floor(count / 3)
          break
        case Primitive.Mode.TRIANGLE_STRIP:
        case Primitive.Mode.TRIANGLE_FAN:
          stats.triangles += Math.max(0, count - 2)
          break
      }
    }
  }
  return stats
}
