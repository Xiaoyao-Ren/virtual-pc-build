import { Object3D, OrthographicCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { screenAxis } from './gesture-geometry'
import { createToolStroke } from './tool-stroke'

it('arms a held tube over the IHS and maps each projected stroke to its actual paste bead', () => {
  const surface = new Object3D()
  surface.position.set(0.034, 0.01, -0.082)
  const camera = new OrthographicCamera(-.2, .2, .2, -.2, .001, 2)
  camera.position.set(.15, .3, .14)
  camera.lookAt(surface.position)
  camera.updateMatrixWorld()
  const canvas = { clientWidth: 480, clientHeight: 480 } as HTMLCanvasElement
  const stroke = createToolStroke()
  const stages = am5Content.gestures.filter(s => s.tool?.part === 'pasteTube')
  expect(stages).toHaveLength(2)
  for (const stage of stages) {
    const local = new Vector3(...stage.tool!.start)
    const start = surface.localToWorld(local.clone()), end = surface.localToWorld(new Vector3(...stage.tool!.end))
    const axis = screenAxis(stage, surface, local, camera, canvas)!
    const sample = (point: Vector3, progress: number) => stroke.sample(stage, surface, point,
      [50 + axis.dir[0] * axis.lengthPx * progress, 80 + axis.dir[1] * axis.lengthPx * progress], camera, canvas)
    const away = start.clone().add(new Vector3(0.08, 0, 0))
    expect(sample(away, 0)).toEqual({ hint: stage.wrongHint })
    expect(sample(start, 0)?.position?.distanceTo(start)).toBeLessThan(1e-8)
    expect(sample(away, -1)).toEqual({ hint: stage.wrongHint }) // Wrong direction cancels and requires re-entry.
    expect(sample(away, 1)).toEqual({ hint: stage.wrongHint })
    sample(start, 0)
    const half = sample(away, .5)!
    expect(half.complete).toBe(false)
    expect(half.position!.distanceTo(start.clone().lerp(end, .5))).toBeLessThan(1e-8)
    stroke.reset() // Release before the end of a diagonal.
    expect(sample(away, 1)).toEqual({ hint: stage.wrongHint })
    sample(start, 0)
    const final = sample(away, 1.02)!
    expect(final.complete).toBe(true)
    expect(final.position!.distanceTo(end)).toBeLessThan(1e-8)
  }
})
