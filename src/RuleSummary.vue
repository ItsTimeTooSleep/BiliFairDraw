<script setup lang="ts">
import { eligibility, requirements } from '../core/filters.ts'
import type { Rules } from '../core/protocol.ts'
import InfoTip from './InfoTip.vue'
import { en, t } from './ui'
defineProps<{ rules: Rules; compact?: boolean }>()
</script>
<template>
  <div class="qualify">
    <b v-if="!compact">{{ t('参与规则', 'Eligibility') }}</b>

    <span
      v-if="requirements(rules.filters).length"
      :class="{ inline: compact }"
    >
      <InfoTip :label="t('如何复核资格', 'Check eligibility')">{{
        rules.collection
          ? t(
              '可复算入选名单的排名。互动记录及关注结论仍需独立核对。',
              'Rankings are reproducible. Verify the source records and follow decisions independently.',
            )
          : rules.filters?.followMode
            ? t(
                '可复算随机排名与递补顺序。关注状态由主办方报告，需独立核实。',
                'Ranking and substitutions can be replayed. Check host-reported follows independently.',
              )
            : t(
                '规则已公开。开奖证明只含入选名单，互动状态和评论条件需用原始记录核对。',
                'Check interactions against independent records. The proof includes the selected list only.',
              )
      }}</InfoTip>
    </span>
    <p>{{ eligibility(rules, en) }}</p>
  </div>
</template>
<style scoped>
.qualify {
  background: var(--wash);
  border-radius: 12px;
  padding: 14px 17px;
  margin: 16px 0;
  font-size: 14px;
}
.inline {
  float: right;
}
.qualify p {
  white-space: pre-line;
  margin-top: 5px;
  line-height: 1.8;
}
</style>
