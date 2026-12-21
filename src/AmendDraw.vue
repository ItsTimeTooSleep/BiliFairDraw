<script setup lang="ts">
import { computed, ref } from 'vue'
import PaperDialog from './PaperDialog.vue'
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
import { waitLabel } from './drawTiming'
import DateTimeField from './DateTimeField.vue'
import { endOfDay, parseMinute, validMinute } from './localMinute'
const { event, owner } = defineProps<{ event: Event; owner: string }>()
const emit = defineEmits<{ updated: [event: Event] }>()
const mode = ref<'delay' | 'bonus'>('delay')
const dialog = ref<InstanceType<typeof PaperDialog>>()
const failure = ref('')
function open(action: typeof mode.value) {
  if (action !== mode.value) reason.value = ''
  mode.value = action
  failure.value = ''
  dialog.value?.open()
}
defineExpose({ open })
const title = computed(() =>
  mode.value === 'delay'
    ? t('推迟名单确认', 'Postpone confirmation')
    : t('追加奖品', 'Add prize'),
)
const reason = ref(''),
  name = ref(''),
  count = ref(1)
const earliest = Math.max(now(), event.rules.cutoff, confirmAfter(event.rules))
const after = ref(endOfDay(earliest, 1))
const min = Math.ceil((earliest + 1) / 60) * 60
const afterLabel = computed(() =>
  t('最早确认名单时间（本地时间）', 'Earliest confirmation (local time)'),
)
const afterError = computed(() => {
  const seconds = parseMinute(after.value)
  if (!validMinute(seconds))
    return t(
      '请输入有效时间，格式为 YYYY-MM-DD HH:mm。',
      'Enter a valid time in YYYY-MM-DD HH:mm format.',
    )
  if (event.rules.drawAt && seconds >= event.rules.drawAt)
    return t(
      '请选择预定开奖之前的时间。',
      'Choose a time before the fixed draw.',
    )
  if (seconds < min)
    return (
      t('最早可选时间为 ', 'Earliest time is ') + local(min).replace('T', ' ')
    )
  return ''
})
const remaining = computed(
  () => 1000 - event.rules.count - event.rules.reserves,
)
function submit() {
  if (mode.value === 'delay' && afterError.value) return
  failure.value = ''
  run(
    async () => {
      const original = event
      const change: Amendment =
        mode.value === 'delay'
          ? { reason: reason.value.trim(), after: parseMinute(after.value) }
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
          !next.cancellation &&
          !next.result &&
          next.registered === original.registered &&
          next.rulesHash === expected.rulesHash,
        'mismatch',
      )
      dialog.value?.close()
      emit('updated', next)
      toast(
        t(
          '变更已公开，原活动链接仍有效。',
          'Update published. Existing draw links still work.',
        ),
      )
    },
    (message) => {
      failure.value = message
    },
  )
}
</script>
<template>
  <PaperDialog ref="dialog" class="amend" :aria-label="title">
    <h2>{{ title }}</h2>
    <p v-if="(event.rules.changes?.length ?? 0) >= maxChanges" class="muted">
      {{ t('已达到变更次数上限。', 'Update limit reached.') }}
    </p>
    <form v-else @submit.prevent="submit">
      <template v-if="mode === 'delay'">
        <b>{{ afterLabel }}<em>*</em></b>
        <DateTimeField
          v-model="after"
          required
          :label="afterLabel"
          :min="min"
          :error="afterError"
        />
        <small>{{
          event.rules.auto
            ? event.rules.drawAt
              ? t(
                  '到时服务器将自动采集。预定轮次不变，请为锁定名单留足时间。',
                  'Collection will start then. Allow time to lock the list before the unchanged round.',
                )
              : t(
                  '到时服务器将自动采集，锁定名单后开始倒计时。',
                  'Collection will start then. The countdown begins once the list locks.',
                )
            : t(
                `参与截止时间不变。到时仍需手动确认名单，确认后约 ${waitLabel(event.rules)}${event.rules.filters?.followMode ? '生成随机排名' : '自动开奖'}。`,
                `Entries close as planned. Confirm the list manually at or after this time. ${event.rules.filters?.followMode ? 'Ranking' : 'The draw'} follows about ${waitLabel(event.rules)} later.`,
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
            >{{ t('新增名额', 'Additional slots') }}<em>*</em
            ><input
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
        >{{ t('变更原因（公开）', 'Reason (public)') }}<em>*</em
        ><input v-model="reason" required maxlength="160"
      /></label>
      <p v-if="failure" role="alert" class="warning">{{ failure }}</p>
      <div class="line spread">
        <small>{{
          t('发布后不可撤回或修改。', 'Published changes are permanent.')
        }}</small>
        <button class="secondary" :disabled="!reason.trim() || busy">
          {{ t('确认并公开变更', 'Publish update') }}
        </button>
      </div>
    </form>
  </PaperDialog>
</template>
<style scoped>
h2 {
  padding-right: 40px;
  margin-bottom: 20px;
}
form {
  font-size: 14px;
}
form > .line {
  margin-top: 24px;
}
form > small {
  display: block;
  margin-top: 6px;
}
</style>
