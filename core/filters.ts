import type { Entry, Rules } from './protocol.ts'

export interface Filters {
  start: number
  keyword: string
  blocked: string
  minLength: number
  maxLength: number
  level: number
  vip: boolean
  uniqueText: boolean
  keep: 'first' | 'last' | 'all'
  scope: 'top' | 'all' | 'nested' | 'none'
  like: boolean
  repost: boolean
  follow: boolean
  // Absence preserves BFD/2 rules created before post-draw checks existed.
  followMode?: 'after' | 'afterWithTime'
  exclude: string[]
}

export const defaults: Filters = {
  start: 0,
  keyword: '',
  blocked: '',
  minLength: 0,
  maxLength: 0,
  level: 0,
  vip: false,
  uniqueText: false,
  keep: 'first',
  scope: 'top',
  like: false,
  repost: false,
  follow: false,
  exclude: [],
}
export type Comment = Entry & {
  name?: string
  avatar?: string
  text?: string
  level?: number
  vip?: boolean
  reply?: boolean
  liked?: boolean
  reposted?: boolean
  following?: boolean
}

// Optional display data is never passed to the draw, verifier or history log.
export type Profile = Pick<
  Comment,
  'id' | 'uid' | 'name' | 'avatar' | 'level' | 'text'
>
export const profileLifetime = 30 * 86400
export const pageSize = 50
export const maxFreezeBytes = 48 * 1024 * 1024

export function avatarURL(input: unknown) {
  if (typeof input !== 'string' || input.length > 512) return
  const url = input.replace(/^(?:http:)?\/\//, 'https://')
  if (
    /^https:\/\/i\d+\.hdslb\.com\/bfs\/(?:face|garb\/item)\/[\w./@-]+$/i.test(
      url,
    ) &&
    !url.includes('..')
  )
    return url
}

export function profileOf(row: Profile, reactions = false): Profile {
  const profile: Profile = { id: row.id, uid: row.uid }
  const avatar = avatarURL(row.avatar)
  if (avatar) profile.avatar = avatar
  if (
    typeof row.name === 'string' &&
    row.name.trim() &&
    row.name.length <= 80 &&
    !/[\p{Cc}\p{Cf}@]/u.test(row.name)
  )
    profile.name = row.name.trim()
  if (!reactions) {
    if (Number.isInteger(row.level) && row.level! >= 0 && row.level! <= 6)
      profile.level = row.level
    if (typeof row.text === 'string' && row.text.length <= 10000 && row.text)
      profile.text = row.text
  }
  return profile
}

export const reactionsOnly = (f?: Filters) => f?.scope === 'none'
export const followBefore = (f?: Filters) => !!f?.follow && !f.followMode
export const needsReactions = (f?: Filters) => !!(f?.like || f?.repost)
export function validateFilters(f: Filters, cutoff: number, source = '') {
  const valid =
    f &&
    Object.keys(f).every(
      (k) =>
        Object.hasOwn(defaults, k) ||
        (k === 'followMode' &&
          f.follow &&
          (f.followMode === 'after' || f.followMode === 'afterWithTime')),
    ) &&
    Object.keys(defaults).every((k) => Object.hasOwn(f, k)) &&
    ['top', 'all', 'nested', 'none'].includes(f.scope) &&
    (['like', 'repost', 'follow'] as const).every(
      (k) => typeof f[k] === 'boolean',
    ) &&
    !(source.startsWith('BV') && needsReactions(f)) &&
    (!reactionsOnly(f) ||
      (needsReactions(f) &&
        !f.start &&
        !f.vip &&
        !f.level &&
        !needsText(f) &&
        f.keep === 'first')) &&
    [f.start, f.level, f.minLength, f.maxLength].every(
      (x) => Number.isSafeInteger(x) && x >= 0,
    ) &&
    f.level <= 6 &&
    f.minLength <= 90000 &&
    f.maxLength <= 90000 &&
    (!f.maxLength || f.maxLength >= f.minLength) &&
    [f.keyword, f.blocked].every(
      (s) =>
        typeof s === 'string' &&
        s === s.trim() &&
        s.length <= 60 &&
        !/[\u0000-\u001f\u2028-\u202e]/.test(s),
    ) &&
    (!f.blocked || !f.keyword.includes(f.blocked)) &&
    typeof f.vip === 'boolean' &&
    typeof f.uniqueText === 'boolean' &&
    (f.keep === 'first' || f.keep === 'last' || f.keep === 'all') &&
    Array.isArray(f.exclude) &&
    f.exclude.length <= 100 &&
    new Set(f.exclude).size === f.exclude.length &&
    f.exclude.every(
      (id) => typeof id === 'string' && /^[1-9]\d{0,19}$/.test(id),
    )
  if (!valid) throw Error('filters')
  if (!(f.start <= cutoff)) throw Error('filtersStart')
}
export function needsText(f: Filters) {
  return !!(
    f.keyword ||
    f.blocked ||
    f.minLength ||
    f.maxLength ||
    f.uniqueText
  )
}
export function requirements(f?: Filters) {
  return !f
    ? []
    : [
        ...(f.scope === 'nested' || f.scope === 'all' ? ['reply'] : []),
        ...(f.like ? ['liked'] : []),
        ...(f.repost ? ['reposted'] : []),
        ...(followBefore(f) ? ['following'] : []),
        ...(needsText(f) ? ['text'] : []),
        ...(f.level ? ['level'] : []),
        ...(f.vip ? ['vip'] : []),
      ]
}
export function describe(r: Rules, en: boolean) {
  const f = r.filters
  if (!f) return []
  const t = (a: string, b: string) => (en ? b : a)
  return [
    f.start &&
      t('开始时间 ', 'Starts ') +
        new Date((f.start + 28800) * 1000)
          .toISOString()
          .slice(0, 19)
          .replace('T', ' ') +
        ' UTC+8',
    f.keyword && t('包含「' + f.keyword + '」', 'Contains “' + f.keyword + '”'),
    f.blocked && t('排除「' + f.blocked + '」', 'Excludes “' + f.blocked + '”'),
    f.minLength &&
      t('最少 ' + f.minLength + ' 字', 'Min ' + f.minLength + ' characters'),
    f.maxLength &&
      t('最多 ' + f.maxLength + ' 字', 'Max ' + f.maxLength + ' characters'),
    f.level && t('等级 ≥ LV', 'Level ≥ LV') + f.level,
    f.vip && t('仅限大会员', 'Active VIP only'),
    f.uniqueText &&
      t('相同内容仅保留最早一条', 'First occurrence of identical text'),
    f.exclude.length && t('排除 UID ', 'Exclude UIDs ') + f.exclude.join(', '),
  ].filter((s): s is string => typeof s === 'string' && !!s)
}
export function eligibility(r: Rules, en: boolean) {
  const f = r.filters
  const t = (zh: string, eng: string) => (en ? eng : zh)
  const actions = [
    !reactionsOnly(f) &&
      (f?.scope === 'nested'
        ? t('在评论下回复（仅楼中楼）', 'Reply to a comment (replies only)')
        : f?.scope === 'all'
          ? t('发表评论或楼中楼回复', 'Comment or reply')
          : t('在评论区直接留言（不含楼中楼）', 'Leave a top-level comment')),
    f?.like && t('点赞动态', 'Like the post'),
    f?.repost && t('转发动态', 'Repost'),
    f?.follow && t('关注原帖作者', 'Follow the author'),
  ].filter(Boolean)
  return [
    actions.join(t(' ＋ ', ' + ')),
    reactionsOnly(f)
      ? t('每个 UID 只有一次机会。', 'One entry per UID.')
      : f?.keep === 'all'
        ? t(
            '每条有效评论都有一次机会，同一人可多次中奖。',
            'Each eligible comment can win, including multiple wins per person.',
          )
        : f?.keep === 'last'
          ? t(
              '每个 UID 一次机会，取最后一条有效评论。',
              'One entry per UID, using the last eligible comment.',
            )
          : t(
              '每个 UID 一次机会，取最早一条有效评论。',
              'One entry per UID, using the first eligible comment.',
            ),
    ...describe(r, en).map((x) => '• ' + x),
    ...(f?.followMode === 'afterWithTime'
      ? [
          t(
            '开奖后按排名核验。须在参与截止时（含当秒）或之前关注，并保持到核验时。截止后新关注或重新关注都会跳过。公开核验结论和记录时间。',
            'Checked in rank order after the draw. Follow by the closing second and stay followed until checked. New or renewed follows after closing are skipped. Decisions and check times are public.',
          ),
        ]
      : f?.followMode
        ? [
            t(
              '开奖后按随机排名核验关注，未关注者依次跳过。核验时的关注状态和记录时间将公开。',
              'Follows are checked in rank order after the draw. Non-followers are skipped. The reported status and time are public.',
            ),
          ]
        : []),
    ...(needsReactions(f) || followBefore(f)
      ? [
          t(
            followBefore(f)
              ? '开奖前核验关注，互动状态以读取名单时为准。'
              : '点赞和转发以读取名单时为准。',
            followBefore(f)
              ? 'Following and other interactions are checked before the draw at collection time.'
              : 'Likes and reposts are checked at collection time.',
          ),
        ]
      : []),
  ].join('\n')
}
const decimal = (a: string, b: string) =>
  a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)
const sequence = (a: Entry, b: Entry) => a.time - b.time || decimal(a.id, b.id)
export function project(entries: Entry[], cutoff: number, f?: Filters) {
  if (!Array.isArray(entries) || entries.length > 100000) throw Error('records')
  const unique = new Map<string, Entry>(),
    users = new Map<string, Entry>()
  const excluded = new Set(f?.exclude)
  for (const row of entries) {
    if (!row) throw Error('records')
    const { uid, id, time } = row
    if (
      ![uid, id].every(
        (v) => typeof v === 'string' && /^[1-9]\d{0,19}$/.test(v),
      ) ||
      !Number.isSafeInteger(time) ||
      time <= 0
    )
      throw Error('records')
    if (reactionsOnly(f) && (id !== uid || time !== cutoff))
      throw Error('records')
    const old = unique.get(id)
    if (old && (old.uid !== uid || old.time !== time)) throw Error('records')
    unique.set(id, { uid, id, time })
    if (time > cutoff || time < (f?.start ?? 0) || excluded.has(uid)) continue
    if (f?.keep === 'all') {
      users.set(id, { uid, id, time })
      continue
    }
    const prev = users.get(uid)
    if (!prev || sequence(row, prev) * (f?.keep === 'last' ? -1 : 1) < 0)
      users.set(uid, { uid, id, time })
  }
  return [...users.values()].sort(
    (a, b) => decimal(a.uid, b.uid) || sequence(a, b),
  )
}
// Work on independent source records locally. Only the three public fields survive projection.
export function selectComments(rows: Comment[], rules: Rules) {
  const f = rules.filters
  const base = project(rows, rules.cutoff, f)
  if (!f)
    return rows.some((x) => x.reply)
      ? project(
          rows.filter((x) => !x.reply),
          rules.cutoff,
        )
      : base
  validateFilters(f, rules.cutoff, rules.source)
  const excluded = new Set(f.exclude)
  const ids = new Map<string, Comment>(),
    seen = new Set<string>()
  const qualified = rows
    .filter((row) => {
      if (
        row.time > rules.cutoff ||
        row.time < f.start ||
        excluded.has(row.uid)
      )
        return false
      const previous = ids.get(row.id)
      if (previous) {
        if (
          previous.reply !== row.reply ||
          previous.liked !== row.liked ||
          previous.reposted !== row.reposted ||
          previous.following !== row.following ||
          previous.text !== row.text ||
          previous.level !== row.level ||
          previous.vip !== row.vip
        )
          throw Error('records')
        return false
      }
      ids.set(row.id, row)
      if (
        ((f.scope === 'nested' || f.scope === 'all') &&
          typeof row.reply !== 'boolean') ||
        (f.like && typeof row.liked !== 'boolean') ||
        (f.repost && typeof row.reposted !== 'boolean') ||
        (f.level &&
          (!Number.isInteger(row.level) || row.level! < 0 || row.level! > 6)) ||
        (f.vip && typeof row.vip !== 'boolean') ||
        (needsText(f) && typeof row.text !== 'string')
      )
        throw Error('metadata')
      if (
        (f.scope === 'nested' && !row.reply) ||
        (f.scope === 'top' && row.reply) ||
        (f.like && !row.liked) ||
        (f.repost && !row.reposted)
      )
        return false
      if (followBefore(f) && typeof row.following !== 'boolean')
        throw Error('metadata')
      if (followBefore(f) && !row.following) return false
      if ((f.vip && !row.vip) || (f.level && row.level! < f.level)) return false
      const text = (typeof row.text === 'string' ? row.text : '').trim()
      const size = Array.from(text).length
      return (
        text.includes(f.keyword) &&
        (!f.blocked || !text.includes(f.blocked)) &&
        size >= f.minLength &&
        (!f.maxLength || size <= f.maxLength)
      )
    })
    .sort(sequence)
  return project(
    qualified.filter((row) => {
      if (!f.uniqueText) return true
      const text = row.text!.trim()
      if (seen.has(text)) return false
      seen.add(text)
      return true
    }),
    rules.cutoff,
    f,
  )
}
