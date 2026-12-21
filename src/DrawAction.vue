<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  cancelDraw,
  cancellationReasons,
  check,
  checkExplanation,
  hash,
  validate,
  type Cancellation,
  type Event,
} from '../core/protocol'
import type { Incident } from '../core/collection'
import { reasonLabel } from './cancellation'
import { request } from './client'
import { busy, run, t, toast } from './ui'
import PaperDialog from './PaperDialog.vue'

const { event, owner } = defineProps<{ event: Event; owner: string }>()
const emit = defineEmits<{
  cancelled: [event: Event]
  published: [incident: Incident]
  refresh: []
}>()
const locked = computed(() => !!event.snapshot)
const dialog = ref<InstanceType<typeof PaperDialog>>()
const reason = ref<Cancellation['reason'] | ''>('')
const detail = ref('')
const required = computed(() => locked.value || reason.value === 'other')
const ready = computed(
  () =>
    (locked.value || !!reason.value) &&
    (!required.value || !!detail.value.trim()),
)
const failure = ref('')
const title = computed(() =>
  locked.value
    ? t('发布异常情况说明', 'Publish an incident notice')
    : t('确定取消本次抽奖？', 'Cancel this draw?'),
)
function open() {
  reason.value = ''
  detail.value = failure.value = ''
  dialog.value?.open()
}
function submit() {
  if (!ready.value || busy.value) return
  failure.value = ''
  const original = event
  const { rulesHash, id } = original
  const text = detail.value.trim()
  run(
    async () => {
      if (text) checkExplanation(text)
      if (original.snapshot) {
        const notice = await request<Incident>(
          'events/' + id + '/incident',
          { rulesHash, detail: text },
          owner,
        )
        check(
          notice.detail === text && Number.isSafeInteger(notice.at),
          'mismatch',
        )
        dialog.value?.close()
        emit('published', notice)
        toast(t('异常情况说明已公开。', 'Incident notice published.'))
      } else {
        if (!reason.value) return
        const cancellation = {
          reason: reason.value,
          ...(text ? { detail: text } : {}),
        }
        const next = await request<Event>(
          'events/' + id + '/cancel',
          { rulesHash, cancellation },
          owner,
        )
        await validate(next)
        check(
          next.cancellation &&
            hash(next) ===
              hash(cancelDraw(original, cancellation, next.cancellation.at)),
          'mismatch',
        )
        dialog.value?.close()
        emit('cancelled', next)
        toast(
          t(
            '抽奖已取消，原活动链接仍有效。',
            'Draw cancelled. Existing links still work.',
          ),
        )
      }
    },
    (message) => {
      failure.value = message
      emit('refresh')
    },
  )
}
</script>

<template>
  <div class="draw-action">
    <button
      class="text"
      :class="{ danger: !locked }"
      :disabled="busy"
      aria-haspopup="dialog"
      @click="open"
    >
      {{ locked ? title : t('取消抽奖', 'Cancel draw') }}
    </button>
    <PaperDialog ref="dialog" :aria-label="title">
      <h2>{{ title }}</h2>
      <form @submit.prevent="submit">
        <p>
          {{
            locked
              ? t(
                  '名单已锁定，无法取消抽奖。说明只能发布一次，发布后无法修改或撤回，开奖流程和结果不受影响。',
                  'The list is locked. This draw cannot be cancelled. You can publish one permanent notice. The draw and results will stay unchanged.',
                )
              : t(
                  '取消后将停止采集和开奖，无法恢复。活动记录和取消原因将永久公开。',
                  'Collection and the draw will stop permanently. The draw history and reason will remain public.',
                )
          }}
        </p>
        <label v-if="!locked"
          >{{ t('取消原因', 'Reason for cancellation') }}<em>*</em>
          <select class="input" v-model="reason" required :disabled="busy">
            <option disabled value="">
              {{ t('请选择原因', 'Select a reason') }}
            </option>
            <option
              v-for="value in cancellationReasons"
              :key="value"
              :value="value"
            >
              {{ reasonLabel(value) }}
            </option>
          </select>
        </label>
        <label
          >{{
            locked
              ? t('异常情况说明', 'Incident details')
              : t('补充说明', 'Additional details')
          }}<em v-if="required">*</em>
          <input
            v-model="detail"
            :required="required"
            :disabled="busy"
            maxlength="160"
            :placeholder="
              t(
                '最多 160 字，请勿填写个人信息',
                'Up to 160 characters. Omit personal information.',
              )
            "
          />
        </label>
        <small>{{
          t(
            '说明将对所有人公开。',
            'Everyone will be able to read your statement.',
          )
        }}</small>
        <p v-if="failure" role="alert" class="warning">{{ failure }}</p>
        <div class="line">
          <button
            class="text"
            type="button"
            :disabled="busy"
            @click="dialog?.close()"
          >
            {{ t('返回', 'Back') }}
          </button>
          <button
            class="secondary"
            :class="{ danger: !locked }"
            type="submit"
            :disabled="busy || !ready"
          >
            {{
              locked
                ? t('确认发布', 'Publish notice')
                : t('确认取消抽奖', 'Confirm cancellation')
            }}
          </button>
        </div>
      </form>
    </PaperDialog>
  </div>
</template>

<style scoped>
.draw-action {
  margin-top: 24px;
  text-align: right;
}
.danger {
  color: light-dark(#ac3434, #ffabab);
}
h2 {
  padding-right: 40px;
}
form {
  font-size: 14px;
  margin-top: 16px;
}
select {
  color: inherit;
  font-family: inherit;
  cursor: pointer;
}
small {
  display: block;
  margin-top: 8px;
}
.line {
  justify-content: flex-end;
  margin-top: 24px;
  gap: 20px;
}
</style>
