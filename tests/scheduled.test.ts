import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  amend,
  atRound,
  authenticate,
  checkPrior,
  freeze,
  freezeWithStamp,
  registerDraw,
  roundFor,
  ruleHistory,
  structure,
  validate,
  type CreateRules,
} from '../core/protocol.ts'
import { drawVersion } from '../core/collection.ts'
import { compareNotice, shareText } from '../core/notices.ts'
import { reviewList } from './review-fixture.ts'
import { serverRules } from './server-fixture.ts'
import signed from './server-review.json' with { type: 'json' }

const drawAt = atRound(signed.beacon.round)
const cutoff = drawAt - 600
const input: CreateRules = {
  ...serverRules,
  cutoff,
  timing: undefined,
  auto: true,
  drawAt,
}
const created = registerDraw(input, cutoff - 1)
test('fixed schedule commits a future round before a list exists', async () => {
  assert.equal(created.round, signed.beacon.round)
  assert.equal(created.rules.timing, undefined)
  assert.deepEqual(await validate(created), created)
  await authenticate(signed.beacon, created.round)
  const changed = amend(
    created,
    { after: cutoff + 10, reason: 'delay' },
    cutoff,
  )
  assert.equal(changed.round, created.round)
  assert.deepEqual(ruleHistory(changed)[0], created)
  const locked = freeze(changed, reviewList, drawAt - 1, 'test')
  assert.equal(locked.round, created.round)
  assert.notEqual(drawVersion(locked), drawVersion(changed))
  assert.deepEqual(structure(locked), locked)
  checkPrior(locked, created)
  const other = registerDraw(
    { ...input, drawAt: drawAt + 3 },
    created.registered,
  )
  assert.notEqual(other.rulesHash, created.rulesHash)
  assert.throws(() => checkPrior(locked, other), /changed/)
  for (const event of [created, locked]) {
    assert.throws(() => structure({ ...event, round: event.round + 1 }))
    assert.throws(() => structure({ ...event, rules: other.rules }))
  }
  const post = shareText(created, 'https://example.org')
  assert.ok(post.includes('#' + created.round))
  assert.equal(compareNotice(changed, 'post', post), 'earlier')
  assert.equal(compareNotice(other, 'post', post), 'mismatch')
})
test('automatic start and fixed rounds are server-only and cannot drift', async () => {
  for (const change of [
    { collection: undefined },
    { auto: undefined },
    { drawAt: cutoff },
    { drawAt: cutoff + 12 },
    { drawAt: drawAt + 1 },
    { drawAt: null },
    { timing: { mode: 'notice', seconds: 600 } },
    { timing: serverRules.timing },
  ])
    assert.throws(() =>
      registerDraw({ ...input, ...change } as CreateRules, cutoff),
    )
  assert.throws(() => registerDraw(input, drawAt - 1))
  assert.throws(() => amend(created, { after: drawAt, reason: 'late' }, cutoff))
  assert.throws(
    () => freeze(created, reviewList, drawAt, 'test'),
    /roundClosed/,
  )
  await assert.rejects(
    freezeWithStamp(created, reviewList, () => drawAt),
    /roundClosed/,
  )
  let clock = drawAt - 1
  await assert.rejects(
    freezeWithStamp(
      created,
      reviewList,
      () => clock,
      async () => {
        clock = drawAt
        throw Error('late')
      },
    ),
    /roundClosed/,
  )
  const auto = registerDraw({ ...serverRules, auto: true }, cutoff)
  assert.equal(auto.round, 0)
  assert.equal(
    freeze(auto, reviewList, cutoff, 'test').round,
    roundFor(cutoff, 15),
  )
  assert.notEqual(auto.rulesHash, registerDraw(serverRules, cutoff).rulesHash)
})
