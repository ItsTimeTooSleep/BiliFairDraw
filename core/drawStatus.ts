import { confirmAfter, type Rules } from './protocol.ts'
export interface StatusInput {
  rules: Rules
  current: number
  reviewing?: boolean
  drawn: boolean
  frozen: boolean
  closing?: boolean
  compact?: boolean
  expired?: boolean
  cancelled?: boolean
}
export function drawStatus(
  props: StatusInput,
  t: (zh: string, en: string) => string,
) {
  const { rules, current, compact } = props
  if (props.cancelled)
    return { key: 'cancelled', label: t('已取消', 'Cancelled') }
  if (props.expired && !props.frozen && !props.drawn)
    return { key: 'expired', label: t('已过期', 'Expired') }
  if (props.reviewing)
    return {
      key: 'reviewing',
      label: t(
        '待核验关注',
        compact ? 'Checking follows' : 'Awaiting follow checks',
      ),
    }
  if (props.drawn) return { key: 'drawn', label: t('已开奖', 'Drawn') }
  if (props.frozen)
    return {
      key: 'frozen',
      label: t(compact ? '已冻结' : '名单已冻结', 'Frozen'),
    }
  if (current < confirmAfter(rules))
    return { key: 'delayed', label: t('确认已延期', 'Confirmation delayed') }
  if (props.closing) return { key: 'closing', label: t('正在截止', 'Closing') }
  if (current > rules.cutoff)
    return {
      key: 'awaiting',
      label: rules.collection
        ? t('待锁定名单', 'Awaiting lock')
        : t(compact ? '待提交' : '等待提交名单', 'Awaiting list'),
    }
  if (current < (rules.filters?.start || 0))
    return { key: 'upcoming', label: t('未开始', 'Upcoming') }
  return { key: 'open', label: t('进行中', 'Open') }
}
