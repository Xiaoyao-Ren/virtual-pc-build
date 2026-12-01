import type { LiveTrack, Transform } from '../engine/types'

export function lerpTransform(a: Transform, b: Transform, t: number): Transform {
  const from = a.rot ?? []
  const to = b.rot ?? []
  if (from.length !== to.length || from.some(({ axis }, i) => axis !== to[i].axis)) {
    throw new Error('姿态插值需要相同的旋转轴序列')
  }
  if (t === 0) return a
  if (t === 1) return b

  const lerp = (start: number, end: number) => start + (end - start) * t
  const pose: Transform = {}
  if (a.anchor && a.anchor === b.anchor) pose.anchor = a.anchor
  if (a.rot || b.rot) pose.rot = from.map(({ axis, deg }, i) => ({ axis, deg: lerp(deg, to[i].deg) }))
  if (a.pos || b.pos) {
    const [ax, ay, az] = a.pos ?? [0, 0, 0]
    const [bx, by, bz] = b.pos ?? [0, 0, 0]
    pose.pos = [lerp(ax, bx), lerp(ay, by), lerp(az, bz)]
  }
  const visible = t >= 1 ? b.visible : a.visible
  if (visible !== undefined) pose.visible = visible
  return pose
}

export function trackSegment(track: LiveTrack, progress: number) {
  const [start, end] = track.range ?? [0, 1]
  const t = Math.min(1, Math.max(0, (progress - start) / (end - start)))
  if (!track.via?.length) return { from: track.from, to: track.to, t }
  const segment = t * (track.via.length + 1)
  const i = Math.min(Math.floor(segment), track.via.length)
  return { from: track.via[i - 1] ?? track.from, to: track.via[i] ?? track.to, t: segment - i }
}

export function trackPose(track: LiveTrack, progress: number): Transform {
  const { from, to, t } = trackSegment(track, progress)
  return lerpTransform(from, to, t)
}
