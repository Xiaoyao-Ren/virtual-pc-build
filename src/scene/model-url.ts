declare const __MODEL_MANIFEST__: Record<string, { raw: string; gzip: string }>

export function modelUrl(model: string): string {
  const file = typeof __MODEL_MANIFEST__ !== 'undefined' && __MODEL_MANIFEST__[model]
  const name = file ? (typeof DecompressionStream === 'function' ? file.gzip : file.raw) : model + '.glb'
  return import.meta.env.BASE_URL + 'models/' + name
}
