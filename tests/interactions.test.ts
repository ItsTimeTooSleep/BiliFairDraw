import test from 'node:test'
import assert from 'node:assert/strict'
import each from './each.json' with { type: 'json' }
import { example } from '../core/example.ts'
import {
  freeze,
  register,
  resolveDraw,
  verify,
  winningEntries,
  hash,
} from '../core/protocol.ts'
import {
  defaults,
  eligibility,
  selectComments,
  type Filters,
} from '../core/filters.ts'
import { compareRecords } from '../core/compare.ts'
import { compareNotice, notices } from '../core/notices.ts'
import { capture } from '../src/capture.ts'

test('any nonempty action selection intersects by UID and requires all selected evidence', async () => {
  const e = await example()
  for (const scope of ['top', 'nested', 'all', 'none'] as const) {
    for (let mask = 0; mask < 8; mask++) {
      const f = {
        ...defaults,
        scope,
        like: !!(mask & 1),
        repost: !!(mask & 2),
        follow: !!(mask & 4),
      }
      const r = { ...e.rules, filters: f }
      if (scope === 'none' && !f.like && !f.repost) {
        assert.throws(() => register(r, e.registered), /filters/)
        continue
      }
      const draw = register(r, e.registered)
      const row = {
        uid: '1',
        id: '1',
        time: r.cutoff,
        reply: scope === 'nested',
        liked: true,
        reposted: true,
        following: true,
      }
      const pick = (fields: object) =>
        selectComments([{ ...row, ...fields }], r).length
      assert.equal(pick({}), 1)
      for (const [key, needed] of [
        ['liked', f.like],
        ['reposted', f.repost],
        ['following', f.follow],
      ] as const) {
        assert.equal(pick({ [key]: false }), needed ? 0 : 1)
        if (needed) assert.throws(() => pick({ [key]: undefined }), /metadata/)
      }
      if (scope === 'all' || scope === 'nested')
        assert.throws(() => pick({ reply: undefined }), /metadata/)
      if (scope !== 'none')
        assert.equal(pick({ reply: !row.reply }), scope === 'all' ? 1 : 0)
      if (f.like || f.repost)
        assert.throws(
          () => register({ ...r, source: 'BV1eAtYzqEnK' }, e.registered),
          /filters/,
        )
      if (scope === 'none')
        assert.throws(() => pick({ time: r.cutoff - 1 }), /records/)
      const post = notices(draw, 'https://draw.example').post
      assert.equal(compareNotice(draw, 'post', post), 'full')
      assert.equal(eligibility(r, false).includes('关注原帖作者'), f.follow)
    }
  }
})

test('per-comment chances are stable, deduplicated by ID and independently reproducible', async () => {
  const e = await example()
  const rules = {
    ...e.rules,
    count: 2,
    reserves: 0,
    filters: { ...defaults, keep: 'all' as const, scope: 'all' as const },
  }
  const a = {
    id: '9',
    uid: '7',
    time: rules.cutoff,
    reply: false,
    text: 'hello',
  }
  const b = { ...a, id: '11', reply: true }
  const list = selectComments([b, a, a], rules)
  assert.deepEqual(list, selectComments([a, b], rules))
  assert.equal(list.length, 2)
  assert.equal(
    selectComments([a, b], {
      ...rules,
      filters: { ...rules.filters, uniqueText: true },
    }).length,
    1,
  )
  const frozen = freeze(
    register(rules, e.registered),
    list,
    each.at,
    each.timestamp,
  )
  const proof = await resolveDraw(frozen, each.packet)
  assert.deepEqual((await verify(proof, frozen)).result!.ranking, ['7', '7'])
  const seed = hash([
    proof.version,
    proof.rulesHash,
    proof.snapshot!.hash,
    each.packet.randomness,
  ])
  const ids = ['9', '11'].sort((x, y) =>
    hash([seed, '7', x]).localeCompare(hash([seed, '7', y])),
  )
  assert.deepEqual(
    winningEntries(proof).map((row) => row.id),
    ids,
  )
  assert.equal(compareRecords(proof, [b, a]).matched, 2)
  assert.equal(compareRecords(proof, [b]).unconfirmed[0].id, '9')
  assert.match(
    notices(proof, 'https://draw.example').comment,
    /人数 1 · 有效评论 2/,
  )
})

test('extension loads nested pages, joins reactions and checks the author-facing relationship', async (t) => {
  const e = await example()
  const f: Filters = {
    ...defaults,
    scope: 'nested',
    like: true,
    repost: true,
    follow: true,
  }
  const collect = () =>
    capture(
      e.rules.source,
      new AbortController().signal,
      () => {},
      f,
      e.rules.cutoff,
    )
  let me = 91,
    attribute = 2,
    expected = 1,
    replyCount = 1
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const path = new URL(url).pathname
    const data = path.endsWith('/detail')
      ? {
          item: {
            basic: { comment_type: 17, comment_id_str: '100' },
            modules: {
              module_author: { mid: 91 },
              module_stat: { like: { count: expected }, forward: { count: 1 } },
            },
          },
        }
      : path.endsWith('/nav')
        ? {
            mid: me,
            isLogin: true,
            wbi_img: {
              img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
              sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
            },
          }
        : path.endsWith('/reaction')
          ? {
              items: [
                { mid: 7, action: '赞了' },
                { mid: 7, action: '转发了' },
              ],
              has_more: false,
            }
          : path.endsWith('/relation')
            ? { relation: { attribute: 2 }, be_relation: { attribute } }
            : path.endsWith('/reply/reply')
              ? {
                  page: { num: 1, count: replyCount },
                  replies: [
                    { root: 12, mid: 7, rpid: 16, ctime: e.rules.cutoff },
                  ],
                }
              : {
                  cursor: { is_end: true, all_count: 2 },
                  replies: [
                    { mid: 5, rpid: 12, rcount: 1, ctime: e.rules.cutoff },
                  ],
                }
    return Response.json({ code: 0, data })
  })
  const rules = { ...e.rules, filters: f }
  assert.deepEqual(selectComments(await collect(), rules), [
    { uid: '7', id: '16', time: e.rules.cutoff },
  ])
  replyCount = 2
  await assert.rejects(collect(), /partialReplies/)
  f.scope = 'none'
  attribute = 0
  assert.deepEqual(selectComments(await collect(), rules), [])
  attribute = 6
  assert.deepEqual(selectComments(await collect(), rules), [
    { uid: '7', id: '7', time: e.rules.cutoff },
  ])
  me = 22
  await assert.rejects(collect(), /author/)
  me = 91
  expected = 3
  await assert.rejects(collect(), /partialReactions/)
})
