import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { Mesh, MeshStandardMaterial, Raycaster, Vector2, Vector3, type Object3D } from 'three'
import { modelBounds, projectScreen, projectHull } from '../scene/snap'
import { visibleBodyPixels } from '../scene/body-surface'
import { inZone, type ScreenPoint } from '../scene/drop'
import type { InteractiveSceneProps } from '../scene/Workbench'

type Props = Pick<InteractiveSceneProps, 'content' | 'drag' | 'step' | 'guidance' | 'poses'> & { cameraReadyRef: { current: boolean }; pressedRef: { current: { part: string; node: string; handle?: string; count: number } | null } }
function visible(node: Object3D | null) {
  while (node) {
    if (!node.visible) return false
    node = node.parent
  }
  return true
}

// Expose detached measurements only. The driver cannot reach the scene, store or action dispatcher.
export function WalkthroughProbe({ content, drag, step, guidance, poses, cameraReadyRef, pressedRef }: Props) {
  const { gl, camera, scene } = useThree()
  useLayoutEffect(() => {
    if (new URLSearchParams(location.search).get('e2e') !== '1') return
    const ray = new Raycaster()
    const models = drag.getState().models
    const owners = () => {
      const map = new Map<Object3D, string>()
      for (const [id, model] of models) for (const obj of model.objects) map.set(obj, id)
      return map
    }
    function cast(x: number, y: number) {
      const rect = gl.domElement.getBoundingClientRect()
      ray.setFromCamera(new Vector2((x - rect.left) * 2 / rect.width - 1, 1 - (y - rect.top) * 2 / rect.height), camera)
    }
    const project = (world: Vector3) => projectScreen(world, camera, gl.domElement.getBoundingClientRect())
    function hit(x: number, y: number) {
      cast(x, y)
      const map = owners()
      const first = ray.intersectObject(scene).find(({ object }) => visible(object) && (map.has(object) || object instanceof Mesh && object.renderOrder === 0))
      if (!first) return null
      const names = [], assembly = new Set<string>()
      for (let obj: Object3D | null = first.object; obj; obj = obj.parent) {
        names.push(obj.userData.name ?? obj.name)
        const owner = map.get(obj)
        if (owner) assembly.add(owner)
      }
      return { part: map.get(first.object), names, assembly: [...assembly] }
    }
    function indicatedSlot() {
      const target = guidance.cues.find(c => c.role === 'target')?.node
      return target && 'slot' in target ? content.slots.find(s => s.id === target.slot) : undefined
    }
    function inDropZone(point: ScreenPoint) {
      const zone = indicatedSlot()?.dropZone
      // Radius-only seats have no receiver hull. The driver already fixes the offset at 80 px.
      if (!zone || zone === 'desk') return true
      const rect = gl.domElement.getBoundingClientRect()
      return zone.parts.some(id => {
        const model = models.get(id)
        return model && inZone(point, projectHull(model, camera, rect))
      })
    }
    function snapshot() {
      const turns: { part: string; handle: string; xy: number[] | null; direction: number }[] = []
      scene.traverseVisible(node => {
        const tag = node.userData.turnArrow
        if (!tag) return
        const position = node.getWorldPosition(new Vector3())
        const normal = new Vector3(0, 0, 1).transformDirection(node.matrixWorld)
        turns.push({ ...tag, xy: project(position), direction: -Math.sign(normal.dot(camera.position.clone().sub(position))) })
      })
      const highlights = []
      for (const [part, model] of models) {
        for (const obj of model.objects) {
          if (!(obj instanceof Mesh) || !visible(obj)) continue
          const name = obj.userData.name
          if (!guidance.highlight.includes(name) || !(obj.material instanceof MeshStandardMaterial) || obj.material.emissive.getHex() !== 0xffba42) continue
          highlights.push({ part, handle: name, xy: project(obj.localToWorld(modelBounds(obj).center.clone())) })
        }
      }
      const slot = indicatedSlot()
      const source = guidance.cues.find(c => c.role === 'source')?.node
      const id = source && 'part' in source ? source.part : guidance.trayPart
      const part = drag.getState().active?.part ?? content.parts.find(p => p.id === id)
      const large = !!part && (part.bodyGrip || ['caseFan', 'coolerFan'].includes(part.kind))
      return { receiver: slot?.host, desk: slot?.dropZone === 'desk', large, press: pressedRef.current && { ...pressedRef.current }, carried: drag.getState().active?.part.id, previewSlot: drag.getState().previewSlot, cameraReady: cameraReadyRef.current, step: step?.id, turns, highlights, camera: [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements] }
    }
    // Build a screen-space mask of the visible part, including openings and foreground
    // hardware. The caller picks one sample before the independent pointer-down check.
    function body(part: string) {
      const indicated = guidance.cues.some(c => c.role === 'source' && 'part' in c.node && c.node.part === part) ||
        guidance.arrows.some(a => a.stage.part === part)
      if (!indicated) return []
      const model = models.get(part)
      if (!model) return []
      // Captive hardware parked on the bench is still in its host GLB but is visibly detached.
      const attached = new Set(model.objects)
      for (const node of model.objects) {
        if (poses[part + ':' + node.userData.name]?.anchor === 'home') node.traverse(child => attached.delete(child))
      }
      return visibleBodyPixels(model, scene, camera, gl.domElement.getBoundingClientRect(), attached)
    }
    Object.defineProperty(window, '__bench', { value: Object.freeze({ snapshot, hit, body, inDropZone,
      camera: () => ({ step: step?.id, orientation: camera.quaternion.toArray(), ready: cameraReadyRef.current }) }), configurable: true })
    return () => { Reflect.deleteProperty(window, '__bench') }
  }, [camera, gl, scene, drag, step, guidance, cameraReadyRef, content, pressedRef, poses])
  return null
}
