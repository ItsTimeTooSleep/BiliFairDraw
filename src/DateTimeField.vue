<script setup lang="ts">
import { computed, ref, useId, nextTick, watch } from 'vue'
import {
  CalendarDays,
  Check,
  Clock3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-vue-next'
import FieldPopover from './FieldPopover.vue'
import TimeWheel from './TimeWheel.vue'
import { t, local } from './ui'
import { endOfDay, parseMinute, validMinute } from './localMinute'

const value = defineModel<string>({ required: true })
const { label, min = 1 } = defineProps<{
  label: string
  required?: boolean
  error?: string
  min?: number
}>()
const id = useId()
const open = ref(false)
function clear() {
  value.value = ''
  open.value = false
}
const dateOf = (date: Date) => local(date.getTime() / 1000).slice(0, 10)
const day = ref('')
const hour = ref('')
const minute = ref('')
const month = computed(() => new Date(day.value + 'T12:00'))
const current = ref(Date.now() / 1000)
const today = computed(() => local(current.value).slice(0, 10))
const shortcut = computed(() =>
  min > 1 ? min : Math.floor(current.value / 60) * 60,
)
const choosing = ref(false)
const page = ref(0)
const slide = ref('next-month')
const yearList = ref<HTMLElement>()
const monthButton = ref<HTMLButtonElement>()
const years = Array.from({ length: 130 }, (_, i) => 1970 + i)
const months = computed(() =>
  Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleDateString(t('zh-CN', 'en-GB'), {
      month: 'short',
    }),
  ),
)
watch(open, (shown, _, cleanup) => {
  if (!shown) return
  const timer = window.setInterval(() => {
    current.value = Date.now() / 1000
  }, 1000)
  cleanup(() => window.clearInterval(timer))
})
watch(hour, (h) => {
  if (h === '24') minute.value = '00'
})
function toggleMonths() {
  choosing.value = !choosing.value
  if (!choosing.value) {
    monthButton.value?.focus({ preventScroll: true })
    return
  }
  nextTick(() => {
    const list = yearList.value
    const active = list?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (list && active)
      list.scrollTop =
        active.offsetTop - (list.clientHeight - active.offsetHeight) / 2
  })
}
function onEscape(event: KeyboardEvent) {
  if (!choosing.value) return
  event.preventDefault()
  toggleMonths()
}
const days = computed(() => {
  const year = month.value.getFullYear()
  const m = month.value.getMonth()
  const offset = (new Date(year, m, 1).getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, m, 1 - offset + i, 12)
    return {
      key: dateOf(date),
      number: date.getDate(),
      outside: date.getMonth() !== m,
    }
  })
})
function chooseMonth(year: number, index: number) {
  const last = new Date(year, index + 1, 0, 12)
  last.setDate(Math.min(last.getDate(), month.value.getDate()))
  day.value = dateOf(last)
}
function shift(delta: number, focusYear = false) {
  const year = month.value.getFullYear()
  if (!choosing.value) {
    slide.value = delta > 0 ? 'next-month' : 'prev-month'
    page.value++
    return chooseMonth(year, month.value.getMonth() + delta)
  }
  if (!years.includes(year + delta)) return
  chooseMonth(year + delta, month.value.getMonth())
  nextTick(() => {
    const selected = yearList.value?.querySelector<HTMLElement>(
      '[aria-pressed=true]',
    )
    if (focusYear) selected?.focus({ preventScroll: true })
    selected?.scrollIntoView({ block: 'nearest' })
  })
}
function retireGrid(el: Element) {
  el.setAttribute('inert', '')
  el.setAttribute('aria-hidden', 'true')
}
function selectMonth(index: number) {
  chooseMonth(month.value.getFullYear(), index)
  toggleMonths()
}
function setDraft(s: string) {
  day.value = s.slice(0, 10)
  hour.value = s.slice(11, 13)
  minute.value = s.slice(14)
}
function toggle(keyboard = false) {
  if (!open.value) {
    current.value = Date.now() / 1000
    choosing.value = false
    setDraft(
      validMinute(parseMinute(value.value))
        ? value.value
        : endOfDay(Math.max(min, current.value)),
    )
    if (keyboard)
      requestAnimationFrame(() =>
        document
          .getElementById(id + page.value + day.value)
          ?.focus({ preventScroll: true }),
      )
  }
  open.value = !open.value
}
function moveDay(delta: number) {
  const date = new Date(day.value + 'T12:00')
  date.setDate(date.getDate() + delta)
  day.value = dateOf(date)
  nextTick(() => document.getElementById(id + page.value + day.value)?.focus())
}
function typeDate(event: Event) {
  open.value = false
  value.value = (event.target as HTMLInputElement).value.replace(' ', 'T')
}
function goToShortcut() {
  current.value = Date.now() / 1000
  setDraft(local(shortcut.value))
  choosing.value = false
}
const draft = computed(
  () =>
    day.value +
    'T' +
    hour.value.padStart(2, '0') +
    ':' +
    minute.value.padStart(2, '0'),
)
const problem = computed(() => {
  const seconds = parseMinute(draft.value)
  if (
    ![hour.value, minute.value].every((s) => /^\d{1,2}$/.test(s)) ||
    !validMinute(seconds)
  )
    return t(
      '请检查日期和时间，使用 24 小时制。',
      'Check the date and time. Use a 24-hour clock.',
    )
  if (seconds < min)
    return (
      t('最早可选时间为 ', 'Earliest time is ') + local(min).replace('T', ' ')
    )
  return ''
})
function apply(dismiss: () => void) {
  if (problem.value) return
  value.value = draft.value
  dismiss()
}
</script>
<template>
  <FieldPopover v-model="open" role="dialog" :label="label" @escape="onEscape">
    <template #trigger="{ id: popupId }">
      <div class="input date-field">
        <button
          type="button"
          :aria-label="t('选择', 'Choose ') + label"
          :aria-controls="popupId"
          aria-haspopup="dialog"
          :aria-expanded="open"
          @click="toggle($event.detail === 0)"
        >
          <CalendarDays :size="18" />
        </button>
        <input
          :id="id"
          :aria-label="label"
          :required="required"
          :value="value.replace('T', ' ')"
          :aria-invalid="!!error"
          :aria-describedby="error ? id + '-error' : undefined"
          :placeholder="
            required ? 'YYYY-MM-DD HH:mm' : t('不限开始时间', 'No start limit')
          "
          autocomplete="off"
          maxlength="16"
          @input="typeDate"
          @click="!open && toggle()"
          @keydown.alt.down.prevent="toggle(true)"
        />
        <button
          v-if="!required && value"
          type="button"
          :aria-label="t('清除', 'Clear ') + label"
          @click="clear"
        >
          <X :size="16" />
        </button>
      </div>
    </template>
    <template #default="{ dismiss }">
      <div v-if="open" class="calendar" @keydown.enter.prevent="apply(dismiss)">
        <div class="month" @keydown.enter.stop>
          <button
            type="button"
            :aria-label="
              choosing
                ? t('上一年', 'Previous year')
                : t('上个月', 'Previous month')
            "
            :disabled="
              choosing ? month.getFullYear() <= 1970 : day <= '1970-01-31'
            "
            @click="shift(-1)"
          >
            <ChevronLeft :size="18" />
          </button>
          <button
            type="button"
            ref="monthButton"
            class="month-picker"
            :aria-expanded="choosing"
            :aria-controls="id + '-months'"
            @click="toggleMonths"
          >
            <strong>{{
              month.toLocaleDateString(t('zh-CN', 'en-GB'), {
                year: 'numeric',
                month: 'long',
              })
            }}</strong><ChevronDown :size="16" />
          </button>
          <button
            type="button"
            :aria-label="
              choosing ? t('下一年', 'Next year') : t('下个月', 'Next month')
            "
            :disabled="
              choosing ? month.getFullYear() >= 2099 : day >= '2099-12-01'
            "
            @click="shift(1)"
          >
            <ChevronRight :size="18" />
          </button>
        </div>
        <div class="calendar-pages" :class="{ choosing }">
          <Transition name="chooser">
            <div
              v-if="choosing"
              class="month-menu"
              :id="id + '-months'"
              @keydown.enter.stop
            >
              <div
                class="years"
                ref="yearList"
                role="group"
                :aria-label="t('年份', 'Year')"
              >
                <button
                  v-for="year in years"
                  :key="year"
                  type="button"
                  :aria-pressed="year === month.getFullYear()"
                  :tabindex="year === month.getFullYear() ? 0 : -1"
                  @keydown.up.prevent="shift(-1, true)"
                  @keydown.down.prevent="shift(1, true)"
                  @click="chooseMonth(year, month.getMonth())"
                >
                  {{ year }}
                </button>
              </div>
              <div class="months" role="group" :aria-label="t('月份', 'Month')">
                <button
                  v-for="(name, i) in months"
                  :key="i"
                  type="button"
                  :aria-pressed="i === month.getMonth()"
                  @click="selectMonth(i)"
                >
                  {{ name }}
                </button>
              </div>
            </div>
          </Transition>
          <div class="day-viewport">
            <Transition :name="slide" @before-leave="retireGrid">
              <div
                :key="page"
                :inert="choosing"
                :aria-hidden="choosing"
                class="days"
                @keydown.left.prevent="moveDay(-1)"
                @keydown.right.prevent="moveDay(1)"
                @keydown.up.prevent="moveDay(-7)"
                @keydown.down.prevent="moveDay(7)"
              >
                <span
                  v-for="d in t(
                    '一 二 三 四 五 六 日',
                    'Mo Tu We Th Fr Sa Su',
                  ).split(' ')"
                  :key="d"
                  >{{ d }}</span
                >
                <button
                  v-for="d in days"
                  :key="d.key"
                  type="button"
                  :id="id + page + d.key"
                  :tabindex="day === d.key ? 0 : -1"
                  :aria-label="d.key"
                  :aria-pressed="day === d.key"
                  :class="{ outside: d.outside, today: d.key === today }"
                  @click="day = d.key"
                >
                  {{ d.number }}
                </button>
              </div>
            </Transition>
          </div>
        </div>
        <div class="time">
          <div class="time-value">
            <TimeWheel v-model="hour" :label="t('小时', 'Hours')" :limit="25" />
            <span class="separator" aria-hidden="true"></span>
            <TimeWheel
              v-model="minute"
              :disabled="hour === '24'"
              :label="t('分钟', 'Minutes')"
              :limit="60"
            />
          </div>
          <button
            type="button"
            class="now"
            v-if="parseMinute(draft) !== shortcut"
            @keydown.enter.stop
            @click="goToShortcut"
          >
            <Clock3 :size="15" aria-hidden="true" />
            {{ min > 1 ? t('最早', 'Earliest') : t('现在', 'Now') }}
          </button>
          <div class="controls" @keydown.enter.stop>
            <button
              type="button"
              class="cancel"
              :aria-label="t('关闭', 'Close')"
              :title="t('关闭，不保存更改', 'Close without saving')"
              @click="dismiss"
            >
              <X :size="18" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="apply"
              :aria-label="t('确定', 'Apply')"
              :title="t('确定', 'Apply')"
              :disabled="!!problem"
              @click="apply(dismiss)"
            >
              <Check :size="19" aria-hidden="true" />
            </button>
          </div>
        </div>
        <small v-if="problem" class="field-error">{{ problem }}</small>
      </div>
    </template>
  </FieldPopover>
  <small v-if="error" :id="id + '-error'" class="field-error">{{
    error
  }}</small>
</template>
<style scoped>
.date-field {
  margin-top: 0;
  padding: 0 5px;
  gap: 3px;
  font-variant-numeric: tabular-nums;
}
.date-field button,
.calendar button {
  min-width: 0;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  color: var(--muted);
}
.date-field button {
  color: var(--a);
  flex-shrink: 0;
}
.date-field button:hover,
.calendar button:hover,
.date-field [aria-expanded='true'] {
  background: var(--wash);
  color: var(--a);
}
.calendar {
  padding: 5px;
  font-variant-numeric: tabular-nums;
}
.month,
.time {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.month .month-picker {
  width: auto;
  padding: 0 12px;
  color: var(--ink);
  gap: 5px;
}
.month-picker svg {
  transition: transform 0.18s;
}
.month-picker[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.calendar-pages {
  display: flow-root;
  position: relative;
}
.chooser-enter-active,
.chooser-leave-active {
  transform-origin: top center;
  transition:
    opacity 0.18s ease,
    transform 0.24s cubic-bezier(0.22, 0.75, 0.26, 1),
    clip-path 0.24s ease;
}
.chooser-enter-from,
.chooser-leave-to {
  opacity: 0;
  transform: translateY(-5px) scale(0.97);
  clip-path: inset(0 0 65% 0 round 8px);
}
.chooser-leave-active {
  pointer-events: none;
  transition-duration: 0.16s;
}
.choosing .day-viewport {
  opacity: 0;
  transform: translateY(6px);
}
.month-menu {
  position: absolute;
  inset: 6px 0 10px;
  z-index: 1;
  clip-path: inset(0 round 8px);
  background: var(--paper);
  display: grid;
  grid-template-columns: 29% 1fr;
  grid-template-rows: minmax(0, 1fr);
  gap: 10px;
}
.years {
  position: relative;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  border-right: 1px solid var(--border);
  padding-right: 4px;
}
.month-menu button {
  width: 100%;
  color: var(--ink);
}
.month-menu button:focus-visible {
  outline-offset: -3px;
}
.months {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  align-items: center;
  gap: 2px;
}
.day-viewport {
  position: relative;
  overflow: clip;
  margin: 6px 0 10px;
  transition:
    opacity 0.16s ease,
    transform 0.22s ease;
}
.next-month-enter-active,
.next-month-leave-active,
.prev-month-enter-active,
.prev-month-leave-active {
  transition: transform 0.26s cubic-bezier(0.22, 0.75, 0.24, 1);
}
.next-month-leave-active,
.prev-month-leave-active {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.next-month-enter-from,
.prev-month-leave-to {
  transform: translateX(100%);
}
.prev-month-enter-from,
.next-month-leave-to {
  transform: translateX(-100%);
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  justify-items: center;
}
.days span {
  font-size: 12px;
  color: var(--muted);
  padding-bottom: 5px;
}
.days button {
  width: 100%;
  height: clamp(20px, calc((var(--available-height, 420px) - 204px) / 6), 34px);
  color: var(--ink);
}
.days button:focus-visible {
  outline-offset: -3px;
}
.days .outside {
  color: var(--faint);
}
.days .today {
  box-shadow: inset 0 0 0 1px var(--brand);
}
.month-menu [aria-pressed='true'],
.days [aria-pressed='true'],
.time .apply {
  background: var(--a);
  color: var(--paper);
  font-weight: 650;
}
.time {
  border-top: 1px solid var(--border);
  padding-top: 4px;
  gap: 12px;
  justify-content: flex-start;
}
.time-value {
  display: flex;
  position: relative;
  align-items: center;
  flex: none;
  padding: 0 4px;
  gap: 1px;
}
.time-value::before {
  content: '';
  position: absolute;
  inset: 50% 0 auto;
  height: 36px;
  transform: translateY(-50%);
  border-radius: 10px;
  background: var(--wash);
}
.separator {
  position: relative;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  color: var(--a);
  box-shadow:
    0 -3px currentColor,
    0 3px currentColor;
}
.controls {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.controls button {
  width: 36px;
  height: 36px;
  border-radius: 10px;
}
.controls .cancel {
  color: var(--muted);
  background: var(--minor);
  box-shadow: inset 0 0 0 1px var(--border);
}
.controls button:hover:not(:disabled) {
  transform: none;
}
.controls .cancel:hover {
  background: var(--wash);
}
.controls .apply:hover:not(:disabled) {
  background: color-mix(in srgb, var(--a) 86%, var(--ink));
  color: var(--paper);
}
.time .now {
  width: auto;
  height: 36px;
  padding: 0 6px;
  gap: 5px;
  font-size: 13px;
  font-weight: 550;
  white-space: nowrap;
  color: var(--a);
}
@media (max-width: 360px) {
  .time {
    gap: 6px;
  }
  .time .now {
    padding: 0 3px;
  }
}
@media (max-height: 340px) {
  .calendar {
    padding-block: 0;
  }
  .day-viewport {
    margin-block: 2px;
  }
  .month-menu {
    inset-block: 2px;
  }
  .days {
    row-gap: 0;
  }
  .days span {
    padding-bottom: 0;
  }
  .month button,
  .month-menu button {
    height: 28px;
  }
  .time {
    padding-top: 0;
  }
}
</style>
