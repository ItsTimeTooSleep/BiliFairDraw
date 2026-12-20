import test from 'node:test'
import assert from 'node:assert/strict'
import { capture } from '../src/capture.ts'

test('Reject empty comment pages if a video or dynamic advertises comments', async (t) => {
  const fetchPage = (source: string) =>
    capture(source, new AbortController().signal, () => {})
  let total = 59
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const data = input.includes('/view?')
      ? { aid: 123, stat: { reply: total } }
      : input.includes('/detail?')
        ? {
            item: {
              basic: { comment_id_str: '91919191919', comment_type: 17 },
              modules: { module_stat: { comment: { count: total } } },
            },
          }
        : { page: { count: 0, num: 1 }, replies: null }
    return Response.json({ code: 0, data })
  })
  await assert.rejects(fetchPage('BV1eAtYzqEnK'), /emptySource/)
  await assert.rejects(fetchPage('91919191919'), /emptySource/)
  total = 0
  assert.deepEqual(await fetchPage('BV1eAtYzqEnK'), [])
})
test('Reject a shrinking page total while reading', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const data = input.includes('/view?')
      ? { aid: 123 }
      : input.includes('&pn=1')
        ? {
            page: { count: 2, num: 1 },
            replies: [{ mid: 1, rpid: 1, ctime: 1 }],
          }
        : { page: { count: 1, num: 2 }, replies: [] }
    return Response.json({ code: 0, data })
  })
  await assert.rejects(
    capture('BV1eAtYzqEnK', new AbortController().signal, () => {}),
    /partial/,
  )
})
