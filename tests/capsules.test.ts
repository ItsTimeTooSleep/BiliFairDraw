import assert from 'node:assert/strict'
import test from 'node:test'
import { capsules } from '../src/capsules.ts'
import {
  bowl,
  colors,
  initial,
  offsets,
  orbit,
  pegRadius,
  radius,
  simulate,
} from '../src/guideMachine.ts'

test('a stationary drum cannot launch capsules', () => {
  for (const { balls } of simulate(initial, false)) {
    balls.forEach((b, i) =>
      assert.ok(Math.hypot(b.x - initial[i].x, b.y - initial[i].y) < 0.25),
    )
  }
})

test('the crank lifts and releases four capsules without crossing the drum or lifters', () => {
  const frames = simulate()
  assert.equal(frames[0].angle, 0)
  assert.equal(frames.at(-1)!.angle, 360)
  for (const { angle, balls } of frames) {
    assert.equal(balls.length, colors.length)
    for (const [i, b] of balls.entries()) {
      assert.ok(Math.hypot(b.x, b.y) + radius <= bowl)
      for (const offset of offsets) {
        const phase = ((angle + offset) * Math.PI) / 180
        assert.ok(
          Math.hypot(
            b.x - orbit * Math.cos(phase),
            b.y - orbit * Math.sin(phase),
          ) >=
            radius + pegRadius,
        )
      }
      for (const a of balls.slice(0, i))
        assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= 2 * radius)
    }
  }
  const after = frames.filter((f) => f.angle === 360)
  assert.ok(frames.some((f) => f.balls.some((b) => b.y < -30)))
  // Gravity still acts after the crank stops. The last tenth of a second is at rest.
  const last = after.at(-1)!.balls
  assert.ok(after[0].balls.some((b, i) => last[i].y - b.y > 20))
  last.forEach((b, i) => {
    const prior = after.at(-13)!.balls[i]
    assert.ok(Math.hypot(b.x - prior.x, b.y - prior.y) < 0.1)
    assert.ok(Math.abs(b.angle - prior.angle) < 1)
  })
})

test('capsules hold through wind-up and roll only as they travel', () => {
  for (const { frames } of capsules) {
    assert.equal(frames[0].transform, frames[1].transform)
    assert.equal(frames.at(-1)?.offset, 1)
    const positions = frames.map(({ transform }) =>
      String(transform)
        .match(/-?[\d.]+/g)!
        .map(Number),
    )
    const [x, , angle] = positions[0]
    for (const [nextX, , nextAngle] of positions) {
      const roll = (((nextAngle - angle) * Math.PI) / 180) * 32
      assert.ok(Math.abs(nextX - x - roll) < 0.02)
    }
  }
})
