import test from 'node:test'
import assert from 'node:assert/strict'
import { capture, captureError } from '../src/capture.ts'
import { defaults, selectComments } from '../core/filters.ts'

const guest = () =>
  Response.json({
    code: -101,
    data: {
      isLogin: false,
      wbi_img: {
        img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
        sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
      },
    },
  })
const source = 'BV1rbyfBCEgz'
const row = (n: number) => ({
  rpid_str: String(123456789012345678n + BigInt(n)),
  mid_str: String(n + 1),
  ctime: 100 + n,
  rcount: 0,
})
const read = () => capture(source, new AbortController().signal, () => {})

test('Reject empty comment pages if a video or dynamic advertises comments', async (t) => {
  const fetchPage = (source: string) =>
    capture(source, new AbortController().signal, () => {})
  let total = 59
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    const data = input.includes('/view?')
      ? { aid: 123, stat: { reply: total } }
      : input.includes('/detail?')
        ? {
            item: {
              basic: { comment_id_str: '91919191919', comment_type: 17 },
              modules: { module_stat: { comment: { count: total } } },
            },
          }
        : { cursor: { all_count: 0, is_end: true }, replies: null }
    return Response.json({ code: 0, data })
  })
  await assert.rejects(fetchPage('BV1eAtYzqEnK'), /emptySource/)
  await assert.rejects(fetchPage('91919191919'), /emptySource/)
  total = 0
  assert.deepEqual(await fetchPage('BV1eAtYzqEnK'), [])
})
test('Reject a shrinking page total while reading', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    const data = input.includes('/view?')
      ? { aid: 123 }
      : !input.includes('pagination_str')
        ? {
            cursor: {
              all_count: 2,
              is_end: false,
              pagination_reply: { next_offset: 'next' },
            },
            replies: [row(1)],
          }
        : { cursor: { all_count: 1, is_end: true }, replies: [] }
    return Response.json({ code: 0, data })
  })
  await assert.rejects(read(), /pageChanged/)
})

test('cursor pagination counts pinned roots once, excludes nested replies and keeps the earliest comment', async (t) => {
  const offset = '{"cursor":"a+b/%="}'
  const pin = { ...row(0), rcount: 1 }
  let pages = 0
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    if (input.includes('/view?'))
      return Response.json({ code: 0, data: { aid: 123, stat: { reply: 98 } } })
    const url = new URL(input)
    assert.equal(url.pathname, '/x/v2/reply/wbi/main')
    assert.equal(url.searchParams.get('mode'), '2')
    assert.match(url.searchParams.get('w_rid')!, /^[0-9a-f]{32}$/)
    assert.equal(
      url.searchParams.get('pagination_str'),
      pages ? JSON.stringify({ offset }) : null,
    )
    const first = ++pages === 1
    const replies = Array.from({ length: first ? 30 : 24 }, (_, i) => {
      const n = (first ? 1 : 31) + i
      return {
        ...row(n),
        rcount: n <= 42 ? 1 : 0,
        ...(n === 54 ? { mid_str: pin.mid_str } : {}),
      }
    })
    return Response.json({
      code: 0,
      data: {
        cursor: {
          all_count: 98,
          is_end: !first,
          pagination_reply: { next_offset: offset },
        },
        replies,
        top_replies: [pin],
        top: { upper: pin },
      },
    })
  })
  const rows = await read()
  assert.equal(pages, 2)
  assert.equal(rows.length, 55)
  const entries = selectComments(rows, {
    source,
    cutoff: 200,
    count: 1,
    reserves: 0,
    title: 'test',
    prize: '',
  })
  assert.equal(entries.length, 54)
  assert.equal(entries[0].id, pin.rpid_str)
})

test('reject missing cursors, pagination loops and a truncated last page', async (t) => {
  let mode = 'missing'
  let page = 0
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    if (input.includes('/view?'))
      return Response.json({ code: 0, data: { aid: 123 } })
    assert.ok(++page < 5)
    return Response.json({
      code: 0,
      data: {
        cursor: {
          all_count: 9,
          is_end: mode === 'end',
          pagination_reply: { next_offset: mode === 'loop' ? 'same' : '' },
        },
        replies: [row(page)],
      },
    })
  })
  for (mode of ['missing', 'end', 'loop'])
    await assert.rejects(read(), /partialComments/)
  assert.equal(page, 4)
})

test('reject a preview that reports an early end below the video total', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    const data = input.includes('/view?')
      ? { aid: 123, stat: { reply: 98 } }
      : {
          cursor: { all_count: 3, is_end: true },
          replies: [row(1), row(2), row(3)],
        }
    return Response.json({ code: 0, data })
  })
  await assert.rejects(read(), /partialComments/)
})

test('use complete embedded replies and fetch a partial thread independently', async (t) => {
  const a = row(1),
    b = row(2)
  const child = { ...row(3), root_str: a.rpid_str }
  const other = { ...row(4), root_str: b.rpid_str }
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    if (input.includes('/view?'))
      return Response.json({ code: 0, data: { aid: 123 } })
    if (input.includes('/reply/reply?')) {
      requests++
      assert.equal(new URL(input).searchParams.get('root'), b.rpid_str)
      return Response.json({
        code: 0,
        data: {
          page: { num: 1, count: 2 },
          replies: [other, { ...row(5), root_str: b.rpid_str }],
        },
      })
    }
    return Response.json({
      code: 0,
      data: {
        cursor: { all_count: 5, is_end: true },
        replies: [
          { ...a, rcount: 1, replies: [child] },
          { ...b, rcount: 2, replies: [other] },
        ],
      },
    })
  })
  const result = await capture(source, new AbortController().signal, () => {}, {
    ...defaults,
    scope: 'all',
  })
  assert.equal(requests, 1)
  assert.equal(result.filter((x) => x.reply).length, 3)
  assert.equal(new Set(result.map((x) => x.id)).size, 5)
})

test('stop on access restrictions and expose only known error codes', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: -352 }),
  )
  await assert.rejects(read(), /limited/)
  assert.equal(request.mock.callCount(), 1)
  assert.equal(captureError(Error('limited')), 'limited')
  assert.equal(captureError(Error('transfer')), 'transfer')
  assert.equal(captureError(Error('some raw response')), 'capture')
})

test('dynamic reactions follow the offset, intersect by UID and reject loops', async (t) => {
  const id = '91919191919'
  const filters = {
    ...defaults,
    scope: 'none' as const,
    like: true,
    repost: true,
  }
  const offset = 'next+/='
  let loop = false
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return guest()
    const { pathname, searchParams } = new URL(input)
    assert.equal(searchParams.get('id'), id)
    assert.ok(searchParams.has('w_rid') && searchParams.has('wts'))
    if (pathname.endsWith('/detail'))
      return Response.json({
        code: 0,
        data: {
          item: {
            modules: {
              module_stat: { like: { count: 2 }, forward: { count: 1 } },
            },
          },
        },
      })
    assert.equal(pathname, '/x/polymer/web-dynamic/v1/detail/reaction')
    const second = searchParams.has('offset')
    if (second) assert.equal(searchParams.get('offset'), offset)
    return Response.json({
      code: 0,
      data: {
        items: second
          ? [{ mid: 8, action: '转发了' }]
          : [
              { mid: 7, action: '赞了' },
              {
                mid: 8,
                action: '赞了',
                name: '星星',
                face: 'https://i0.hdslb.com/bfs/face/a.jpg',
              },
            ],
        has_more: !second || loop,
        offset,
      },
    })
  })
  const collect = () =>
    capture(id, new AbortController().signal, () => {}, filters, 200)
  const rows = await collect()
  assert.equal(rows.find((row) => row.uid === '8')?.name, '星星')
  assert.equal(
    rows.find((row) => row.uid === '8')?.avatar,
    'https://i0.hdslb.com/bfs/face/a.jpg',
  )
  const entries = selectComments(rows, {
    source: id,
    filters,
    cutoff: 200,
    count: 1,
    reserves: 0,
    title: 'test',
    prize: '',
  })
  assert.deepEqual(entries, [{ uid: '8', id: '8', time: 200 }])
  loop = true
  await assert.rejects(collect(), /partialReactions/)
})
