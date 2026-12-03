import { expect, it } from 'vitest'
import { buildContent, type BuildSelection } from '../content/builds'
import { defaultSelection, flagshipSelection, gamingSelection } from '../content/catalog'
import { completeState } from '../engine/presets'
import { activeDepartureMm } from '../scene/cable'
import { loadBuild } from './build-fixture'
import { firstObstruction, harnessPath, solidMeshes } from './harness-fixture'
import { wireCrossing } from './wire-crossing'

it.each(['rtx5070fe', 'rtx5090fe'] as const)('uses the PSU orientation for the %s EPS boot departure', gpu => {
  const content = buildContent({ ...flagshipSelection, gpu })
  const state = completeState(content)
  const tether = content.parts.find(part => part.id === 'epsCpu')!.tether!
  state.placements.psu.rotation = 0
  expect(activeDepartureMm(tether, state)).toBe(11)
  state.placements.psu.rotation = 180
  expect(activeDepartureMm(tether, state)).toBe(5)
})

const configurations: BuildSelection[] = [
  { ...defaultSelection, storage: 'evo870' }, gamingSelection,
  { ...flagshipSelection, storage: 'lm048' },
  { ...flagshipSelection, gpu: 'rtxpro6000', storage: 'lm048' },
  { ...gamingSelection, gpu: 'rtxpro6000', psu: 'rm1000x' },
  { ...flagshipSelection, gpu: 'pulse9070xt', storage: 'evo870' },
]

const mountings = configurations.flatMap(selection => ([0, 180] as const).flatMap(rotation =>
  (['rtx5090fe','rtxpro6000'].includes(selection.gpu) ? [false] : [false, true]).map(swapped => ({ selection, rotation, swapped }))))

it.each(mountings)(
  'checks each assembled PSU lead against hardware and the other leads ($selection.gpu / $rotation° / swapped sockets $swapped)',
  async ({ selection, rotation, swapped }) => {
    const c = buildContent(selection), state = completeState(c)
    state.placements.psu.rotation = rotation
    if (swapped) {
      const eps = state.placements.epsPsu, pcie = state.placements.pciePsu
      const slot = eps.slot
      eps.slot = pcie.slot
      pcie.slot = slot
    }
    const build = await loadBuild(state, c)
    const surfaces = solidMeshes(build)
    const harness = c.parts.filter(p => ['epsCpu', 'epsCpu2', 'atx10', 'atx24Mb', 'pcieGpu', 'pcieGpu2'].includes(p.id))
    const leads = new Map<string, Awaited<ReturnType<typeof harnessPath>>>()
    for (const part of harness) {
      const lead = await harnessPath(build, c, state, part)
      expect.soft(firstObstruction(surfaces, part, lead), part.id).toBeUndefined()
      expect.soft(lead.length * 1000, part.id).toBeLessThanOrEqual(part.tether!.lengthMm)
      leads.set(part.id, lead)
    }
    const paths = [...leads.entries()]
    for (const [i, [id, left]] of paths.entries()) {
      for (const [other, right] of paths.slice(i + 1)) {
        expect.soft(wireCrossing(left, right), id + ' / ' + other).toBeUndefined()
      }
    }
  })
