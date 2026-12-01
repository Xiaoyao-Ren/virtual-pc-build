import { LatheGeometry, Mesh, MeshBasicMaterial, Vector2 } from 'three'
import { assemblyLockReason } from '../engine/apply'
import { evalCond } from '../engine/cond'
import type { BuildState, Content, FramingKind } from '../engine/types'
import { guideInk } from './highlights'

export function showAirflowArrow(content: Content, build: BuildState, framing: FramingKind, dragged?: string, step?: string) {
  if (framing === 'board' || assemblyLockReason(content, build)) return false
  if (dragged === 'rearFan' || ['s.rearFan', 's.rearFanScrews', 's.rearFanPlug'].includes(step ?? '')) return true
  const reversed = content.mistakes.find(m => m.id === 'rearFanReversed')
  return !!reversed && evalCond(reversed.when, build)
}

export function createAirflowArrow() {
  // Axial profile in metres. Rotate the lathe's tip from +Y to the fan's local −Z.
  const profile = [[0, -.053], [.006, -.053], [.006, .028], [.015, .028], [0, .055]]
  const geometry = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 24)
  geometry.rotateX(-Math.PI / 2)
  const arrow = new Mesh(geometry, new MeshBasicMaterial(guideInk))
  arrow.name = 'airflow-arrow'
  arrow.renderOrder = 2
  arrow.raycast = () => {}
  return arrow
}
