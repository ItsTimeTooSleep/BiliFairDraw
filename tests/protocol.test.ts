import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalize,
  verify,
  validate,
  append,
  audit,
  register,
  atRound,
  freeze,
  sourceOf,
  resolveDraw,
} from '../core/protocol.ts'
import { example, packet } from '../core/example.ts'
test('historical quicknet known answer, tampered proof and early copy', async () => {
  const e = await example()
  assert.deepEqual(e.result!.ranking, [
    '800068',
    '800073',
    '800092',
    '800029',
    '800089',
  ])
  await verify(e, await validate(e))
  for (const edit of [
    (x: typeof e) => x.result!.ranking.reverse(),
    (x: typeof e) => x.snapshot!.entries.reverse(),
    (x: typeof e) => (x.rules.title += 'x'),
    (x: typeof e) => x.result!.beacon.round++,
    (x: typeof e) => (x.result!.beacon.signature = 'c'.repeat(96)),
    (x: typeof e) => (x.result!.beacon.randomness = '1'.repeat(64)),
    (x: typeof e) => (x.id = '0'.repeat(64)),
  ]) {
    const x = structuredClone(e)
    edit(x)
    await assert.rejects(verify(x))
  }
  const other = freeze(
    register(e.rules, e.registered),
    e.snapshot!.entries.slice(1),
    e.snapshot!.at,
    e.snapshot!.timestamp,
  )
  await assert.rejects(verify(e, other), /changed/)
  await assert.rejects(resolveDraw(e, { ...packet, round: packet.round - 1 }))
})
test('filter before dedup, decimal IDs, ties and conflicting IDs', () => {
  const l = [
    { uid: '10', time: 10, id: '9007199254740999' },
    { uid: '2', time: 9, id: '11' },
    { uid: '2', time: 11, id: '3' },
    { uid: '2', time: 9, id: '9' },
  ]
  assert.deepEqual(normalize(l, 10), [l[3], l[0]])
  assert.deepEqual(normalize([...l].reverse(), 10), [l[3], l[0]])
  assert.throws(() => normalize([...l, { uid: '1', time: 2, id: '9' }], 10))
  assert.equal(
    sourceOf('https://www.bilibili.com/video/BV1eAtYzqEnK/?a=1'),
    'BV1eAtYzqEnK',
  )
  assert.equal(sourceOf('https://t.bilibili.com/123456'), '123456')
  assert.equal(sourceOf('https://evil.test/123456'), '')
})
test('fixed round and log rollback / fork / repeated commit', async () => {
  const e = await example(),
    f = await validate(e),
    r = register(e.rules, e.registered)
  const { at, entries, timestamp } = e.snapshot!
  const delay = atRound(e.round) - at
  assert.ok(delay >= 600 && delay < 603)
  assert.throws(() => freeze(r, entries, e.rules.cutoff, timestamp), /window/)
  assert.throws(() => freeze(r, entries, at, ''), /timestamp/)
  assert.throws(() => freeze(f, entries, at, timestamp), /window/)
  await assert.rejects(
    validate({ ...e, version: 'BFD/1' } as unknown as typeof e),
    /commitment/,
  )
  const a = append(undefined, r, r.registered),
    b = append(a, f, e.snapshot!.at),
    c = append(b, e, atRound(e.round))
  audit([a, b, c], [a, b])
  assert.throws(() => audit([a], [a, b]))
  assert.throws(() => audit([a, b, append(b, f, e.snapshot!.at)]))
  assert.throws(() => audit([a, append(a, f, e.snapshot!.at - 1)], [a, b]))
})
