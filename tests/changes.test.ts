import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  amend,
  append,
  audit,
  freeze,
  prizeRanges,
  registerDraw,
  register,
  ruleHistory,
  structure,
  validate,
  type Amendment,
} from '../core/protocol.ts'
import { compareNotice, drawURL, shareText } from '../core/notices.ts'
import { cutoff, rules } from './draw-fixture.ts'

const start = cutoff - 600
const blank = { ...rules, prize: '' }
const first = registerDraw(
  {
    ...blank,
    count: 3,
    reserves: 1,
    extraPrizes: [{ name: '周边', count: 2 }],
  },
  start,
)
const delay = amend(first, { reason: '出差', after: cutoff + 600 }, start + 1)
const next = amend(
  delay,
  { reason: '加送', bonus: { name: '签名卡', count: 1 } },
  cutoff + 100,
)
const rows = Array.from({ length: 5 }, (_, i) => ({
  uid: String(i + 1),
  id: String(i + 1),
  time: cutoff,
}))

test('optional prize, fixed rank intervals, shared reserves and unsupported fields', () => {
  const { prize, ...omitted } = rules
  assert.deepEqual(registerDraw(omitted, start), registerDraw(blank, start))
  const obsolete = { ...first.rules, freezeBy: cutoff + 60 }
  assert.throws(() => register(obsolete, start))
  assert.throws(() => register({ ...blank, title: '' }, start))
  assert.throws(() => register({ ...blank, prize: ' ' }, start))
  assert.throws(() => register({ ...blank, extraPrizes: [] }, start))
  for (const p of [
    { name: '', count: 0 },
    { name: '', count: 1.2 },
    { name: '', count: 3 },
    { name: ' ', count: 1 },
    { name: '', count: 1, more: true },
  ])
    assert.throws(() => register({ ...first.rules, extraPrizes: [p] }, start))
  assert.deepEqual(prizeRanges(next.rules), [
    { start: 1, end: 1, name: '', count: 1 },
    { start: 2, end: 3, name: '周边', count: 2 },
    { start: 4, end: 4, name: '签名卡', count: 1 },
  ])
  assert.equal(next.rules.count, 4)
  assert.equal(next.rules.reserves, 1)
  assert.notEqual(
    register({ ...next.rules, prize: 'a' }, start).rulesHash,
    next.rulesHash,
  )
  assert.throws(() => registerDraw(next.rules, start))
  assert.throws(() =>
    amend(first, { bonus: { name: '', count: 997 }, reason: 'extra' }, start),
  )
})
test('only append or defer, with a reason, before confirmation', async () => {
  for (const change of [
    { reason: ' ', after: cutoff + 700 },
    { reason: 'x', after: cutoff + 600 },
    { reason: 'x', after: cutoff + 700, cutoff: 1 },
    { reason: 'x', bonus: { name: 'a', count: -1 } },
    { reason: 'x', after: cutoff + 700, bonus: { name: 'a', count: 1 } },
    { reason: 'x', at: start, after: cutoff + 800 },
  ])
    assert.throws(() => amend(next, change as Amendment, cutoff + 101))
  assert.throws(() => amend(next, { reason: 'x', after: cutoff + 900 }, start))
  assert.throws(() => freeze(next, rows, cutoff + 599, 'test'), /window/)
  assert.throws(() => freeze(next, rows.slice(1), cutoff + 600, 'test'), /few/)
  assert.throws(
    () =>
      freeze(
        next,
        [...rows.slice(1), { ...rows[0], time: cutoff + 1 }],
        cutoff + 600,
        'test',
      ),
    /few/,
  )
  const frozen = freeze(next, rows, cutoff + 600, 'test')
  assert.deepEqual(structure(frozen), frozen)
  await assert.rejects(validate(frozen))
  assert.throws(
    () => amend(frozen, { reason: 'x', after: cutoff + 900 }, cutoff + 601),
    /locked/,
  )
  const changed = structuredClone(frozen)
  changed.rules.changes![0].reason = 'different'
  assert.throws(() => structure(changed), /commitment/)
})
test('pre-amendment links match only actual history, updates extend the audit log', () => {
  assert.deepEqual(ruleHistory(next), [first, delay, next])
  const origin = 'https://example.com'
  for (const link of [
    drawURL(first, origin),
    shareText(delay, origin, true),
    delay.rulesHash,
  ])
    assert.equal(compareNotice(next, 'post', link), 'earlier')
  assert.equal(compareNotice(next, 'post', drawURL(next, origin)), 'full')
  assert.equal(
    compareNotice(
      next,
      'post',
      drawURL({ ...first, id: 'a'.repeat(64) }, origin),
    ),
    'mismatch',
  )
  const a = append(undefined, first, start),
    b = append(a, delay, start + 1),
    c = append(b, next, cutoff + 100)
  const d = append(c, freeze(next, rows, cutoff + 600, 'test'), cutoff + 600)
  audit([a, b, c, d], [a, b])
  assert.throws(() => audit([a, b, c, d, append(d, next, cutoff + 601)]))
  assert.throws(() => audit([append(undefined, next, start)]))
})
