import { test } from 'node:test'
import assert from 'node:assert/strict'
import { example } from '../core/example.ts'
import { compareRecords } from '../core/compare.ts'
test('independent record comparison reports missing, changed and unconfirmed UIDs', async () => {
  const e = await example()
  const [first, second, ...rest] = e.snapshot!.entries
  const result = compareRecords(e, [
    ...rest,
    { ...first, uid: '1' },
    { ...second, time: 1 },
  ])
  assert.deepEqual(result.absent, [{ ...first, uid: '1' }])
  assert.deepEqual(result.unconfirmed, [first])
  assert.equal(result.changed[0].published.uid, second.uid)
  assert.equal(result.matched, 126)
})
