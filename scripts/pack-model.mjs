// The workbench uses solid materials. Keep the installation geometry at full
// precision and compact the lighting normals on the largest untextured parts.
import { readFile, rename, writeFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { KHRMeshQuantization } from '@gltf-transform/extensions'

export async function packModel(path) {
  const raw = await readFile(path)
  if (raw.length < 450_000) return
  const input = JSON.parse(raw.toString('utf8', 20, 20 + raw.readUInt32LE(12)))
  if (input.textures?.length || input.extensionsUsed?.length) return
  const io = new NodeIO().registerExtensions([KHRMeshQuantization])
  const doc = await io.readBinary(raw)
  const normals = new Set(), texcoords = new Set()
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const normal = primitive.getAttribute('NORMAL')
      if (normal) normals.add(normal)
      for (const key of primitive.listSemantics().filter(name => name.startsWith('TEXCOORD_'))) {
        texcoords.add(primitive.getAttribute(key))
        primitive.setAttribute(key, null)
      }
    }
  }
  for (const accessor of normals) {
    const encoded = Int8Array.from(accessor.getArray(), n => Math.round(Math.max(-1, Math.min(1, n)) * 127))
    accessor.setArray(encoded).setNormalized(true)
  }
  for (const uv of texcoords) if (!uv.listParents().some(parent => parent !== doc.getRoot())) uv.dispose()
  if (normals.size) doc.createExtension(KHRMeshQuantization).setRequired(true)
  const packed = await io.writeBinary(doc)
  if (packed.length >= raw.length) return
  const temp = path + '.' + process.pid + '.tmp'
  await writeFile(temp, packed)
  await rename(temp, path)
}
