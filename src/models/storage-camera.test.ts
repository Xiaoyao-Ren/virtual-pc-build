import { Box3, Raycaster, Vector3 } from 'three'
import { it, expect } from 'vitest'
import { buildContent } from '../content/builds'
import { defaultSelection, flagshipSelection } from '../content/catalog'
import { stateForStep } from '../engine/presets'
import { resolveShot } from '../scene/bench-camera'
import { frontSurface, visualMeshes } from '../scene/visible-surface'
import { hangCableEnd, loadBuild } from './build-fixture'

const machines = [defaultSelection, flagshipSelection].flatMap(selection =>
  (['nm790-lm048', 'nm790-dm008'] as const).map(storage => ({ ...selection, storage })))

it.each(machines)('shows the exposed pins and the pickup on the $platform $storage drive', async selection => {
  const content = buildContent(selection)
  for (const [id, plug, slot] of [['s.sataData', 'sataDiskData', 'drive.data7'], ['s.sataPower', 'sataDiskPower', 'drive.power15']]) {
    const state = stateForStep(content, id), assembly = await loadBuild(state, content)
    const grip = (await hangCableEnd(plug, state, assembly.node, content)).node('HANDLE_sataPlug.body')
    const receptacle = assembly.node('sataDisk', 'SLOT_' + slot)
    const shot = resolveShot(content.steps.find(s => s.id === id)!.shot, grip, receptacle)!
    const { distance, polar, azimuth } = shot.lens!
    const eye = new Vector3().setFromSphericalCoords(distance!, polar, azimuth).add(new Vector3(...shot.target))
    expect(eye.y).toBeGreaterThan(.01)
    const geometry = visualMeshes(assembly.scene)
    const ray = new Raycaster()
    function visibleAt(point: Vector3) {
      ray.set(eye, point.clone().sub(eye).normalize())
      return frontSurface(geometry, ray)?.object
    }
    const front = visibleAt(new Box3().setFromObject(grip).getCenter(new Vector3()))
    expect(front && grip.getObjectById(front.id), plug + ' handle').toBeDefined()
    for (const x of [-.00381, 0, .00381]) {
      const hit = visibleAt(receptacle.localToWorld(new Vector3(x, -.00034, .00135)))
      expect(hit && receptacle.getObjectById(hit.id), slot + ' pin').toBeDefined()
    }
  }
})
