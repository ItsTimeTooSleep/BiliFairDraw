import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  amend,
  atRound,
  freeze,
  freezeWithStamp,
  register,
  registerDraw,
  ruleHistory,
  structure,
  timingOf,
  validate,
  type DrawTiming,
} from '../core/protocol.ts'
import { entries, cutoff, rules } from './draw-fixture.ts'

const at = 1797749746
const create = (timing: DrawTiming) =>
  registerDraw({ ...rules, timing }, cutoff)
test('the original ten-minute commitment and signed round are preserved', async () => {
  const old = register(rules, cutoff)
  const notice = create({ mode: 'notice', seconds: 600 })
  assert.deepEqual(old, notice)
  assert.deepEqual(timingOf(old.rules), { mode: 'notice', seconds: 600 })
  assert.equal(
    old.rulesHash,
    '7605497f5ec08985329f9b16b8f884e479ede5c91f6a3c51e159e57e30afe01f',
  )
  const stamp = readFileSync(new URL('./freetsa.b64', import.meta.url), 'utf8')
  const frozen = freeze(old, entries, at, stamp)
  assert.equal((await validate(frozen)).round, 34982328)
  // Even recomputing the round and rules cannot repurpose the old signed stamp.
  await assert.rejects(
    validate(
      freeze(create({ mode: 'quick', seconds: 30 }), entries, at, stamp),
    ),
  )
  let time = at
  await assert.rejects(
    freezeWithStamp(
      old,
      entries,
      () => time,
      async () => {
        time = atRound(frozen.round)
        return stamp
      },
    ),
    /timestamp/,
  )
})
test('quick and custom draws commit to both the mode and the first eligible round', () => {
  const quick = create({ mode: 'quick', seconds: 30 })
  assert.equal(
    quick.rulesHash,
    '602c910ad1e8071305aa32ae6d75367be53bff004689f26b5a840d90d762b6ea',
  )
  assert.equal(freeze(quick, entries, at, 'sample').round, 34982138)
  assert.notEqual(
    quick.rulesHash,
    create({ mode: 'notice', seconds: 30 }).rulesHash,
  )
  for (const mode of ['quick', 'notice'] as const) {
    for (const seconds of [15, 30, 31, 75, 600, 86400]) {
      const draw = create({ mode, seconds })
      const amended = amend(
        draw,
        { after: cutoff + 5, reason: 'later' },
        cutoff + 1,
      )
      assert.deepEqual(ruleHistory(amended), [draw, amended])
      for (const issued of [at, at + 1, at + 2]) {
        const frozen = freeze(amended, entries, issued, 'sample')
        const delta = atRound(frozen.round) - issued - seconds
        assert.ok(delta >= 0 && delta < 3)
        assert.deepEqual(structure(frozen), frozen)
        assert.throws(
          () => structure({ ...frozen, round: frozen.round - 1 }),
          /commitment/,
        )
        assert.throws(
          () =>
            structure({
              ...frozen,
              rules: { ...frozen.rules, timing: { mode, seconds: 45 } },
            }),
          /commitment/,
        )
      }
    }
  }
})
test('reject malformed waits before either creation or proof verification', () => {
  for (const invalid of [
    null,
    [],
    {},
    { mode: 'bad', seconds: 30 },
    { mode: 'quick', seconds: 30, more: true },
    ...[0, 14, 86401, 15.5, '30', null, NaN].map((seconds) => ({
      mode: 'quick',
      seconds,
    })),
  ]) {
    const timing = invalid as DrawTiming
    assert.throws(() => create(timing), /timing/)
    assert.throws(() => register({ ...rules, timing }, cutoff), /timing/)
  }
})
