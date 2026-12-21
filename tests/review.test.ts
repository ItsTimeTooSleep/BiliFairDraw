import test from 'node:test'
import assert from 'node:assert/strict'
import timed from './timed-review.json' with { type: 'json' }
import { reviewRules, timedRules, reviewList } from './review-fixture.ts'
import signed from './review.json' with { type: 'json' }
import {
  atRound,
  register,
  freeze,
  verify,
  resolveDraw,
  recordFollow,
  followCursor,
  createLogAudit,
  reviewResult,
  append,
  audit,
  type Event,
} from '../core/protocol.ts'
import { defaults, requirements, selectComments } from '../core/filters.ts'
import { capture, followReport, reviewFollowers } from '../src/capture.ts'

const base = register(reviewRules, reviewRules.cutoff)
const frozen = freeze(base, reviewList, signed.at, signed.timestamp)
const rank = () => resolveDraw(frozen, signed.beacon)
const at = atRound(frozen.round)

test('follow timing is committed, with old rules retaining pre-draw checks', () => {
  const before = { ...reviewRules, filters: { ...defaults, follow: true } }
  assert.notEqual(register(before).rulesHash, base.rulesHash)
  assert.throws(
    () =>
      register({
        ...reviewRules,
        filters: { ...defaults, followMode: 'after' },
      }),
    /filters/,
  )
  assert.deepEqual(requirements(before.filters), ['following'])
  assert.deepEqual(requirements(reviewRules.filters), [])
  assert.throws(() => selectComments(reviewList, before), /metadata/)
  assert.deepEqual(
    selectComments(
      reviewList.map((r) => ({ ...r, following: false })),
      reviewRules,
    ),
    reviewList,
  )
})

test('a repeated UID keeps its first decision, with no redraw on exhaustion', () => {
  const rules = {
    ...reviewRules,
    filters: { ...reviewRules.filters!, keep: 'all' as const },
  }
  const order = ['4', '6', '4', '7']
  const first = { uid: '4', following: true, at }
  const second = { uid: '6', following: false, at }
  assert.equal(
    reviewResult(rules, frozen.round, order, [first]).review.next,
    '6',
  )
  const result = reviewResult(rules, frozen.round, order, [first, second])
  assert.deepEqual(result.ranking, ['4', '4'])
  assert.equal(result.review.next, undefined)
  assert.throws(() =>
    reviewResult(rules, frozen.round, order, [first, second, first]),
  )
  assert.throws(() => reviewResult(rules, frozen.round, order, [second]))
  assert.throws(() =>
    reviewResult(rules, frozen.round, order, [{ ...first, at: at - 1 }]),
  )
  const empty = reviewResult(rules, frozen.round, ['6'], [second])
  assert.deepEqual(empty.ranking, [])
  assert.equal(empty.review.next, undefined)
})

test('signed ranking, skipped UID, reserve promotion, log history and proof replay', async () => {
  const ranked = await rank()
  const order = ranked.result!.review!.order
  assert.deepEqual(order, ['12', '10', '11', '14', '13'])
  assert.equal(ranked.result!.review!.next, order[0])
  assert.deepEqual(ranked.result!.ranking, [])
  const rejected = recordFollow(ranked, { uid: order[0], following: false, at })
  const winner = recordFollow(rejected, {
    uid: order[1],
    following: true,
    at: at + 1,
  })
  const final = recordFollow(winner, {
    uid: order[2],
    following: true,
    at: at + 2,
  })
  assert.deepEqual(final.result!.ranking, order.slice(1, 3))
  assert.equal(final.result!.review!.next, undefined)
  await verify(rejected, frozen)
  await verify(final, frozen)
  await verify(final, rejected)
  await assert.rejects(verify(rejected, final), /changed/)
  const conflicting = recordFollow(ranked, {
    uid: order[0],
    following: true,
    at,
  })
  await assert.rejects(verify(final, conflicting), /changed/)
  assert.throws(() =>
    recordFollow(final, { uid: order[3], following: true, at: at + 3 }),
  )
  const log: ReturnType<typeof append>[] = []
  for (const e of [base, frozen, ranked, rejected, winner, final])
    log.push(append(log.at(-1), e, at))
  audit(log)
  assert.deepEqual(
    log.map((x) => x.kind),
    ['registered', 'frozen', 'ranked', 'checked', 'checked', 'drawn'],
  )
  for (const edit of [
    (e: Event) => e.result!.review!.order.reverse(),
    (e: Event) => e.result!.review!.checks.reverse(),
    (e: Event) => (e.result!.review!.checks[0].following = true),
    (e: Event) => e.result!.review!.checks.pop(),
    (e: Event) => e.result!.ranking.reverse(),
    (e: Event) => delete e.result!.review,
  ]) {
    const tampered = structuredClone(final)
    edit(tampered)
    await assert.rejects(verify(tampered))
  }
})

test('follow cutoff includes the last second and never accepts an invalid time', () => {
  const { cutoff } = timedRules
  assert.deepEqual(followReport(true, cutoff, cutoff), {
    following: true,
    late: false,
  })
  assert.deepEqual(followReport(true, cutoff + 1, cutoff), {
    following: true,
    late: true,
  })
  assert.deepEqual(followReport(false, 0, cutoff), {
    following: false,
    late: false,
  })
  for (const bad of [
    undefined,
    null,
    '123',
    0,
    -1,
    NaN,
    cutoff + 0.5,
    Date.now(),
    Math.floor(Date.now() / 1000) + 3600,
  ])
    assert.throws(() => followReport(true, bad, cutoff), /followTime/)
  assert.equal(followReport(true, undefined).late, undefined)
  assert.equal(requirements(timedRules.filters).includes('following'), false)
  assert.notEqual(
    register({ ...reviewRules, filters: timedRules.filters }).rulesHash,
    base.rulesHash,
  )
  assert.throws(
    () =>
      register({
        ...reviewRules,
        filters: { ...defaults, followMode: 'afterWithTime' },
      }),
    /filters/,
  )
  assert.throws(() =>
    reviewResult(
      reviewRules,
      frozen.round,
      ['1'],
      [{ uid: '1', following: true, late: false, at }],
    ),
  )
})

const nav = {
  isLogin: true,
  mid: 42,
  wbi_img: {
    img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
    sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
  },
}
const respond = (data: unknown) => Response.json({ code: 0, data })
test('timed review pauses on missing mtime, retries the same UID and replays only public decisions', async (t) => {
  const lock = freeze(
    register(timedRules, timedRules.cutoff),
    reviewList,
    timed.at,
    timed.timestamp,
  )
  let draw = await resolveDraw(lock, timed.beacon)
  const order = draw.result!.review!.order
  const tried: string[] = []
  const replies = [
    { attribute: 2, mtime: timedRules.cutoff + 1 },
    { attribute: 6 },
    { attribute: 6, mtime: timedRules.cutoff },
    { attribute: 0, mtime: 0 },
    { attribute: 2, mtime: timedRules.cutoff - 1 },
  ]
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return respond(nav)
    if (input.includes('/view?'))
      return respond({ aid: 123, owner: { mid: 42 } })
    const url = new URL(input)
    assert.equal(url.pathname, '/x/space/wbi/acc/relation')
    tried.push(url.searchParams.get('mid')!)
    return respond({
      relation: { attribute: 2, mtime: 1 },
      be_relation: replies.shift(),
    })
  })
  const run = () =>
    reviewFollowers(
      draw,
      new AbortController().signal,
      async (uid, following, late) => {
        const item = { uid, following, late, at: atRound(lock.round) }
        draw = recordFollow(draw, item)
        return item
      },
      () => {},
    )
  await assert.rejects(run(), /followTime/)
  const paused = draw
  assert.deepEqual(draw.result!.ranking, [])
  assert.deepEqual(draw.result!.review!.checks, [
    { uid: order[0], following: true, late: true, at: atRound(lock.round) },
  ])
  assert.equal(draw.result!.review!.next, order[1])
  await run()
  assert.deepEqual(tried, [order[0], order[1], order[1], order[2], order[3]])
  assert.deepEqual(draw.result!.ranking, [order[1], order[3]])
  await verify(draw, paused)
  const modified = structuredClone(draw)
  modified.result!.review!.checks[0].late = false
  await assert.rejects(verify(modified, paused), /changed/)
  await assert.rejects(verify(modified))
  delete modified.result!.review!.checks[0].late
  await assert.rejects(verify(modified), /invalid/)
})

test('complete fan lists avoid lookups, incomplete lists only prove membership', async (t) => {
  const lookedUp: string[] = []
  let count = 4
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input)
    if (input.endsWith('/nav')) return respond(nav)
    if (input.includes('/view?'))
      return respond({ aid: 123, owner: { mid: 42 } })
    if (input.includes('/fans?'))
      return respond({
        list: [10, 11, 12, 13].map((mid) => ({ mid })),
        total: 4,
      })
    if (input.includes('/stat?')) return respond({ follower: count })
    if (input.includes('/relation?')) {
      lookedUp.push(url.searchParams.get('mid')!)
      return respond({ be_relation: { attribute: 6 } })
    }
    return respond({
      cursor: { is_end: true, all_count: 5 },
      replies: reviewList.map((x) => ({
        rpid: x.id,
        mid: x.uid,
        rcount: 0,
        ctime: x.time,
      })),
    })
  })
  const collect = () =>
    capture(reviewRules.source, new AbortController().signal, () => {}, {
      ...defaults,
      follow: true,
    })
  const rows = await collect()
  assert.deepEqual(
    rows.map((r) => r.following),
    [true, true, true, true, false],
  )
  assert.deepEqual(lookedUp, [])
  count = 9000
  assert.ok((await collect()).every((r) => r.following))
  assert.deepEqual(lookedUp, ['14'])
  const candidates = await capture(
    reviewRules.source,
    new AbortController().signal,
    () => {},
    reviewRules.filters,
  )
  assert.ok(candidates.every((x) => x.following === undefined))
  assert.deepEqual(lookedUp, ['14'])
})

test('author checks pause on unknown responses, resume at the same UID and stop at capacity', async (t) => {
  let current = await rank()
  const order = current.result!.review!.order
  let author = 44
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input.endsWith('/nav')) return respond(nav)
    if (input.includes('/view?'))
      return respond({ aid: 123, owner: { mid: author } })
    const uid = new URL(input).searchParams.get('mid')!
    calls.push(uid)
    return respond({
      be_relation: { attribute: [0, undefined, 2, 6][calls.length - 1] },
    })
  })
  const run = () =>
    reviewFollowers(
      current,
      new AbortController().signal,
      async (uid, following) => {
        const item = { uid, following, at }
        current = recordFollow(current, item)
        return item
      },
      () => {},
    )
  await assert.rejects(run(), /author/)
  author = 42
  await assert.rejects(run(), /metadata/)
  assert.equal(current.result!.review!.checks.length, 1)
  await run()
  assert.deepEqual(calls, [order[0], order[1], order[1], order[2]])
  assert.deepEqual(current.result!.ranking, order.slice(1, 3))
})

test('incremental decisions agree with replay across duplicate tickets and restarts', async () => {
  const draw = await rank()
  const order = ['10', '11', '10', '12', '13', '11', '13', '14']
  const rules = { ...reviewRules, count: 4, reserves: 1 }
  let e: Event = {
    ...draw,
    rules,
    result: {
      beacon: signed.beacon,
      ...reviewResult(rules, draw.round, order, []),
    },
  }
  let advance = followCursor(e)
  for (const [i, uid] of ['10', '11', '12', '13', '14'].entries()) {
    const item = { uid, following: i % 2 === 0, at: at + i }
    const expected = recordFollow(e, item)
    e = advance(item)
    assert.deepEqual(e, expected)
    if (i === 1) advance = followCursor(e)
  }
  assert.equal(e.result?.review?.next, undefined)
  assert.deepEqual(e.result?.ranking, ['10', '10', '12', '14'])
})
test('ten thousand sequential checks preserve the ranked input and final replay', async () => {
  const draw = await rank()
  const order = Array.from({ length: 10000 }, (_, i) => String(i + 1))
  const result = {
    beacon: signed.beacon,
    ...reviewResult(reviewRules, draw.round, order, []),
  }
  const advance = followCursor({ ...draw, result })
  let latest: Event = draw
  for (const uid of order) latest = advance({ uid, at, following: false })
  assert.equal(result.review.checks.length, 0)
  assert.deepEqual(
    latest.result?.review,
    reviewResult(reviewRules, draw.round, order, latest.result!.review!.checks)
      .review,
  )
})
test('incremental log audit continues from a previously verified page', () => {
  const first = append(undefined, base, base.registered)
  const second = append(first, frozen, signed.at)
  const chain = createLogAudit()
  chain.push(first)
  assert.equal(chain.sequence, 1)
  chain.push(second)
  assert.equal(chain.head, second.head)
  assert.throws(() => chain.push(first), /fork/)
})
