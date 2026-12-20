// Coordinates are in the machine's SVG viewBox. Sample a short fixed-step
// simulation once and let the browser interpolate the transforms.
const radius = 32
export const prizeColor = '#50cfbb'
const outlet = 9
const colors = [
  '#ffc1ad',
  '#ff746a',
  '#ffdb55',
  '#89d9cd',
  '#ffda64',
  '#fff9ea',
]
const starts = [
  [165, 176],
  [234, 160],
  [301, 162],
  [360, 195],
  [183, 236],
  [253, 226],
  [319, 228],
  [141, 278],
  [213, 295],
  [284, 292],
  [354, 293],
  [202, 121],
  [284, 102],
]

function simulate() {
  const balls = starts.map(([x, y], i) => ({
    x,
    y,
    vx: 0,
    vy: 0,
    startX: x,
    angle: ((i * 47) % 120) - 60,
    color: i === outlet ? prizeColor : colors[i % colors.length],
    frames: [] as Keyframe[],
  }))
  const dt = 1 / 120
  const limit = 155 - radius - 2
  const diameter = radius * 2 + 1
  // The first second settles the pile before the handle starts to turn.
  for (let frame = -120; frame <= 288; frame++) {
    const issued = frame >= 149
    for (const [i, b] of balls.entries()) {
      // The selected capsule leaves through the hidden floor before it
      // appears in the chute. Its neighbours can settle into the gap.
      if (i === outlet && issued) {
        b.y = 405
        continue
      }
      // Paddles under the hopper lift different pockets on successive strokes.
      if (frame === 60 + (i % 3) * 7 || frame === 114 + (i % 4) * 5) {
        if (b.y > 234) {
          b.vy -= 285 + ((i * 73) % 300)
          b.vx += (253 - b.x) * 2.1 + (i % 2 ? 138 : -147)
        }
      }
      b.vy += 1050 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
    }
    for (let pass = 0; pass < 5; pass++) {
      for (const [i, b] of balls.entries()) {
        if (issued && i === outlet) continue
        for (let j = 0; j < i; j++) {
          if (issued && j === outlet) continue
          const other = balls[j]
          const dx = b.x - other.x,
            dy = b.y - other.y
          const dist = Math.hypot(dx, dy)
          if (dist >= diameter) continue
          const nx = dx / dist,
            ny = dy / dist
          const push = (diameter - dist) * 0.5
          b.x += push * nx
          b.y += push * ny
          other.x -= push * nx
          other.y -= push * ny
          const speed = (b.vx - other.vx) * nx + (b.vy - other.vy) * ny
          if (speed >= 0) continue
          const impulse = -speed * (speed < -45 ? 0.77 : 0.5)
          b.vx += nx * impulse
          b.vy += ny * impulse
          other.vx -= nx * impulse
          other.vy -= ny * impulse
        }
        const dx = b.x - 253,
          dy = b.y - 235
        const dist = Math.hypot(dx, dy)
        if (dist > limit) {
          const nx = dx / dist,
            ny = dy / dist
          b.x = 253 + nx * limit
          b.y = 235 + ny * limit
          const speed = Math.max(0, b.vx * nx + b.vy * ny)
          const impulse = speed * (speed > 45 ? 1.48 : 1)
          b.vx = (b.vx - nx * impulse) * 0.95
          b.vy = (b.vy - ny * impulse) * 0.95
        }
      }
    }
    if (frame >= 57 && frame % 3 === 0) {
      for (const b of balls) {
        // Hold the settled pile until the crank engages. Roll only through
        // the distance travelled, so a vertical bounce adds no rotation.
        if (frame === 57) b.startX = b.x
        const angle = b.angle + ((b.x - b.startX) / radius) * (180 / Math.PI)
        b.frames.push({
          offset: frame / 288,
          transform: `translate(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px) rotate(${angle.toFixed(2)}deg)`,
        })
      }
    }
  }
  return balls.map(({ color, frames }) => ({
    color,
    frames: [{ ...frames[0], offset: 0 }, ...frames],
  }))
}
export const capsules = simulate()
