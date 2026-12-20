<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarClock, Gift } from 'lucide-vue-next'
import {
  amend,
  check,
  confirmAfter,
  maxChanges,
  now,
  validate,
  type Event,
  type Amendment,
} from '../core/protocol'
import { t, local, busy, run, toast } from './ui'
import { request } from './client'
const { event, owner } = defineProps<{ event: Event; owner: string }>()
const emit = defineEmits<{ updated: [event: Event] }>()
const mode = ref<'delay' | 'bonus'>('delay')
const reason = ref(''),
  name = ref(''),
  count = ref(1)
const earliest = Math.max(now(), event.rules.cutoff, confirmAfter(event.rules))
const after = ref(local(earliest + 86400))
const remaining = computed(
  () => 1000 - event.rules.count - event.rules.reserves,
)
function submit() {
  run(async () => {
    const original = event
    const change: Amendment =
      mode.value === 'delay'
        ? { reason: reason.value.trim(), after: Date.parse(after.value) / 1000 }
        : {
            reason: reason.value.trim(),
            bonus: { name: name.value.trim(), count: count.value },
          }
    amend(original, change)
    const next = await request<Event>(
      'events/' + original.id + '/amend',
      { rulesHash: original.rulesHash, change },
      owner,
    )
    await validate(next)
    const expected = amend(original, change, next.rules.changes?.at(-1)?.at)
    check(
      !next.snapshot &&
        !next.result &&
        next.registered === original.registered &&
        next.rulesHash === expected.rulesHash,
      'mismatch',
    )
    emit('updated', next)
    toast(
      t(
        '变更已公开，原活动链接仍有效。',
        'Update published. Existing draw links still work.',
      ),
    )
  })
}
</script>
<template>
  <details class="amend">
    <summary>{{ t('延期或追加奖品', 'Postpone or add prizes') }}</summary>
    <p v-if="(event.rules.changes?.length ?? 0) >= maxChanges" class="muted">
      {{ t('已达到变更次数上限。', 'Update limit reached.') }}
    </p>
    <form v-else @submit.prevent="submit">
      <div class="line">
        <button
          type="button"
          :aria-pressed="mode === 'delay'"
          @click="mode = 'delay'"
        >
          <CalendarClock :size="16" />{{ t('推迟确认', 'Postpone') }}
        </button>
        <button
          type="button"
          :aria-pressed="mode === 'bonus'"
          :disabled="!remaining"
          @click="mode = 'bonus'"
        >
          <Gift :size="16" />{{ t('追加奖品', 'Add prize') }}
        </button>
      </div>
      <template v-if="mode === 'delay'">
        <label
          >{{
            t(
              '最早确认名单时间（本地时间）',
              'Earliest confirmation (local time)',
            )
          }}
          <input
            type="datetime-local"
            required
            v-model="after"
            :min="local(earliest + 60)"
          />
        </label>
        <small>{{
          t(
            '参与截止时间不变。到时仍需手动确认名单，确认后约 10 分钟自动开奖。',
            'Entries close as planned. Confirm the list manually at or after this time. The draw follows about 10 minutes later.',
          )
        }}</small>
      </template>
      <template v-else>
        <div class="two">
          <label
            >{{ t('奖品名称（选填）', 'Prize (optional)')
            }}<input maxlength="60" v-model="name"
          /></label>
          <label
            >{{ t('新增名额', 'Additional slots')
            }}<input
              type="number"
              required
              min="1"
              :max="remaining"
              v-model.number="count"
          /></label>
        </div>
        <small
          >{{ t('从第 ', 'Starts at rank ') }}{{ event.rules.count + 1
          }}{{
            t(
              ' 名起分配。含候补至少需要 ',
              ' · Minimum entries including reserves: ',
            )
          }}{{ event.rules.count + event.rules.reserves + Number(count)
          }}{{ t(' 条有效记录，数量不足将无法开奖。', '.') }}</small
        >
      </template>
      <label
        >{{ t('变更原因（公开）', 'Reason (public)')
        }}<input v-model="reason" required maxlength="160"
      /></label>
      <div class="line spread">
        <small>{{
          t('发布后不可撤回或修改。', 'Published changes are permanent.')
        }}</small>
        <button class="secondary" :disabled="!reason.trim() || busy">
          {{ t('确认并公开变更', 'Publish update') }}
        </button>
      </div>
    </form>
  </details>
</template>
<style scoped>
.amend {
  margin: 18px 0 0;
  border-top: 1px solid var(--border);
  padding-top: 16px;
  font-size: 14px;
}
button[aria-pressed] {
  color: var(--muted);
  border-radius: 9px;
  padding: 8px 12px;
  gap: 6px;
  font-weight: 600;
}
button[aria-pressed='true'] {
  background: var(--wash);
  color: var(--a);
}
form > small {
  display: block;
  margin-top: 6px;
}
</style>
