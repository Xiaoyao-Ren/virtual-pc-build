import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { am5Content } from '../content/am5'
import { demoState, stateForStep } from '../engine/presets'
import type { FramingKind } from '../engine/types'
import { loadModel } from '../models/build-fixture'
import { createAirflowArrow, showAirflowArrow } from './airflow-arrow'

it('shows airflow on fan pickup, during rear fan work and for a reversed fan outside the board view', () => {
  const build = stateForStep(am5Content, 's.rearFan')
  const mistake = am5Content.mistakes.find(m => m.id === 'rearFanReversed')!
  const reversed = demoState(am5Content, mistake.demo)
  const visible = (framing: FramingKind, dragged?: string, step?: string) => showAirflowArrow(am5Content, build, framing, dragged, step)
  expect(visible('case', 'rearFan')).toBe(true)
  expect(visible('case', undefined, 's.rearFan')).toBe(true)
  expect(visible('rear', undefined, 's.rearFanScrews')).toBe(true)
  expect(visible('case', undefined, 's.rearFanPlug')).toBe(true)
  expect(showAirflowArrow(am5Content, reversed, 'case')).toBe(true)
  expect(visible('rear', 'rearFanScrews', 's.frontFanHeader')).toBe(false)
  expect(visible('case')).toBe(false)
})

it('keeps the board headers and rear lead clear of the airflow overlay when plugging or repairing', () => {
  const build = stateForStep(am5Content, 's.rearFanPlug')
  const reversed = demoState(am5Content, am5Content.mistakes.find(m => m.id === 'rearFanReversed')!.demo)
  expect(showAirflowArrow(am5Content, build, 'board', undefined, 's.rearFanPlug')).toBe(false)
  expect(showAirflowArrow(am5Content, build, 'board', 'rearFanPlug', 's.rearFanScrews')).toBe(false)
  expect(showAirflowArrow(am5Content, reversed, 'board', undefined, 's.rearFan')).toBe(false)
})

it.each([0, 180])('points from the intake through the struts at %i° without intercepting picks', async rotation => {
  const chassis = await loadModel('case_north')
  const socket = chassis.node('SLOT_case.rearFan')
  const arrow = createAirflowArrow()
  socket.add(arrow)
  arrow.rotation.y = rotation * Math.PI / 180
  chassis.scene.updateMatrixWorld(true)
  arrow.geometry.computeBoundingBox()
  const bounds = arrow.geometry.boundingBox!
  expect(bounds.min.z).toBeLessThan(-.0125)
  expect(bounds.max.z).toBeGreaterThan(.0125)
  // The pointed end lies on the axis. The opposite end has a flat shaft cap.
  const vertices = arrow.geometry.getAttribute('position')
  const radiusAt = (z: number) => {
    let r = 0
    for (let i = 0; i < vertices.count; i++) if (Math.abs(vertices.getZ(i) - z) < 1e-6) {
      r = Math.max(r, Math.hypot(vertices.getX(i), vertices.getY(i)))
    }
    return r
  }
  expect(radiusAt(bounds.min.z)).toBeLessThan(1e-6)
  expect(radiusAt(bounds.max.z)).toBeGreaterThan(.003)
  const tip = arrow.localToWorld(new Vector3(0, 0, bounds.min.z))
  const tail = arrow.localToWorld(new Vector3(0, 0, bounds.max.z))
  const direction = tip.clone().sub(tail).normalize()
  expect(direction.x).toBeCloseTo(rotation === 0 ? -1 : 1, 6)
  expect(arrow.material.depthWrite).toBe(false)
  expect(arrow.material.color.getHexString()).toBe('b45309')
  expect(new Raycaster(tail.addScaledVector(direction, -.01), direction).intersectObject(arrow)).toEqual([])
})

it('hides the reversed fan arrow while connected to AC', () => {
  const demo = am5Content.mistakes.find(m => m.id === 'rearFanReversed')!.demo
  const state = demoState(am5Content, { ...demo, actions: [...demo.actions, { type: 'do', action: 'power.acIn' }] })
  expect(showAirflowArrow(am5Content, state, 'rear')).toBe(false)
})
