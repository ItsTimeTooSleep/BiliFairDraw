import assert from 'node:assert/strict'
import test from 'node:test'
import { capsules } from '../src/capsules.ts'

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
