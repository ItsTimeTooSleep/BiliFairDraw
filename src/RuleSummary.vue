<script setup lang="ts">
import { eligibility, requirements } from '../core/filters.ts'
import type { Rules } from '../core/protocol.ts'
import InfoTip from './InfoTip.vue'
import { en, t } from './ui'
defineProps<{ rules: Rules }>()
</script>
<template>
  <div class="qualify">
    <b>{{ t('参与规则', 'Eligibility') }}</b>

    <InfoTip
      :label="t('如何复核资格', 'Check eligibility')"
      v-if="requirements(rules.filters).length"
      >{{
        t(
          '规则已公开。开奖证明只含入选名单，互动状态和评论条件需用原始记录核对。',
          'Check interactions against independent records. The proof includes the selected list only.',
        )
      }}</InfoTip
    >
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
.qualify p {
  white-space: pre-line;
  margin-top: 5px;
  line-height: 1.8;
}
</style>
