import assert from 'node:assert/strict'
import test from 'node:test'
import { capsules } from '../src/capsules.ts'
import { initial, turn, transform, radius } from '../src/guideMachine.ts'

test('guide capsules move independently, stay in the bowl and resume from rest', () => {
  let pile = initial
  for (let cycle = 0; cycle < 8; cycle++) {
    const { frames, end } = turn(pile)
    const paths = frames.map((track, i) => {
      assert.equal(track[0].transform, transform(pile[i]))
      assert.equal(track.at(-1)?.transform, transform(end[i]))
      return track.map((frame) =>
        String(frame.transform)
          .match(/-?[\d.]+/g)!
          .map(Number),
      )
    })
    const r = radius + 1.8
    for (const [i, path] of paths.entries()) {
      for (const [k, [x, y]] of path.entries()) {
        assert.ok(Math.hypot(x - 113, y - 91) + r <= 65.5)
        assert.ok(y + r <= 129.5)
        for (let j = 0; j < i; j++) {
          const [ox, oy] = paths[j][k]
          assert.ok(Math.hypot(x - ox, y - oy) >= 2 * r)
        }
      }
      const [x, y] = path.at(-2)!
      assert.ok(Math.hypot(end[i].x - x, end[i].y - y) < 0.6)
    }
    // A rigid group rotation cannot increase the distance between neighbours.
    const distances = paths[1].map(([x, y], i) =>
      Math.hypot(x - paths[2][i][0], y - paths[2][i][1]),
    )
    if (!cycle) assert.ok(Math.max(...distances) - distances[0] > 25)
    pile = end
  }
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
