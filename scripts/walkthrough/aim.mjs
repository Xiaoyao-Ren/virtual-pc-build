export function continuedArrow(stroke, arrows) {
  return arrows.find(next => next.part === stroke.part && next.handle === stroke.handle && next.region === stroke.region)
}

export async function chooseOffset(center, radius, random, canvas, inZone) {
  for (let i = 0; i < 720; i++) {
    const angle = random() * 2 * Math.PI
    const point = [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]
    if (point[0] >= canvas.left && point[0] < canvas.right && point[1] >= canvas.top && point[1] < canvas.bottom && await inZone(point)) return point
  }
  throw Error('画布和目标落区内没有可用的 ' + radius + ' px 落点')
}

export function turnRadius([x, y], canvas, random) {
  const room = Math.floor(Math.min(x - canvas.left, canvas.right - x, y - canvas.top, canvas.bottom - y) - 1)
  const max = Math.min(110, room)
  if (max < 27) throw Error('螺丝周围不足 27 px，无法在画布内转整圈')
  return 27 + Math.floor(random() * (max - 27 + 1))
}

export function walkthroughRandom(seed) {
  function stream() {
    let state = seed
    return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  }
  // Adding turns must preserve the body presses and drop positions for this seed.
  return { placement: stream(), turn: stream() }
}
