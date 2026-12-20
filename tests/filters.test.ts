import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, selectComments, eligibility } from '../core/filters.ts'
import { register, freeze, validate, structure } from '../core/protocol.ts'
import { example } from '../core/example.ts'
import { compareRecords } from '../core/compare.ts'

test('custom rules: filter before dedup, publish commitments and strip local details', async () => {
  const e = await example()
  const cutoff = e.rules.cutoff
  const f = {
    ...defaults,
    start: cutoff - 80,
    level: 3,
    vip: true,
    keyword: '奖',
    blocked: '广告',
    minLength: 2,
    maxLength: 4,
    uniqueText: true,
    exclude: ['7'],
  }
  const r = { ...e.rules, count: 1, reserves: 0, filters: f }
  const post = register(r, e.registered)
  for (const field of ['scope', 'like', 'repost', 'follow'] as const) {
    const incomplete: Partial<typeof f> = { ...f }
    delete incomplete[field]
    assert.throws(
      () => register({ ...r, filters: incomplete as typeof f }, e.registered),
      /filters/,
    )
  }
  const comment = {
    id: '9',
    uid: '1',
    text: '奖品',
    time: cutoff - 1,
    level: 5,
    vip: true,
  }
  const all = [
    comment,
    { ...comment, id: '1', text: '奖', time: cutoff - 10 },
    { ...comment, id: '10', text: '奖品😀', time: cutoff },
    { ...comment, id: '11', uid: '2', time: cutoff },
    { ...comment, id: '20', uid: '3', text: '奖品广告' },
    { ...comment, id: '30', uid: '4', level: 2 },
    { ...comment, id: '40', uid: '5', vip: false },
    { ...comment, id: '50', uid: '6', time: cutoff - 81 },
    { ...comment, id: '60', uid: '7', text: '奖奖' },
    { ...comment, id: '70', uid: '8', text: '奖品123' },
    { ...comment, id: '80', uid: '9', text: '奖品1', time: cutoff + 1 },
  ]
  const selected = selectComments([...all].reverse(), r)
  assert.deepEqual(selected, [{ id: '9', uid: '1', time: cutoff - 1 }])
  const frozen = freeze(post, selected, e.snapshot!.at, e.snapshot!.timestamp)
  assert.deepEqual(structure(frozen), frozen)
  await assert.rejects(validate(frozen))
  assert.equal(compareRecords(frozen, all).matched, 1)
  assert.match(eligibility(r, false), /等级 ≥ LV3/)
  assert.ok(!JSON.stringify(frozen.snapshot).includes('奖品'))
  const other = register(
    { ...r, filters: { ...f, keep: 'last' } },
    e.registered,
  )
  assert.notEqual(other.rulesHash, post.rulesHash)
  assert.equal(selectComments(all, other.rules)[0].id, '10')
  await assert.rejects(() => validate({ ...frozen, rules: other.rules }))
  assert.throws(
    () => selectComments([{ ...comment, level: undefined }], r),
    /metadata/,
  )
  assert.throws(
    () => selectComments([{ ...comment, text: undefined }], r),
    /metadata/,
  )
  assert.throws(
    () => register({ ...r, filters: { ...f, minLength: 5 } }, e.registered),
    /filters/,
  )
  assert.throws(
    () =>
      register({ ...r, filters: { ...f, start: cutoff + 1 } }, e.registered),
    /filters/,
  )
})
