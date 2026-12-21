import JSONbig from 'json-bigint'
import { webQuery } from './wbi.ts'
import {
  now,
  followCursor,
  type Event as Draw,
  type FollowCheck,
} from './protocol.ts'
import {
  type Comment,
  type Filters,
  needsReactions,
  reactionsOnly,
  followBefore,
} from './filters.ts'
function check(ok: unknown, msg: string) {
  if (!ok) throw Error(msg)
}
const parse = JSONbig({ storeAsString: true }).parse
const captureErrors = new Set([
  'bridge',
  'updateExtension',
  'occupied',
  'transfer',
  'metadata',
  'followTime',
  'author',
  'emptySource',
  'partial',
  'mismatch',
  'records',
  'partialComments',
  'partialReplies',
  'partialReactions',
  'pageChanged',
  'limited',
])
export function captureError(error: unknown, fallback = 'capture') {
  return error instanceof Error && captureErrors.has(error.message)
    ? error.message
    : fallback
}
export async function sourceApi(
  source: string,
  signal: AbortSignal,
  requireAuthor: boolean,
  progress: (n: number) => void,
  transport: typeof fetch,
) {
  async function api(path: string, params?: Record<string, string | number>) {
    if (params) path += '?' + query(params)
    const response = await transport('https://api.bilibili.com/' + path, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    })
    if ([412, 429].includes(response.status)) throw Error('limited')
    check(response.ok, 'capture')
    const body = parse(await response.text())
    if ([-352, -412, -509].includes(body.code)) throw Error('limited')
    // Guest /nav responses can carry the public Web API configuration.
    const guest =
      path === 'x/web-interface/nav' &&
      body.code === -101 &&
      body.data?.isLogin === false
    check((body.code === 0 || guest) && body.data, 'capture')
    return body.data
  }
  const me = await api('x/web-interface/nav')
  progress(0)
  const query = webQuery(me.wbi_img)
  const video = source.startsWith('BV')
  const info = video
    ? await api('x/web-interface/view', { bvid: source })
    : await api('x/polymer/web-dynamic/v1/detail', { id: source })
  progress(0)

  const pause = async () => {
    await new Promise((r) => setTimeout(r, 1200))
    signal.throwIfAborted()
  }
  const author = String(
    video ? info.owner?.mid : info.item?.modules?.module_author?.mid,
  )
  if (requireAuthor) {
    check(
      me.isLogin === true &&
        /^[1-9]\d*$/.test(author) &&
        String(me.mid) === author,
      'author',
    )
  }
  async function following(uid: string, cutoff?: number) {
    check(/^[1-9]\d{0,19}$/.test(uid), 'records')
    if (uid === author) return followReport(false, undefined, cutoff)
    await pause()
    const relation = await api('x/space/wbi/acc/relation', { mid: uid })
    const value = relation.be_relation?.attribute
    check([0, 2, 6, 128].includes(value), 'metadata')
    return followReport(
      value === 2 || value === 6,
      relation.be_relation.mtime,
      cutoff,
    )
  }
  return { api, author, video, info, pause, following }
}

// A partial fan list is evidence of membership only. Never infer that a
// missing UID does not follow unless the complete, stable list was returned.
async function fanList(
  session: Awaited<ReturnType<typeof sourceApi>>,
  candidates: number,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const ids = new Set<string>()
  const offsets = new Set<string>()
  let total: number | undefined
  let offset = ''
  if (candidates >= 5) {
    for (let pn = 1; pn <= 20; pn++) {
      await session.pause()
      let data
      try {
        data = await session.api('x/relation/fans', {
          vmid: session.author,
          ps: 50,
          pn,
          ...(offset ? { offset } : {}),
        })
      } catch (err) {
        signal.throwIfAborted()
        if (captureError(err) === 'limited') throw err
        break
      }
      if (
        !Array.isArray(data.list) ||
        !Number.isSafeInteger(data.total) ||
        data.total < 0
      )
        break
      total ??= Number(data.total)
      if (total !== data.total) break
      const before = ids.size
      for (const item of data.list) {
        const uid = String(item.mid)
        if (
          !/^[1-9]\d{0,19}$/.test(uid) ||
          uid === session.author ||
          ids.has(uid)
        )
          return { ids, complete: false }
        ids.add(uid)
      }
      progress(0)
      if (ids.size === total && total <= 1000) {
        // A capped page or an empty placeholder may report its own size.
        // Confirm the account-wide total before treating any absence as a miss.
        await session.pause()
        try {
          const stats = await session.api('x/relation/stat', {
            vmid: session.author,
          })
          return { ids, complete: stats.follower === total }
        } catch (err) {
          signal.throwIfAborted()
          if (captureError(err) === 'limited') throw err
          break
        }
      }
      if (
        ids.size === before ||
        ids.size > total ||
        total > 1000 ||
        Math.ceil(total / 50) >= candidates
      )
        break
      offset = String(data.offset ?? '')
      if (offset && offsets.has(offset)) break
      if (offset) offsets.add(offset)
    }
  }
  return { ids, complete: false }
}

// Keep the raw Bilibili timestamp out of the proof. A missing time for a follower
// must never turn into an irreversible skip or a pass.
export function followReport(
  following: boolean,
  mtime: unknown,
  cutoff?: number,
) {
  if (cutoff === undefined) return { following, late: undefined }
  if (!following) return { following, late: false }
  if (
    typeof mtime !== 'number' ||
    !Number.isSafeInteger(mtime) ||
    mtime <= 0 ||
    mtime > now()
  )
    throw Error('followTime')
  return { following, late: mtime > cutoff }
}

export type SaveFollow = (
  uid: string,
  following: boolean,
  late?: boolean,
) => Promise<FollowCheck>
export async function reviewFollowers(
  draw: Draw,
  signal: AbortSignal,
  save: SaveFollow,
  progress: (n: number) => void,
  transport: typeof fetch,
  commit?: (next: Draw) => void,
) {
  check(draw.result?.review?.next, 'mismatch')
  const session = await sourceApi(
    draw.rules.source,
    signal,
    true,
    progress,
    transport,
  )
  const cutoff =
    draw.rules.filters?.followMode === 'afterWithTime'
      ? draw.rules.cutoff
      : undefined
  const advance = followCursor(draw)
  let current = draw
  while (current.result?.review?.next) {
    signal.throwIfAborted()
    const uid = current.result.review.next
    const { following, late } = await session.following(uid, cutoff)
    signal.throwIfAborted()
    const item = await save(uid, following, late)
    check(
      item.uid === uid && item.following === following && item.late === late,
      'mismatch',
    )
    current = advance(item)
    commit?.(current)
  }
}

export async function capture(
  source: string,
  signal: AbortSignal,
  progress: (n: number, phase?: 'reactions') => void,
  filters: Filters | undefined,
  cutoff: number | undefined,
  transport: typeof fetch,
) {
  const session = await sourceApi(
    source,
    signal,
    followBefore(filters),
    progress,
    transport,
  )
  const { video, info, api, pause } = session
  const profiles = new Map<string, Pick<Comment, 'name' | 'avatar'>>()
  const likes = new Set<string>(),
    reposts = new Set<string>()
  if (needsReactions(filters)) {
    check(!video, 'filters')
    const stats = info.item?.modules?.module_stat
    const offsets = new Set<string>()
    let offset = ''
    for (;;) {
      const data = await api('x/polymer/web-dynamic/v1/detail/reaction', {
        id: source,
        ...(offset ? { offset } : {}),
      })
      check(
        Array.isArray(data.items) && typeof data.has_more === 'boolean',
        'partialReactions',
      )
      for (const item of data.items) {
        const uid = String(item.mid)
        check(/^[1-9]\d{0,19}$/.test(uid), 'records')
        if (reactionsOnly(filters)) {
          const prior = profiles.get(uid)
          profiles.set(uid, {
            name: item.name || prior?.name,
            avatar: item.face || prior?.avatar,
          })
        }
        if (item.action === '赞了') likes.add(uid)
        if (item.action === '转发了') reposts.add(uid)
      }
      progress(likes.size + reposts.size, 'reactions')
      if (!data.has_more) break
      offset = String(data.offset ?? '')
      check(
        offset &&
          !offsets.has(offset) &&
          data.items.length &&
          offsets.size < 5000,
        'partialReactions',
      )
      offsets.add(offset)
      await pause()
    }
    // A truncated interaction feed must never silently exclude entrants.
    if (filters?.like)
      check(likes.size === stats?.like?.count, 'partialReactions')
    if (filters?.repost)
      check(reposts.size === stats?.forward?.count, 'partialReactions')
  }
  const rows: Comment[] = reactionsOnly(filters)
    ? [...(filters?.like ? likes : reposts)]
        .filter((uid) => !filters?.repost || reposts.has(uid))
        .map((uid) => ({
          uid,
          id: uid,
          ...profiles.get(uid),
          time: cutoff!,
        }))
    : await comments(
        info,
        video,
        api,
        progress,
        pause,
        filters?.scope === 'nested' || filters?.scope === 'all',
      )
  const candidates = new Map<string, Comment[]>()
  for (const row of rows) {
    if (filters?.like) row.liked = likes.has(row.uid)
    if (filters?.repost) row.reposted = reposts.has(row.uid)
    if (filters && followBefore(filters)) {
      if (
        row.liked === false ||
        row.reposted === false ||
        (filters.scope === 'nested' && !row.reply) ||
        row.time < (filters.start || 0) ||
        (cutoff !== undefined && row.time > cutoff) ||
        filters.exclude.includes(row.uid)
      )
        continue
      check(/^[1-9]\d{0,19}$/.test(row.uid), 'records')
      const group = candidates.get(row.uid) ?? []
      group.push(row)
      candidates.set(row.uid, group)
    }
  }
  if (candidates.size) {
    const fans = await fanList(session, candidates.size, signal, progress)
    let done = 0
    for (const [uid, group] of candidates) {
      const following =
        fans.ids.has(uid) ||
        (!fans.complete && (await session.following(uid)).following)
      for (const row of group) row.following = following
      progress(++done)
    }
  }
  return rows
}
async function comments(
  info: any,
  video: boolean,
  api: (path: string, params: Record<string, string | number>) => Promise<any>,
  progress: (n: number) => void,
  pause: () => Promise<void>,
  includeReplies: boolean,
) {
  const threads = new Map<string, number>()
  const inline = new Map<string, Comment[]>()
  const oid = video ? info.aid : info.item?.basic?.comment_id_str,
    type = video ? 1 : info.item?.basic?.comment_type
  check(/^\d+$/.test(oid) && Number.isInteger(type) && type > 0, 'capture')
  const advertised = video
    ? info.stat?.reply
    : info.item?.modules?.module_stat?.comment?.count
  let firstCount: number | undefined
  const offsets = new Set<string>()
  let offset = ''
  const list = new Map<string, Comment>()
  for (;;) {
    const data = await api('x/v2/reply/wbi/main', {
      type,
      oid,
      mode: 2,
      ps: 30,
      ...(offset ? { pagination_str: JSON.stringify({ offset }) } : {}),
    })
    const rows = data.replies ?? []
    const pinned = data.top_replies ?? []
    const cursor = data.cursor
    const expected: number = cursor?.all_count
    check(
      Array.isArray(rows) &&
        Array.isArray(pinned) &&
        typeof cursor?.is_end === 'boolean' &&
        Number.isSafeInteger(expected) &&
        expected >= 0,
      'partialComments',
    )
    firstCount ??= expected
    check(expected === firstCount, 'pageChanged')
    const previous = list.size
    for (const row of [
      ...rows,
      ...pinned,
      ...(data.top?.upper ? [data.top.upper] : []),
    ]) {
      const entry = fromReply(row, false)
      const old = list.get(entry.id)
      check(
        String(row.root_str ?? row.root ?? 0) === '0' &&
          Number.isSafeInteger(row.rcount) &&
          row.rcount >= 0,
        'partialComments',
      )
      if (old) {
        check(
          old.uid === entry.uid &&
            old.time === entry.time &&
            threads.get(entry.id) === row.rcount,
          'pageChanged',
        )
        continue
      }
      threads.set(entry.id, row.rcount)
      list.set(entry.id, entry)
      if (
        includeReplies &&
        row.rcount &&
        Array.isArray(row.replies) &&
        row.replies.length === row.rcount &&
        row.replies.every(
          (child: any) => String(child.root_str ?? child.root) === entry.id,
        )
      ) {
        const children = row.replies.map((child: any) => fromReply(child, true))
        if (
          new Set(children.map((child: Comment) => child.id)).size ===
          row.rcount
        )
          inline.set(entry.id, children)
      }
    }
    check(list.size <= 100000, 'records')
    progress(list.size)
    if (cursor.is_end) break
    offset = cursor.pagination_reply?.next_offset
    check(
      list.size > previous &&
        typeof offset === 'string' &&
        offset.length &&
        !offsets.has(offset) &&
        offsets.size < 4999,
      'partialComments',
    )
    offsets.add(offset)
    await pause()
  }
  if (!list.size && (advertised > 0 || firstCount > 0))
    throw Error('emptySource')
  // all_count includes nested replies even for draws that only accept roots.
  // Never compare it directly to the number of participants or root comments.
  let covered = list.size
  for (const n of threads.values()) covered += n
  check(
    covered === firstCount && covered >= (advertised ?? 0),
    'partialComments',
  )
  if (!includeReplies) return [...list.values()]
  check(covered <= 100000, 'records')
  for (const [root, total] of threads) {
    if (!total) continue
    const children = inline.get(root)
    if (children) {
      for (const entry of children) {
        check(!list.has(entry.id), 'partialReplies')
        list.set(entry.id, entry)
      }
      progress(list.size)
      continue
    }
    const ids = new Set<string>()
    for (let pn = 1; ids.size < total; pn++) {
      await pause()
      const page = await api('x/v2/reply/reply', {
        type,
        oid,
        root,
        ps: 20,
        pn,
      })
      check(
        page.page?.count === total &&
          Number(page.page.num) === pn &&
          Array.isArray(page.replies),
        'partialReplies',
      )
      const previous = ids.size
      for (const row of page.replies) {
        const entry = fromReply(row, true)
        check(
          String(row.root_str ?? row.root) === root &&
            (!list.has(entry.id) ||
              (ids.has(entry.id) &&
                list.get(entry.id)?.uid === entry.uid &&
                list.get(entry.id)?.time === entry.time)),
          'partialReplies',
        )
        ids.add(entry.id)
        list.set(entry.id, entry)
      }
      check(
        ids.size > previous && ids.size <= total && list.size <= 100000,
        'partialReplies',
      )
      progress(list.size)
    }
  }
  return [...list.values()]
}
function fromReply(row: any, reply: boolean): Comment {
  const id = String(row.rpid_str ?? row.rpid)
  const level = row.member?.level_info?.current_level,
    vip = row.member?.vip?.vipStatus ?? row.member?.vip?.status
  return {
    reply,
    id,
    uid: String(row.mid_str ?? row.mid ?? row.member?.mid),
    time: row.ctime,
    name: row.member?.uname,
    avatar: row.member?.avatar,
    text: row.content?.message,
    level,
    vip: vip === 0 || vip === 1 ? vip === 1 : undefined,
  }
}
