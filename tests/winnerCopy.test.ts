import { test } from 'node:test'
import assert from 'node:assert/strict'
import { winnerCopy } from '../src/winnerCopy.ts'
const rows = [
  { id: '1', uid: '123456789012345678', time: 1, name: '小明' },
  { id: '2', uid: '9', time: 2, name: '小红' },
  { id: '3', uid: '123456789012345678', time: 3, name: '小明' },
  { id: '4', uid: '10', time: 4, name: '候补' },
]
test('copy formats preserve rank, repeated winners and decimal IDs without announcement suffixes', () => {
  const profiles = new Map(rows.map((row) => [row.id, row]))
  assert.deepEqual(winnerCopy(rows.slice(0, 3), profiles), {
    names: '小明 123456789012345678\n小红 9\n小明 123456789012345678',
    mentionsWithUID:
      '@小明 123456789012345678\n@小红 9\n@小明 123456789012345678',
    mentions: '@小明 @小红 @小明',
  })
})
test('missing or mismatched profiles never yield a partial winner list', () => {
  assert.equal(winnerCopy([], new Map()), undefined)
  assert.equal(winnerCopy(rows, new Map([['1', rows[0]]])), undefined)
  assert.equal(winnerCopy([rows[0]], new Map([['1', rows[1]]])), undefined)
})
