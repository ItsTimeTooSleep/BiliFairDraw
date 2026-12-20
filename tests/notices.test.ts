import { test } from 'node:test'
import assert from 'node:assert/strict'
import { notices, drawURL, compareNotice } from '../core/notices.ts'
import { example } from '../core/example.ts'
import { register } from '../core/protocol.ts'
test('two notices are phase-bound, stable after drawing and bilingual', async () => {
  const e = await example()
  const early = register(e.rules, e.registered)
  const origin = 'https://draw.example'
  for (const en of [true, false]) {
    const before = notices(early, origin, en)
    const after = notices(e, origin, en)
    assert.equal(before.comment, '')
    assert.equal(before.post, after.post)
    assert.ok(before.post.includes(drawURL(e, origin)))
    assert.ok(
      before.post.includes(e.rulesHash) && after.comment.includes('UTC+8'),
    )
    assert.ok(
      after.comment.includes(e.snapshot!.hash) && after.comment.includes('128'),
    )
    for (const k of ['post', 'comment'] as const) {
      assert.equal(
        compareNotice(e, k, after[k].replaceAll('\n', '\r\n')),
        'full',
      )
      assert.equal(
        compareNotice(e, k, after[k].replace(e.id, '0'.repeat(64))),
        'mismatch',
      )
    }
    assert.equal(
      compareNotice(e, 'comment', after.comment.replace('128', '129')),
      'mismatch',
    )
    assert.equal(compareNotice(early, 'comment', after.comment), 'pending')
    assert.equal(compareNotice(e, 'post', e.rulesHash.toUpperCase()), 'hash')
    assert.equal(compareNotice(e, 'comment', e.rulesHash), 'mismatch')
    assert.equal(compareNotice(e, 'comment', e.snapshot!.hash), 'hash')
  }
})

test('reject malformed, duplicate and mismatched links', async () => {
  const e = await example()
  const origin = 'https://draw.example'
  const url = drawURL(e, origin)
  assert.equal(url, origin + '/draw/' + e.id + '#' + e.rulesHash)
  for (const link of [
    url + '/extra',
    url + '\n' + url,
    url.replace(e.rulesHash, '1'.repeat(64)),
    url.split('#')[0],
  ]) {
    assert.equal(compareNotice(e, 'post', link), 'mismatch')
    assert.equal(
      compareNotice(e, 'post', notices(e, origin).post.replace(url, link)),
      'mismatch',
    )
  }
})
