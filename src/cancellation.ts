import type { Cancellation } from '../core/protocol'
import { t } from './ui'

export function reasonLabel(reason: Cancellation['reason']) {
  return {
    source: t('原帖被删除或限制', 'Original post removed or restricted'),
    prize: t('奖品无法提供', 'Prize unavailable'),
    entries: t('参与人数不足', 'Too few participants'),
    rules: t('活动规则设置错误', 'Incorrect draw rules'),
    other: t('其他原因', 'Other'),
  }[reason]
}
