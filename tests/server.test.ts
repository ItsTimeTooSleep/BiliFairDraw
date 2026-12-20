import test from 'node:test'
import assert from 'node:assert/strict'
import {
  register,
  freeze,
  validate,
  amend,
  ruleHistory,
  resolveDraw,
  verify,
} from '../core/protocol.ts'
import { serverRules } from './server-fixture.ts'
import { reviewList, timedRules } from './review-fixture.ts'
import signed from './server-review.json' with { type: 'json' }

test('server origin survives amendments and cannot be substituted on a timestamped proof', async () => {
  const base = register(serverRules, signed.at - 3)
  const local = register(timedRules, base.registered)
  assert.notEqual(base.rulesHash, local.rulesHash)
  const updated = amend(
    base,
    { reason: 'More prizes', bonus: { name: 'ticket', count: 1 } },
    signed.at - 2,
  )
  assert.deepEqual(ruleHistory(updated)[0], base)
  assert.throws(() =>
    register({ ...serverRules, collection: 'fake' as 'server' }),
  )
  const locked = freeze(base, reviewList, signed.at, signed.timestamp)
  await validate(locked)
  await assert.rejects(
    validate(freeze(local, reviewList, signed.at, signed.timestamp)),
  )
  const ranked = await resolveDraw(locked, signed.beacon)
  assert.deepEqual(await verify(ranked), ranked)
})
