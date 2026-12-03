import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { NodeIO } from '@gltf-transform/core'

export async function readGlbNodeNames(path: string): Promise<string[]> {
  const document = await new NodeIO().registerExtensions([KHRMeshQuantization]).read(path)
  return document.getRoot().listNodes().map(node => node.getName())
}
