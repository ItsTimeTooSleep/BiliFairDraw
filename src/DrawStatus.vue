<script setup lang="ts">
import { computed } from 'vue'
import { confirmAfter, type Rules } from '../core/protocol'
import { t } from './ui'

const props = defineProps<{
  rules: Rules
  current: number
  reviewing?: boolean
  drawn: boolean
  frozen: boolean
  closing?: boolean
  compact?: boolean
  expired?: boolean
  cancelled?: boolean
}>()

const status = computed(() => {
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
})
</script>

<template>
  <span class="tag" :data-status="status.key">{{ status.label }}</span>
</template>

<style scoped>
.tag {
  background: color-mix(in srgb, currentColor 14%, var(--paper));
}
[data-status='cancelled'],
[data-status='upcoming'] {
  color: light-dark(#586174, #c4cad6);
}
[data-status='open'] {
  color: var(--ok);
}
[data-status='closing'] {
  color: light-dark(#886000, #ffe477);
}
[data-status='delayed'] {
  color: var(--a);
}
[data-status='awaiting'] {
  color: var(--warn);
}
[data-status='frozen'] {
  color: light-dark(#235da0, #91c5ff);
}
[data-status='reviewing'] {
  color: light-dark(#9b386f, #ffabd5);
}
[data-status='drawn'] {
  color: light-dark(#6942a5, #cdb0ff);
}
</style>
