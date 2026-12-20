import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rules, entries, cutoff, data } from './draw-fixture.ts'
import {
  freezeWithStamp,
  register,
  validate,
  atRound,
  hash,
  roundFor,
} from '../core/protocol.ts'
import { notices, drawURL, compareNotice } from '../core/notices.ts'
import { stampTime } from '../core/timestamp.ts'
const timestamp = readFileSync(
  new URL('./freetsa.b64', import.meta.url),
  'utf8',
)
const at = 1797749746
const event = register(rules, cutoff - 86400)
const issue = async () => timestamp
test('BFD/2 permits closing before or at registration, but cannot freeze before registration', async () => {
  for (const registered of [cutoff, at]) {
    const draw = register(rules, registered)
    assert.equal(draw.rulesHash, event.rulesHash)
    const frozen = await freezeWithStamp(draw, entries, () => at, issue)
    assert.deepEqual(await validate(frozen), frozen)
    await assert.rejects(validate({ ...frozen, registered: at + 1 }), /window/)
  }
  await assert.rejects(
    freezeWithStamp(register(rules, at + 1), entries, () => at + 1, issue),
    /timestamp/,
  )
  for (const invalid of [-1, 0, 4102444800]) {
    assert.throws(() => register({ ...rules, cutoff: invalid }, at), /time/)
  }
})
test('timestamp verification reads only the supplied byte range', async () => {
  const bytes = new Uint8Array(data.length + 2)
  bytes.set(data, 1)
  assert.equal(await stampTime(bytes.subarray(1, -1), timestamp), at)
  await assert.rejects(stampTime(bytes, timestamp))
})
test('real RFC3161 response locks a delayed draw, list, rules, and round', async () => {
  assert.equal(event.round, 0)
  assert.equal(await stampTime(data, timestamp), at)
  const frozen = await freezeWithStamp(event, entries, () => at, issue)
  assert.equal(frozen.round, 34982328)
  assert.equal(atRound(frozen.round) - at, 602)
  assert.equal(frozen.rulesHash, event.rulesHash)
  assert.deepEqual(await validate(frozen), frozen)
  await assert.rejects(
    freezeWithStamp(event, entries, () => cutoff, issue),
    /window/,
  )
  await assert.rejects(
    freezeWithStamp(event, entries, () => at + 1000, issue),
    /timestamp/,
  )
  await assert.rejects(
    freezeWithStamp(frozen, entries, () => at, issue),
    /window/,
  )
  await assert.rejects(validate({ ...frozen, round: frozen.round + 1 }))
  const s = frozen.snapshot!
  await assert.rejects(
    validate({
      ...frozen,
      snapshot: { ...s, at: at + 3 },
      round: roundFor(at + 3),
    }),
  )
  const altered = entries.slice(0, 1)
  await assert.rejects(
    validate({
      ...frozen,
      snapshot: { ...s, entries: altered, hash: hash(altered) },
    }),
  )
  const changed = register({ ...rules, title: 'Another draw' }, cutoff - 3600)
  await assert.rejects(
    freezeWithStamp(changed, entries, () => at, issue),
    /timestamp/,
  )
  const raw = Buffer.from(timestamp, 'base64')
  raw[raw.length - 1] ^= 1
  await assert.rejects(
    validate({
      ...frozen,
      snapshot: { ...s, timestamp: raw.toString('base64') },
    }),
  )
  await assert.rejects(
    validate({ ...frozen, snapshot: { ...s, timestamp: '' } }),
  )
})
test('short link works before and after freezing and optional comment binds list and round', async () => {
  const frozen = await freezeWithStamp(event, entries, () => at, issue)
  for (const en of [true, false]) {
    const origin = 'https://draw.example'
    const initial = notices(event, origin, en)
    const { post, comment } = notices(frozen, origin, en)
    assert.equal(initial.comment, '')
    assert.equal(post, initial.post)
    assert.equal(post.split('\n').length, 2)
    assert.equal(compareNotice(frozen, 'post', drawURL(event, origin)), 'full')
    assert.equal(compareNotice(frozen, 'post', post), 'full')
    assert.ok(
      comment.includes('#' + frozen.round) &&
        comment.includes(frozen.snapshot!.hash),
    )
    assert.equal(compareNotice(frozen, 'comment', comment), 'full')
    const legacyURL = origin + '/#draw/' + event.id + '/' + event.rulesHash
    for (const field of ['post', 'comment'] as const) {
      const old = { post, comment }[field].replace(
        drawURL(event, origin),
        legacyURL,
      )
      assert.equal(compareNotice(frozen, field, old), 'mismatch')
    }
    assert.equal(
      compareNotice(frozen, 'comment', comment.replace('#34982328', '#42')),
      'mismatch',
    )
  }
})
