import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  amend,
  append,
  audit,
  cancelDraw,
  cancellationReasons,
  freeze,
  hash,
  register,
  ruleHistory,
  validate,
  verify,
  type Cancellation,
} from '../core/protocol.ts'
import { cutoff, entries, rules } from './draw-fixture.ts'
import { drawVersion } from '../core/collection.ts'

const first = register(rules, cutoff - 2)
const event = amend(first, { reason: 'delay', after: cutoff + 5 }, cutoff - 1)
const frozen = freeze(event, entries, cutoff + 5, 'sample')
const cancelled = cancelDraw(event, { reason: 'entries' }, cutoff)

test('cancellation preserves links, commits the explanation and ends the log', async () => {
  assert.deepEqual(ruleHistory(cancelled), [first, event])
  assert.equal(cancelled.rulesHash, event.rulesHash)
  assert.notEqual(drawVersion(event), drawVersion(cancelled))
  for (const reason of cancellationReasons) {
    const record = cancelDraw(event, { reason, detail: '说明' }, cutoff)
    assert.deepEqual(await validate(record), record)
  }
  const a = append(undefined, first, cutoff - 2)
  const b = append(a, event, cutoff - 1)
  const c = append(b, cancelled, cutoff)
  assert.equal(c.kind, 'cancelled')
  assert.equal(c.digest, hash(cancelled))
  audit([a, b, c])
  for (const next of [frozen, event, cancelled])
    assert.throws(
      () => audit([a, b, c, append(c, next, cutoff + 6)]),
      /duplicate/,
    )
  const d = append(b, frozen, cutoff + 5)
  assert.throws(
    () => audit([a, b, d, append(d, cancelled, cutoff + 6)]),
    /duplicate/,
  )
  assert.throws(
    () => amend(cancelled, { reason: 'x', after: cutoff + 10 }),
    /locked/,
  )
  assert.throws(
    () => freeze(cancelled, entries, cutoff + 6, 'sample'),
    /locked/,
  )
  for (const previous of [frozen, cancelled])
    assert.throws(
      () => cancelDraw(previous, { reason: 'prize' }, cutoff + 6),
      /locked/,
    )
  await assert.rejects(verify(cancelled), /missing/)
  await assert.rejects(
    validate({ ...frozen, cancellation: cancelled.cancellation }),
    /commitment/,
  )
  await assert.rejects(
    validate({ ...cancelled, result: {} as never }),
    /commitment/,
  )
})

test('no invented reasons, empty explanations, extra fields or backdating', async () => {
  for (const input of [
    {},
    { reason: 'unknown' },
    { reason: 'source', at: cutoff },
    { reason: 'other' },
    ...['', '  ', '\u200b', 'abc\nxyz', 'x'.repeat(161), 42].map((detail) => ({
      reason: 'other',
      detail,
    })),
  ])
    assert.throws(() => cancelDraw(event, input as Cancellation, cutoff))
  await assert.rejects(
    validate({
      ...cancelled,
      cancellation: { at: cutoff - 2, reason: 'rules' },
    }),
  )
})
