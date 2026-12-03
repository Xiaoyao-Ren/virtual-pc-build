import { Box3 } from 'three'
import { expect, it } from 'vitest'
import { loadModel } from './build-fixture'

it.each([16, 32])('preserves the Fury %i GB module housing, keyed PCB and both press pivots', async (capacity) => {
  const model = await loadModel('dimm_fury_' + capacity)
  const shape = new Box3().setFromObject(model.scene, true)
  expect(shape.max.x - shape.min.x).toBeCloseTo(0.13335, 4)
  expect(shape.max.y - shape.min.y).toBeCloseTo(0.0349, 4)
  expect(shape.max.z - shape.min.z).toBeCloseTo(0.00662, 4)
  for (const name of ['HANDLE_dimm.body', 'PIVOT_dimm.lift', 'PIVOT_dimm.tiltA', 'PIVOT_dimm.tiltB'])
    expect(model.node(name)).toBeTruthy()
})

it.each(['cpu_ryzen_9600x', 'cpu_ryzen_9800x3d', 'cpu_i5_14400f', 'cpu_i7_14700k'])(
  '%s exposes the paste states used in air-cooler assembly',
  async (name) => {
    const model = await loadModel(name)
    for (const state of ['stroke1', 'stroke2', 'used'])
      expect(model.node('PIVOT_cpu.paste.' + state).userData.defaultVisible).toBe(false)
  },
)
