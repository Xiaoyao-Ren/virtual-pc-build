import { expect, it } from 'vitest'
import { am5Content as content } from '../content/am5'
import { createInitialState } from '../engine/apply'
import { demoState } from '../engine/presets'
import { soundForAction } from './sound-map'

const initial = createInitialState(content)
const sound = (id: string, before = initial) => soundForAction(content, before, { type: 'do', action: id })

it('covers every authored action and compatible part/socket pair, including loose cables and desk parking', () => {
  for (const def of content.actions) expect(sound(def.id), def.id).not.toBeNull()
  for (const part of content.parts) {
    for (const slot of content.slots.filter(slot => part.slotKinds.includes(slot.kind) && (!slot.acceptsPart || part.id === slot.acceptsPart))) {
      const action = { type: 'place', part: part.id, slot: slot.id, rotation: 0 } as const
      expect(soundForAction(content, initial, action), part.id + ' → ' + slot.id)
        .toBe(part.tether ? 'plug' : slot.host === 'bench' ? 'thud' : 'place')
      expect(soundForAction(content, initial, { type: 'remove', part: part.id })).toBe(part.tether ? 'unplug' : 'place')
    }
  }
  for (const def of content.actions) {
    if (def.cableHead) expect(sound(def.id)).toBe(def.cableHead.target ? 'plug' : 'unplug')
  }
})

it('uses the seated DIMM and GPU snaps, latch clicks and authored mechanical sounds', () => {
  const ram = demoState(content, { base: 's.ram', actions: [{ type: 'do', action: 'latch.A2.open' }, { type: 'place', part: 'ram1', slot: 'mb.dimm.A2', rotation: 0 }] })
  expect(sound('dimm.A2.press', ram)).toBe('snap')
  expect(sound('latch.A2.close', ram)).toBe('slide') // The loose DIMM obstructs the latch.

  const gpu = demoState(content, { base: 's.gpuSeat', actions: [{ type: 'place', part: 'gpu', slot: 'mb.pcie16_1', rotation: 0 }] })
  expect(sound('gpu.push', gpu)).toBe('snap')
  expect(sound('latch.A2.open', initial)).toBe('click')
  for (const id of ['pcieLatch.open', 'pcieLatch.close', 'm2.latch.open', 'm2.latch.close', 'm2.latch.release']) {
    expect(sound(id), id).toBe('click')
  }
  for (const [id, expected] of Object.entries({
    'power.switchOff': 'rocker', 'power.switchOn': 'rocker', 'power.button': 'button',
    'cooler.film.peel': 'peel', 'm2.film.peel': 'peel', 'cooler.paste.x': 'spread',
    'cooler.paste.stroke1': 'spread', 'case.board.push': 'slide', 'gpu.lift': 'slide',
  })) expect(sound(id), id).toBe(expected)
})

it('distinguishes the final tightening turn from every other turn, including loosening', () => {
  const screws = content.actions.filter(def => content.gestures.some(stage => stage.turn && stage.action === def.id))
  expect(screws.length).toBeGreaterThan(100)
  for (const { id } of screws) {
    const [, prefix, level] = /^(.*\.to)(\d+)$/.exec(id)!
    const last = !screws.some(def => def.id === prefix + (Number(level) + 1))
    expect(sound(id), id).toBe(last ? 'tight' : 'ratchet')
  }
})

it('uses slide only for the authored sliding, pressing, lifting and spring-return actions', () => {
  expect(sound('mb.socket.storeCover')).toBe('place')
  expect(content.actions.filter(def => sound(def.id) === 'slide').map(def => def.id).sort()).toEqual([
    'case.board.lift', 'case.board.pull', 'case.board.push', 'case.board.seat',
    'case.glass.close', 'case.glass.flatten', 'case.glass.slide', 'case.glass.tilt',
    'case.psu.pull', 'case.psu.push', 'gpu.lift',
    'lever.press', 'lever.pushDown', 'lever.pushDown.flatten', 'lever.pushDown.retry', 'lever.raise',
    'lever.release.toLocked', 'lever.release.toReleased', 'lever.release.toResting',
    'm2.heatsink.lift', 'm2.heatsink.return', 'm2.ssd.insert', 'm2.ssd.press', 'm2.ssd.spring',
    'mb.cooler.hookN.lift', 'mb.cooler.hookN.return', 'mb.cooler.hookS.lift', 'mb.cooler.hookS.return',
    'plate.closeEmpty', 'plate.closeOnCpu', 'plate.open', 'psu.bracket.pull', 'psu.bracket.seat',
  ])
})
