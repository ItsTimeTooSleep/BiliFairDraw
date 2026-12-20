<script setup lang="ts">
import { computed } from 'vue'
import { ruleHistory, type Event } from '../core/protocol'
import { t, time } from './ui'
const { event } = defineProps<{ event: Event }>()
const versions = computed(() => ruleHistory(event))
</script>
<template>
  <section v-if="event.rules.changes" class="history">
    <b
      >{{ t('变更记录', 'Draw updates') }} · {{ event.rules.changes.length }}</b
    >
    <div v-for="(c, i) in event.rules.changes" :key="i" class="update">
      <small>{{ time(c.at) }}</small>
      <p v-if="c.bonus">
        {{ t('追加', 'Added') }}
        {{ c.bonus.name || t('中奖名额', 'winning slots') }} ×
        {{ c.bonus.count }}
      </p>
      <p v-else>
        {{ t('最早确认名单时间推迟至 ', 'List confirmation postponed until ')
        }}{{ time(c.after!) }}
      </p>
      <p>{{ c.reason }}</p>
    </div>
    <details>
      <summary>{{ t('核对历次规则哈希', 'Compare rules hashes') }}</summary>
      <template v-for="(version, i) of versions" :key="version.rulesHash">
        <small>{{
          i ? t('变更', 'Update') + ' ' + i : t('创建时', 'At creation')
        }}</small>
        <code>{{ version.rulesHash }}</code>
      </template>
    </details>
  </section>
</template>
<style scoped>
.history {
  padding: 16px 18px;
  margin: 12px 0;
  border-radius: 12px;
  background: var(--wash);
  overflow-wrap: anywhere;
  font-size: 14px;
}
.update {
  margin-top: 10px;
  border-left: 2px solid var(--brand);
  padding-left: 12px;
}
.update p:first-of-type {
  font-weight: 600;
}
details {
  margin-bottom: 0;
}
</style>
