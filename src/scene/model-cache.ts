import { create } from 'zustand'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { loadModelFile } from './model-loader'

type FileState = 'loading' | 'failed' | GLTF
const useFiles = create<ReadonlyMap<string, FileState>>(() => new Map())
const queue: { url: string; retry: boolean; priority: RequestPriority }[] = []
const firstWave = new Set<string>()
let active = 0

function update(url: string, value: FileState) {
  useFiles.setState(files => new Map(files).set(url, value), true)
}

function pump() {
  while (active < 4 && queue.length) {
    // Give the first interaction the full connection until it is ready or a request backs off.
    if (firstWave.size && queue[0].priority !== 'high') return
    const { url, retry, priority } = queue.shift()!
    active++
    const release = () => { if (firstWave.delete(url)) pump() }
    loadModelFile(url, retry, priority, release)
      .then(model => update(url, model), () => update(url, 'failed'))
      .finally(() => { firstWave.delete(url); active--; pump() })
  }
}

export function preloadModels(urls: string[], first: string[], retry = false) {
  const files = new Map(useFiles.getState())
  const priority = new Set(first)
  let added = false
  for (const url of new Set([...first, ...urls])) {
    if (files.has(url) && !(retry && files.get(url) === 'failed')) continue
    files.set(url, 'loading')
    if (priority.has(url)) {
      firstWave.add(url)
      queue.unshift({ url, retry, priority: 'high' })
    } else queue.push({ url, retry, priority: 'low' })
    added = true
  }
  if (added) {
    useFiles.setState(files, true)
    pump()
  }
}

export function useModel(url: string) {
  return useFiles(files => {
    const file = files.get(url)
    return typeof file === 'object' ? file : undefined
  })
}

export function useModelsReady(urls: string[]) {
  return useFiles(files => urls.every(url => typeof files.get(url) === 'object'))
}

export function useModelCounts(urls: string[]) {
  const ready = useFiles(files => urls.filter(url => typeof files.get(url) === 'object').length)
  const failed = useFiles(files => urls.filter(url => files.get(url) === 'failed').length)
  return { ready, failed }
}
