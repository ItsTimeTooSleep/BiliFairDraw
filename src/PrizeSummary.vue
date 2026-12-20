<script setup lang="ts">
import { computed } from 'vue'
import { prizeRanges, type Rules } from '../core/protocol'
import { prizeTitle, prizeSummary } from './prizes'
import { t } from './ui'
const { rules } = defineProps<{ rules: Rules; compact?: boolean }>()
const ranges = computed(() => prizeRanges(rules))
</script>
<template>
  <div v-if="!compact || ranges.length > 1" class="allocation">
    <div v-if="!compact" class="line spread">
      <b>{{ prizeSummary(rules) }}</b>
      <small v-if="rules.reserves"
        >{{ t('候补', 'Reserves') }} {{ rules.reserves }}</small
      >
    </div>
    <template v-if="ranges.length > 1">
      <small>{{
        t(
          '按中奖排名依次分配，所有奖项共用候补名单。',
          'Prizes follow rank order and share one reserve list.',
        )
      }}</small>
      <div class="tier" v-for="(p, i) in ranges" :key="p.start">
        <span
          >#{{ p.start
          }}<template v-if="p.end !== p.start">–{{ p.end }}</template></span
        >
        <b>{{ prizeTitle(p, i) }}</b> × {{ p.count }}
      </div>
    </template>
  </div>
</template>
<style scoped>
.allocation {
  margin: 12px 0;
  overflow-wrap: anywhere;
  font-size: 14px;
}
.tier {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
  font-variant-numeric: tabular-nums;
}
.tier span {
  color: var(--a);
  min-width: 55px;
  font-weight: 600;
}
.tier b {
  flex: 1;
  min-width: 0;
}
</style>
