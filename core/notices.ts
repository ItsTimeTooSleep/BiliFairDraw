import { atRound, ruleHistory, type Event } from './protocol.ts'

export const drawURL = (event: Event, origin: string) =>
  origin + '/draw/' + event.id + '#' + event.rulesHash

// Public copy must be stable across the host and observer's time zones.
function date(seconds: number) {
  return new Date((seconds + 8 * 3600) * 1000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
}
export function shareText(event: Event, origin: string, en = false) {
  return (
    (en
      ? 'Draw hosted on BiliFairDraw'
      : '本次抽奖使用 BiliFairDraw，点击查看活动详情') +
    (event.rules.drawAt
      ? '\n' +
        (en ? 'Fixed round' : '预定开奖轮次') +
        ' · drand quicknet #' +
        event.round +
        ' · ' +
        date(event.rules.drawAt) +
        ' UTC+8'
      : '') +
    '\n' +
    drawURL(event, origin)
  )
}

export function notices(event: Event, origin: string, en = false) {
  const { rules: r, round, snapshot } = event
  const t = (zh: string, english: string) => (en ? english : zh)
  const post = shareText(event, origin, en)
  if (!snapshot) return { post, comment: '' }
  const beacon = 'drand quicknet #' + round
  const draw =
    (r.filters?.followMode
      ? t('生成排名后核验关注  ', 'Rank, then check follows  ')
      : t('自动开奖  ', 'Draw  ')) + date(atRound(round))
  const comment = [
    t('📌 名单已冻结 · ', '📌 List frozen · ') + r.title,
    (r.filters?.followMode
      ? t('候选人数 ', 'Candidate UIDs ')
      : t('有效参与人数 ', 'Eligible UIDs ')) +
      new Set(snapshot.entries.map((x) => x.uid)).size +
      (r.filters?.keep === 'all'
        ? t(' · 有效评论 ', ' · Entries ') + snapshot.entries.length
        : ''),
    draw + ' UTC+8',
    drawURL(event, origin),
    '',
    'BiliFairDraw · ' + beacon,
    t('名单哈希  ', 'List hash  ') + snapshot.hash,
  ].join('\n')
  return { post, comment }
}
export type NoticeKind = 'post' | 'comment'
export function compareNotice(
  event: Event,
  field: NoticeKind,
  input: string,
): 'empty' | 'pending' | 'hash' | 'mismatch' | 'full' | 'earlier' {
  const clean = input.trim().replace(/\r\n?/g, '\n')
  if (!clean) return 'empty'
  if (
    field === 'post' &&
    event.rules.changes &&
    !clean.toLowerCase().includes(event.rulesHash) &&
    /[\da-f]{64}/i.test(clean)
  ) {
    for (const prior of ruleHistory(event).slice(0, -1)) {
      if (!clean.toLowerCase().includes(prior.rulesHash)) continue
      const status = compareNotice(prior, field, clean)
      if (status === 'hash' || status === 'full') return 'earlier'
    }
  }
  const expected = field === 'post' ? event.rulesHash : event.snapshot?.hash
  if (!expected) return 'pending'
  if (/^[\da-f]{64}$/i.test(clean))
    return clean.toLowerCase() === expected ? 'hash' : 'mismatch'
  // A downloaded file has no trusted deployment URL. Compare its activity path
  // and commitments without following or certifying a pasted link.
  const links = clean
    .split('\n')
    .filter((line) => /^https?:\/\/\S+\/draw\//.test(line))
  if (links.length !== 1) return 'mismatch'
  let origin: string
  try {
    origin = new URL(links[0]).origin
  } catch {
    return 'mismatch'
  }
  if (field === 'post' && clean === drawURL(event, origin)) return 'full'
  return [false, true].some((en) => clean === notices(event, origin, en)[field])
    ? 'full'
    : 'mismatch'
}
