// Small guide illustration, in SVG units. The bottom of the globe is
// covered by the base, so the balls rest on its lip rather than behind it.
export const radius = 15
const contact = radius + 1.9
const limit = 68 - 2.5 - contact
const floor = 132 - 2.5 - contact
const row = floor - Math.sqrt(3) * contact
export const initial = [
  { x: 113 - 2 * contact, y: floor, angle: 21, color: '#ff8074' },
  { x: 113, y: floor, angle: -17, color: '#ffcc50' },
  { x: 113 + 2 * contact, y: floor, angle: 16, color: '#89ddca' },
  { x: 113 - contact, y: row, angle: -31, color: '#ffb5aa' },
]
export const duration = 2000
export function transform(b: (typeof initial)[number]) {
  return `translate(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px) rotate(${b.angle.toFixed(2)}deg)`
}

// Resolve the short motion once per turn. Only the browser interpolates during playback.
export function turn(start: typeof initial) {
  const balls = start.map((b) => ({ ...b, vx: 0, vy: 0, spin: 0 }))
  const frames = balls.map((b) => [{ transform: transform(b) }])
  const dt = 1 / 240
  const steps = Math.round(duration / 1000 / dt)
  for (let k = 1; k <= steps; k++) {
    // Opposite paddles engage half a revolution apart. Only kick a capsule
    // that's in contact with the feed plate, never one in free flight.
    if (k === 36 || k === 150) {
      const side = k === 36 ? -1 : 1
      const candidates = balls.filter((b) => b.y > floor - 3)
      const target = k === 36 ? 113 + 2 * contact : 113
      const b = candidates.sort(
        (a, b) => Math.abs(a.x - target) - Math.abs(b.x - target),
      )[0]
      if (b) {
        b.vy -= 480
        b.vx += side * 180
        b.spin += side * 9
      }
    }
    for (const b of balls) {
      b.vy += 900 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.angle += (b.spin * dt * 180) / Math.PI
    }
    for (let pass = 0; pass < 6; pass++) {
      for (const [i, b] of balls.entries()) {
        for (let j = 0; j < i; j++) {
          const a = balls[j]
          const dx = b.x - a.x,
            dy = b.y - a.y
          const d = Math.hypot(dx, dy)
          if (d >= 2 * contact) continue
          const nx = dx / d,
            ny = dy / d
          const push = contact - d / 2
          a.x -= nx * push
          a.y -= ny * push
          b.x += nx * push
          b.y += ny * push
          const vx = b.vx - a.vx,
            vy = b.vy - a.vy
          const speed = nx * vx + ny * vy
          if (speed >= 0) continue
          const impulse = -speed * (speed < -30 ? 0.78 : 0.5)
          // Tangential friction transfers some sideways impact into spin.
          const slip = vy * nx - vx * ny - (a.spin + b.spin) * contact
          const friction = Math.max(
            -impulse * 0.24,
            Math.min(impulse * 0.24, slip / 6),
          )
          const ix = nx * impulse + ny * friction,
            iy = ny * impulse - nx * friction
          b.vx += ix
          b.vy += iy
          a.vx -= ix
          a.vy -= iy
          a.spin += (2 * friction) / contact
          b.spin += (2 * friction) / contact
          if (speed > -12) {
            a.spin *= 0.985
            b.spin *= 0.985
          }
        }
        const dx = b.x - 113,
          dy = b.y - 91,
          dist = Math.hypot(dx, dy)
        if (dist > limit) {
          const nx = dx / dist,
            ny = dy / dist
          b.x = 113 + nx * limit
          b.y = 91 + ny * limit
          const speed = Math.max(0, b.vx * nx + b.vy * ny)
          const impulse = speed * (speed > 30 ? 1.48 : 1)
          b.vx -= nx * impulse
          b.vy -= ny * impulse
          b.spin += ((b.vx * ny - b.vy * nx) / contact - b.spin) * 0.12
        }
        if (b.y > floor) {
          b.y = floor
          b.vy = b.vy > 30 ? -b.vy * 0.46 : 0
          b.vx *= 0.94
          b.spin += (b.vx / contact - b.spin) * 0.18
        }
      }
    }
    if (k % 4 === 0)
      balls.forEach((b, i) => frames[i].push({ transform: transform(b) }))
  }
  return {
    frames,
    end: balls.map(({ x, y, angle, color }) => ({ x, y, angle, color })),
  }
}
