import { DoubleSide } from 'three'
import type { SlotDef, Vec3 } from '../engine/types'

export const slotMarkerName = 'slot-marker'
const COLOR = '#ffba42'
const noRaycast = () => {}

// Sockets may be flipped (an inverted part on the desk), so every face is double-sided.
function Material({ opacity = 1 }: { opacity?: number }) {
  return <meshBasicMaterial color={COLOR} side={DoubleSide} transparent={opacity < 1} opacity={opacity}
    depthTest={false} depthWrite={false} />
}

function Footprint({ center, size: [w, d], plane, preview }: NonNullable<SlotDef['marker']> & { preview: boolean }) {
  const border = Math.min(.004, w / 10, d / 10)
  const bars: [Vec3, number, number][] = [
    [[0, (d - border) / 2, 0], w, border], [[0, -(d - border) / 2, 0], w, border],
    [[(w - border) / 2, 0, 0], border, d], [[-(w - border) / 2, 0, 0], border, d],
  ]
  return (
    <group name={slotMarkerName} position={center} rotation-x={plane === 'xy' ? 0 : -Math.PI / 2}>
      <mesh renderOrder={1} raycast={noRaycast}>
        <planeGeometry args={[w, d]} />
        <Material opacity={preview ? 0.65 : 0.3} />
      </mesh>
      {bars.map(([position, x, y], index) => (
        <mesh key={index} position={position} renderOrder={2} raycast={noRaycast}>
          <planeGeometry args={[x, y]} />
          <Material />
        </mesh>
      ))}
    </group>
  )
}

export function SlotMarker({ slot, preview = false }: { slot: SlotDef; preview?: boolean }) {
  if (slot.marker) return <Footprint preview={preview} {...slot.marker} />
  if (slot.matingFace) return <Footprint preview={preview} center={[0, .0001, 0]} size={slot.matingFace} />
  return <group name={slotMarkerName}>
    {(slot.snapOffsets ?? [[0, 0, 0] as const]).map((position, index) => (
      <mesh key={index} position={position} rotation-x={-Math.PI / 2} renderOrder={1} raycast={noRaycast}>
        <ringGeometry args={[preview ? 0.004 : 0.006, 0.008, 40]} />
        <Material />
      </mesh>
    ))}
  </group>
}
