// The globe, its three rounded lifters and the capsules share SVG coordinates.
// A small clearance covers the outline and interpolation between rendered frames.
export const bowl = 61.5
export const radius = 16.8
export const pegRadius = 11
export const orbit = 60
export const offsets = [-90, 30, 150]
export const colors = ['#ff8074', '#ffcc50', '#89ddca', '#ffb5aa']
export const gravity = 1300
export const duration = 3000
const dt = 1 / 480
const contact = radius + 0.17
const inertia = 0.5 * contact * contact
const radians = Math.PI / 180

type Ball = {
  x: number
  y: number
  vx: number
  vy: number
  spin: number
  angle: number
}

// One shaft drives the crank and the lifters. Ramp up and down without
// an instantaneous change in speed. Leave time for the pile to settle.
function shaft(t: number) {
  const ramp = 0.32,
    stop = 1.94
  const speed = (2 * Math.PI) / (stop - ramp)
  if (t <= 0) return 0
  if (t >= stop) return 2 * Math.PI
  if (t < ramp) return (speed * t * t) / (2 * ramp)
  if (t > stop - ramp)
    return 2 * Math.PI - (speed * (stop - t) ** 2) / (2 * ramp)
  return speed * (t - ramp / 2)
}

// n points from the other surface towards b. An absent second ball denotes
// the rotating drum, with the specified surface velocity at the contact.
function collide(
  b: Ball,
  nx: number,
  ny: number,
  depth: number,
  a?: Ball,
  wallX = 0,
  wallY = 0,
) {
  const massSum = a ? 2 : 1
  const correction = depth / massSum
  b.x += nx * correction
  b.y += ny * correction
  if (a) {
    a.x -= nx * correction
    a.y -= ny * correction
  }
  const vx = b.vx - (a?.vx ?? wallX),
    vy = b.vy - (a?.vy ?? wallY)
  const closing = -(vx * nx + vy * ny)
  if (closing <= 0) return
  const normal = (closing * (closing > 28 ? 1.32 : 1)) / massSum
  const slip = -vx * ny + vy * nx - contact * (b.spin + (a?.spin ?? 0))
  const bound = normal * 0.36
  const friction = Math.min(
    bound,
    Math.max(-bound, slip / (massSum * (1 + contact ** 2 / inertia))),
  )
  const ix = nx * normal + ny * friction,
    iy = ny * normal - nx * friction
  b.vx += ix
  b.vy += iy
  b.spin += (contact * friction) / inertia
  if (a) {
    a.vx -= ix
    a.vy -= iy
    a.spin += (contact * friction) / inertia
  }
}

type Pose = Pick<Ball, 'x' | 'y' | 'angle'>
// Resting contacts after settling the four balls under gravity.
export const initial = [
  { x: -16.909, y: 41.195, angle: 28.56 },
  { x: 17.03, y: 41.145, angle: -23.75 },
  { x: -31.745, y: 10.669, angle: -41.08 },
  { x: 31.817, y: 10.595, angle: 25.04 },
]
export function simulate(start: Pose[] = initial, driven = true) {
  const balls: Ball[] = colors.map((_, i) => ({
    ...start[i],
    vx: 0,
    vy: 0,
    spin: 0,
    angle: start[i].angle * radians,
  }))
  const samples = [{ angle: 0, balls: start }]
  for (let k = 1; k <= Math.round(duration / 1000 / dt); k++) {
    const t = driven ? k * dt : 0,
      angle = shaft(t),
      omega = (angle - shaft(t - dt)) / dt
    const pegs = offsets.map((offset) => ({
      x: orbit * Math.cos(angle + offset * radians),
      y: orbit * Math.sin(angle + offset * radians),
    }))
    for (const b of balls) {
      b.vy += gravity * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.angle += b.spin * dt
    }
    for (let pass = 0; pass < 6; pass++) {
      for (const [i, b] of balls.entries()) {
        for (let j = 0; j < i; j++) {
          const a = balls[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy)
          if (d < 2 * contact) collide(b, dx / d, dy / d, 2 * contact - d, a)
        }
        for (const p of pegs) {
          const dx = b.x - p.x,
            dy = b.y - p.y,
            d = Math.hypot(dx, dy)
          if (d >= pegRadius + contact) continue
          const nx = dx / d,
            ny = dy / d
          collide(
            b,
            nx,
            ny,
            pegRadius + contact - d,
            undefined,
            -omega * (p.y + ny * pegRadius),
            omega * (p.x + nx * pegRadius),
          )
        }
        const dist = Math.hypot(b.x, b.y)
        if (dist > bowl - contact) {
          const nx = b.x / dist,
            ny = b.y / dist
          collide(
            b,
            -nx,
            -ny,
            dist + contact - bowl,
            undefined,
            -omega * bowl * ny,
            omega * bowl * nx,
          )
        }
      }
    }
    if (k >= 0 && k % 4 === 0)
      samples.push({
        angle: angle / radians,
        balls: balls.map(({ x, y, angle }) => ({
          x,
          y,
          angle: angle / radians,
        })),
      })
  }
  return samples
}
