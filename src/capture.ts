import JSONbig from 'json-bigint'
import {
  type Comment,
  type Filters,
  needsReactions,
  reactionsOnly,
} from '../core/filters.ts'
function check(ok: unknown, msg: string) {
  if (!ok) throw Error(msg)
}
const parse = JSONbig({ storeAsString: true }).parse
export async function capture(
  source: string,
  signal: AbortSignal,
  progress: (n: number) => void,
  filters?: Filters,
  cutoff?: number,
) {
  async function api(path: string) {
    const response = await fetch('https://api.bilibili.com/' + path, {
      credentials: 'include',
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    })
    check(response.ok, 'capture')
    const body = parse(await response.text())
    check(body.code === 0 && body.data, 'capture')
    return body.data
  }
  const video = source.startsWith('BV')
  const info = video
    ? await api('x/web-interface/view?bvid=' + source)
    : await api('x/polymer/web-dynamic/v1/detail?id=' + source)

  const pause = async () => {
    await new Promise((r) => setTimeout(r, 900))
    signal.throwIfAborted()
  }
  const author = String(
    video ? info.owner?.mid : info.item?.modules?.module_author?.mid,
  )
  if (filters?.follow) {
    const me = await api('x/web-interface/nav')
    check(
      me.isLogin === true &&
        /^[1-9]\d*$/.test(author) &&
        String(me.mid) === author,
      'author',
    )
  }
  const likes = new Set<string>(),
    reposts = new Set<string>()
  if (needsReactions(filters)) {
    check(!video, 'filters')
    const stats = info.item?.modules?.module_stat
    const offsets = new Set<string>()
    let offset = ''
    for (;;) {
      const data = await api(
        'x/polymer/web-dynamic/v1/detail/reaction?id=' +
          source +
          (offset ? '&offset=' + encodeURIComponent(offset) : ''),
      )
      check(
        Array.isArray(data.items) && typeof data.has_more === 'boolean',
        'partial',
      )
      for (const item of data.items) {
        const uid = String(item.mid)
        check(/^[1-9]\d{0,19}$/.test(uid), 'records')
        if (item.action === '赞了') likes.add(uid)
        if (item.action === '转发了') reposts.add(uid)
      }
      progress(likes.size + reposts.size)
      if (!data.has_more) break
      offset = String(data.offset ?? '')
      check(
        offset &&
          !offsets.has(offset) &&
          data.items.length &&
          offsets.size < 5000,
        'partial',
      )
      offsets.add(offset)
      await pause()
    }
    // A truncated interaction feed must never silently exclude entrants.
    if (filters?.like) check(likes.size === stats?.like?.count, 'partial')
    if (filters?.repost)
      check(reposts.size === stats?.forward?.count, 'partial')
  }
  const rows: Comment[] = reactionsOnly(filters)
    ? [...(filters?.like ? likes : reposts)].map((uid) => ({
        uid,
        id: uid,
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
  const fans = new Map<string, boolean>()
  for (const row of rows) {
    if (filters?.like) row.liked = likes.has(row.uid)
    if (filters?.repost) row.reposted = reposts.has(row.uid)
    if (filters?.follow) {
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
      if (!fans.has(row.uid)) {
        if (row.uid === author) fans.set(author, false)
        else {
          await pause()
          const relation = await api('x/space/wbi/acc/relation?mid=' + row.uid)
          const value = relation.be_relation?.attribute
          check([0, 2, 6, 128].includes(value), 'metadata')
          fans.set(row.uid, value === 2 || value === 6)
        }
        progress(fans.size)
      }
      row.following = fans.get(row.uid)
    }
  }
  return rows
}
async function comments(
  info: any,
  video: boolean,
  api: (path: string) => Promise<any>,
  progress: (n: number) => void,
  pause: () => Promise<void>,
  includeReplies: boolean,
) {
  const threads = new Map<string, number>()
  const oid = video ? info.aid : info.item.basic.comment_id_str,
    type = video ? 1 : info.item.basic.comment_type
  check(/^\d+$/.test(oid) && Number.isInteger(type) && type > 0, 'capture')
  const advertised = video
    ? info.stat?.reply
    : info.item?.modules?.module_stat?.comment?.count
  let firstCount: number | undefined
  const paged = new Set<string>()
  const list = new Map<string, Comment>()
  for (let page = 1; page <= 5000; page++) {
    const data = await api(
      'x/v2/reply?type=' +
        type +
        '&oid=' +
        oid +
        '&sort=0&nohot=1&ps=20&pn=' +
        page,
    )
    const rows = data.replies ?? [],
      expected = data.page?.count
    check(
      Array.isArray(rows) &&
        Number.isInteger(expected) &&
        expected >= 0 &&
        Number(data.page.num) === page,
      'capture',
    )
    firstCount ??= expected
    check(expected === firstCount, 'partial')
    if (page === 1 && advertised > 0 && !rows.length && !expected)
      throw Error('emptySource')
    const last = paged.size
    for (const row of rows) paged.add(String(row.rpid_str ?? row.rpid))
    for (const row of [...rows, ...(data.top?.upper ? [data.top.upper] : [])]) {
      const id = String(row.rpid_str ?? row.rpid)
      if (includeReplies) {
        check(Number.isSafeInteger(row.rcount) && row.rcount >= 0, 'partial')
        threads.set(id, row.rcount)
      }
      list.set(id, fromReply(row, false))
    }
    progress(list.size)
    if (
      !rows.length ||
      (list.size >= expected && (rows.length < 20 || paged.size === expected))
    ) {
      check(list.size >= expected, 'partial')
      break
    }
    check(paged.size > last && page < 5000, 'partial')
    await pause()
  }
  for (const [root, total] of threads) {
    const ids = new Set<string>()
    for (let pn = 1; ids.size < total; pn++) {
      await pause()
      const page = await api(
        `x/v2/reply/reply?type=${type}&oid=${oid}&root=${root}&ps=20&pn=${pn}`,
      )
      check(
        page.page?.count === total &&
          Number(page.page.num) === pn &&
          Array.isArray(page.replies),
        'partial',
      )
      const previous = ids.size
      for (const row of page.replies) {
        const entry = fromReply(row, true)
        check(
          String(row.root_str ?? row.root) === root &&
            (!list.has(entry.id) || ids.has(entry.id)),
          'partial',
        )
        ids.add(entry.id)
        list.set(entry.id, entry)
      }
      check(
        ids.size > previous && ids.size <= total && list.size <= 100000,
        'partial',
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
    uid: String(row.mid),
    time: row.ctime,
    text: row.content?.message,
    level,
    vip: vip === 0 || vip === 1 ? vip === 1 : undefined,
  }
}
