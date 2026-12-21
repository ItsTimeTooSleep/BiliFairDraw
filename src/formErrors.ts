import { needsReactions, reactionsOnly, type Filters } from '../core/filters'
import {
  now,
  validDrawAt,
  validTiming,
  type CreateRules,
  type Prize,
} from '../core/protocol'
import { validMinute } from './localMinute'
import { t, error } from './ui'

export type FieldErrors = Record<string, string>
export function drawErrors(r: CreateRules, prizes: Prize[], at = now()) {
  const issues: FieldErrors = {}
  if (r.timing && !validTiming(r.timing))
    issues.timing = error(new Error('timing'))
  if (
    r.drawAt !== undefined &&
    !validDrawAt(r.drawAt, r.cutoff === 'now' ? at : r.cutoff, at)
  )
    issues.drawAt = error(new Error('drawAt'))
  if (r.auto && r.cutoff !== 'now' && r.cutoff > at + 30 * 86400)
    issues.cutoff = error(new Error('scheduleWindow'))
  if (!r.source) issues.source = error(new Error('source'))
  if (!r.title) issues.title = t('请填写活动名称。', 'Enter a draw title.')
  if (/[\u0000-\u001f\u202a-\u202e]/.test(r.title))
    issues.title = t(
      '请移除活动名称中的控制字符。',
      'Remove control characters from the title.',
    )
  prizes.forEach((p, i) => {
    if (/[\u0000-\u001f\u202a-\u202e]/.test(p.name))
      issues['prize' + i] = t(
        '请移除奖品名称中的控制字符。',
        'Remove control characters from the prize name.',
      )
    if (!Number.isInteger(p.count) || p.count < 1 || p.count > 1000)
      issues['count' + i] = t(
        '请填写 1 至 1,000 的整数。',
        'Enter a whole number from 1 to 1,000.',
      )
  })
  if (!Number.isInteger(r.reserves) || r.reserves < 0 || r.reserves > 999)
    issues.reserves = t(
      '请填写 0 至 999 的整数，无需候补时填 0。',
      'Enter a whole number from 0 to 999. Use 0 for no reserves.',
    )
  else if (r.count + r.reserves > 1000)
    issues[r.count > 1000 ? 'count' + (prizes.length - 1) : 'reserves'] =
      t(
        '中奖与候补合计最多 1,000 个，请减少 ',
        'The limit is 1,000 including reserves. Remove ',
      ) +
      (r.count + r.reserves - 1000) +
      t(' 个名额。', ' slots.')
  if (r.cutoff !== 'now' && !validMinute(r.cutoff))
    issues.cutoff = t(
      '请输入有效的截止时间，格式为 YYYY-MM-DD HH:mm（1970 至 2099 年）。',
      'Enter a valid closing time in YYYY-MM-DD HH:mm format (1970–2099).',
    )
  return issues
}
export function ruleErrors(
  f: Filters,
  video: boolean,
  cutoff: number | 'now',
  now: number,
) {
  const issues: FieldErrors = {}
  if (video && (needsReactions(f) || reactionsOnly(f)))
    issues.actions = t(
      '视频抽奖需勾选评论，并取消点赞和转发。',
      'For videos, select Comment and clear Like and Repost.',
    )
  else if (reactionsOnly(f) && !needsReactions(f))
    issues.actions = error(new Error('actions'))
  if (!reactionsOnly(f)) {
    if (f.start !== 0 && !validMinute(f.start))
      issues.start = t(
        '请输入有效的评论开始时间，格式为 YYYY-MM-DD HH:mm，或留空。',
        'Enter a valid start in YYYY-MM-DD HH:mm format or leave it blank.',
      )
    else if (f.start > (cutoff === 'now' ? now : cutoff))
      issues.start =
        cutoff === 'now'
          ? t(
              '已选择现在截止，评论开始时间不能晚于现在。',
              'Comments cannot start in the future when closing now.',
            )
          : t(
              '评论开始时间不能晚于参与截止时间。',
              'Comments cannot start after entries close.',
            )
    for (const key of ['keyword', 'blocked'] as const) {
      if (/[\u0000-\u001f\u2028-\u202e]/.test(f[key]))
        issues[key] = t(
          '请移除关键词中的换行或控制字符。',
          'Remove line breaks or control characters from the phrase.',
        )
    }
    if (f.blocked && f.keyword.includes(f.blocked))
      issues.blocked = t(
        '必含关键词中包含了排除词，请修改其中一项。',
        'The required phrase contains the blocked phrase. Change one of them.',
      )
    for (const key of ['minLength', 'maxLength'] as const) {
      if (!Number.isInteger(f[key]) || f[key] < 0 || f[key] > 90000)
        issues[key] = t(
          '请填写 0 至 90,000 的整数，不限时填 0。',
          'Enter a whole number from 0 to 90,000. Use 0 for no limit.',
        )
    }
    if (
      !issues.minLength &&
      !issues.maxLength &&
      f.maxLength &&
      f.maxLength < f.minLength
    )
      issues.maxLength = t(
        '最多字数不能小于最少字数，不限时填 0。',
        'Maximum length must be at least the minimum, or 0 for no limit.',
      )
  }
  const invalid = f.exclude.findIndex((uid) => !/^[1-9]\d{0,19}$/.test(uid))
  if (invalid !== -1)
    issues.exclude = t(
      `第 ${invalid + 1} 个 UID 无效，请填写 1 至 20 位数字，首位不能为 0。`,
      `UID #${invalid + 1} must have 1–20 digits and cannot start with 0.`,
    )
  else if (f.exclude.length > 100)
    issues.exclude = t(
      `最多排除 100 个 UID，请移除 ${f.exclude.length - 100} 个。`,
      `Exclude up to 100 UIDs. Remove ${f.exclude.length - 100}.`,
    )
  return issues
}
