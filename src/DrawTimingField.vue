<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Zap,
  Megaphone,
  Check,
  SlidersHorizontal,
  Pin,
  RotateCcw,
} from 'lucide-vue-next'
import { drawPresets, validTiming, type DrawMode } from '../core/protocol'
import {
  preset,
  modeLabel,
  totalSeconds,
  durationLabel,
  type Duration,
} from './drawTiming'
import { t } from './ui'
import { guideLink } from './guideSteps'

const mode = defineModel<DrawMode>('mode', { required: true })
const waits = defineModel<Record<DrawMode, Duration>>('waits', {
  required: true,
})
defineProps<{ error?: string }>()
const modes = ['quick', 'notice'] as const
const editing = ref(false)
const customized = computed(
  () => totalSeconds(waits.value[mode.value]) !== drawPresets[mode.value],
)
const expanded = computed(() => editing.value || customized.value)
function reset() {
  waits.value = { ...waits.value, [mode.value]: preset(mode.value) }
  editing.value = false
}
function label(key: DrawMode) {
  const seconds = totalSeconds(waits.value[key])
  return validTiming({ mode: key, seconds })
    ? durationLabel(seconds)
    : t('待填写', 'Set time')
}
</script>
<template>
  <fieldset class="timing">
    <legend>{{ t('开奖方式', 'Draw timing') }}<em>*</em></legend>
    <button v-if="customized" class="edit" type="button" @click="reset">
      <RotateCcw :size="14" />{{ t('恢复默认', 'Reset time') }}
    </button>
    <button
      v-else
      class="edit"
      type="button"
      :aria-expanded="expanded"
      @click="editing = !editing"
    >
      <SlidersHorizontal :size="14" />{{
        editing
          ? t('收起设置', 'Hide settings')
          : t('自定义时长', 'Customize time')
      }}
    </button>
    <div class="modes">
      <label
        v-for="key in modes"
        :key="key"
        :class="{ selected: mode === key }"
      >
        <input
          type="radio"
          name="draw-mode"
          v-model="mode"
          :value="key"
          :aria-label="modeLabel(key)"
        />
        <span class="name">
          <component :is="key === 'quick' ? Zap : Megaphone" :size="17" />
          {{ modeLabel(key) }}
        </span>
        <span class="duration"
          >{{ label(key)
          }}<span v-if="key === 'notice'" class="recommended">{{
            t('推荐', 'Recommended')
          }}</span></span
        >
        <span class="mark"><Check v-if="mode === key" :size="12" /></span>
      </label>
    </div>
    <Transition name="field-fold">
      <div v-if="expanded" class="field-fold">
        <div>
          <div class="edit-row">
            <span>{{ t('确认名单后等待', 'Wait after confirmation') }}</span>
            <div class="input units">
              <input
                inputmode="numeric"
                maxlength="4"
                v-model="waits[mode].minutes"
                :aria-label="t('等待分钟数', 'Wait minutes')"
                :aria-invalid="!!error"
                :aria-describedby="error ? 'wait-error' : undefined"
              />
              <span>{{ t('分', 'min') }}</span>
              <input
                inputmode="numeric"
                maxlength="2"
                v-model="waits[mode].seconds"
                :aria-label="t('等待秒数', 'Wait seconds')"
                :aria-invalid="!!error"
                :aria-describedby="error ? 'wait-error' : undefined"
              />
              <span>{{ t('秒', 'sec') }}</span>
            </div>
          </div>
          <small v-if="error" id="wait-error" class="field-error">{{
            error
          }}</small>
        </div>
      </div>
    </Transition>
    <small class="advice"
      ><Pin :size="14" /><span
        >{{
          mode === 'quick' && !expanded
            ? t(
                `确认名单后只等 ${drawPresets.quick} 秒。想让观众有时间核对名单？建议选「公示后开奖」。`,
                `The default wait is only ${drawPresets.quick} seconds. Choose a notice period to give viewers time to check the list.`,
              )
            : t(
                '确认名单后开始倒计时。建议置顶公示，方便观众在开奖前保存快照。不公示也能正常开奖。',
                'The countdown starts when you confirm the list. We recommend pinning a notice so viewers can save a snapshot. The draw runs either way.',
              )
        }}
        <RouterLink
          class="text"
          target="_blank"
          rel="noopener"
          :to="guideLink(4)"
          >{{ t('为什么建议公示？', 'Why pin a notice?') }}</RouterLink
        ></span
      ></small
    >
  </fieldset>
</template>
<style scoped>
.timing {
  margin: 24px 0 0;
  min-width: 0;
  border: 0;
  padding: 0;
  position: relative;
  container-type: inline-size;
}
legend {
  float: left;
  padding: 0;
  font-size: 14px;
  font-weight: 550;
  line-height: 36px;
}
.edit {
  display: flex;
  margin-left: auto;
  font-size: 13px;
  color: var(--a);
  gap: 5px;
  min-height: 36px;
}
.modes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 4px;
  clear: both;
}
.modes label {
  margin: 0;
  position: relative;
  padding: 13px 34px 12px 15px;
  cursor: pointer;
  border: 1px solid var(--edge);
  border-radius: 12px;
  background: var(--field);
  transition:
    background 0.18s,
    border-color 0.18s,
    box-shadow 0.18s;
}
.modes label:hover,
.modes label.selected {
  border-color: var(--brand);
}
.modes label.selected {
  background: color-mix(in srgb, var(--wash) 62%, var(--paper));
  box-shadow: inset 0 0 0 0.5px var(--brand);
}
.modes input[type='radio'] {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  padding: 0;
  margin: 0;
}
.modes label:has(:focus-visible) {
  outline: 3px solid var(--b);
  outline-offset: 3px;
}
.name,
.duration,
.mark,
.advice,
.edit-row {
  display: flex;
  align-items: center;
  gap: 7px;
}
.name {
  font-weight: 650;
}
.name svg,
.selected .name {
  color: var(--a);
}
.duration {
  flex-wrap: wrap;
  margin: 4px 0 0 24px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  font-weight: 400;
}
.recommended {
  color: var(--ok);
  font-size: 11px;
  font-weight: 600;
  background: color-mix(in srgb, var(--ok) 10%, transparent);
  padding: 1px 6px;
  border-radius: 6px;
}
.mark {
  justify-content: center;
  position: absolute;
  top: 15px;
  right: 13px;
  width: 16px;
  height: 16px;
  border: 1px solid var(--edge);
  border-radius: 50%;
}
.selected .mark {
  background: var(--a);
  color: var(--field);
  border-color: var(--a);
}
.mark svg {
  stroke-width: 3;
}
.edit-row {
  margin-top: 12px;
  justify-content: space-between;
  flex-wrap: wrap;
  font-size: 14px;
}
.units {
  margin: 0;
  width: 166px;
  gap: 6px;
  color: var(--muted);
  font-size: 13px;
  padding: 0 12px 0 6px;
}
.units input {
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--ink);
  font-weight: 600;
}
.units input:focus-visible {
  text-decoration: underline var(--brand);
  text-underline-offset: 5px;
}
.units span:first-of-type {
  border-right: 1px solid var(--border);
  padding-right: 12px;
}
.advice {
  align-items: flex-start;
  margin-top: 9px;
  line-height: 1.65;
}
.advice svg {
  margin-top: 4px;
  color: var(--a);
}
@container (max-width: 410px) {
  .modes {
    grid-template-columns: 1fr;
    gap: 8px;
  }
  .modes label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 8px;
    padding: 12px 36px 12px 11px;
  }
  .duration {
    margin: 0;
  }
  .mark {
    top: 50%;
    transform: translateY(-50%);
    right: 10px;
  }
  .edit-row {
    font-size: 13px;
  }
}
@container (max-width: 300px) {
  .units {
    width: 100%;
  }
}
</style>
