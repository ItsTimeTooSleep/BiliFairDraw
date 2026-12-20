import { prizeGroups, type Event, type Rules } from '../core/protocol.ts'
import { reactionsOnly } from '../core/filters.ts'
import { prizeTitle } from './prizes'
import { t, time } from './ui'

export function awardLabels(rules: Rules) {
  const groups = prizeGroups(rules)
  if (groups.length === 1 && !groups[0].name) return []
  return groups.flatMap((p, i) =>
    Array<string>(p.count).fill(' · ' + prizeTitle(p, i)),
  )
}
export function entryStatus(event: Event, uid: string, includeComment = false) {
  const { result, rules, snapshot } = event
  const entries = snapshot!.entries.filter((x) => x.uid === uid)
  if (!entries.length) return t('未在名单中找到', 'Not listed')
  const review = result!.review
  if (review) {
    const candidate = review.order.indexOf(uid) + 1
    const decision = review.checks.find((item) => item.uid === uid)
    const prefix = t('随机排名 #', 'Random rank #') + candidate + ' · '
    if (decision?.late)
      return prefix + t('截止后关注，已跳过', 'Skipped, followed after closing')
    if (decision && !decision.following)
      return (
        prefix +
        (rules.collection
          ? t('服务器核验未关注，已跳过', 'Skipped after server follow check')
          : t('主办方报告未关注，已跳过', 'Skipped, reported as not following'))
      )
    if (review.next)
      return (
        prefix +
        (decision
          ? t('已通过，等待核验结束', 'Passed, awaiting completion')
          : t('尚未核验', 'Not checked yet'))
      )
    if (!decision)
      return (
        prefix + t('名额已满，未核验', 'All places filled before this rank')
      )
  }
  const awards = awardLabels(rules)
  const ranks = result!.ranking.flatMap((id, i) =>
    id !== uid
      ? []
      : [
          i < rules.count
            ? t('中奖 #', 'Winner #') + (i + 1) + (awards[i] ?? '')
            : t('候补 #', 'Reserve #') + (i + 1 - rules.count),
        ],
  )
  const description = ranks.length
    ? ranks.join('、')
    : t('已入选，未中奖', 'Eligible, not selected')
  if (rules.filters?.keep === 'all')
    return t('入选记录 ', 'Entries ') + entries.length + ' · ' + description
  if (!includeComment || reactionsOnly(rules.filters)) return description
  return description + ' · ' + entries[0].id + ' · ' + time(entries[0].time)
}
