<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const value = defineModel<string>({ required: true })
const { limit, disabled } = defineProps<{
  label: string
  limit: number
  disabled?: boolean
}>()
const offset = ref(0)
const dragging = ref(false)
const track = ref<HTMLElement>()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const step = 30
let rolling: Animation | undefined
let origin = 0
let pointer: number | undefined
let moved = false
let lastWheel = 0
let accumulated = 0

function neighbor(delta: number) {
  const n = (Number(value.value) || 0) + delta
  return String(((n % limit) + limit) % limit).padStart(2, '0')
}
function change(delta: number) {
  if (!disabled) value.value = neighbor(delta)
}
function stopRoll() {
  rolling?.cancel()
  rolling = undefined
}
onBeforeUnmount(stopRoll)
watch(() => disabled, stopRoll)
function roll(direction: number) {
  const el = track.value
  // The new value is already centered. Offset the strip by the distance
  // still in flight plus one row, then slide it into the fixed highlight.
  const remaining =
    el && rolling?.playState === 'running'
      ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
      : 0
  stopRoll()
  change(direction)
  if (!el || reducedMotion.matches) return
  const start = Math.max(
    -2 * step,
    Math.min(2 * step, remaining + direction * step),
  )
  rolling = el.animate(
    [{ transform: `translateY(${start}px)` }, { transform: 'translateY(0px)' }],
    { duration: 180, easing: 'cubic-bezier(.2,.72,.28,1)' },
  )
}
function wheel(event: WheelEvent) {
  if (!event.deltaY || event.ctrlKey) return
  event.preventDefault()
  if (disabled || pointer !== undefined) return
  if (event.timeStamp - lastWheel > 160 || accumulated * event.deltaY < 0)
    accumulated = 0
  lastWheel = event.timeStamp
  accumulated += event.deltaMode ? Math.sign(event.deltaY) * step : event.deltaY
  if (Math.abs(accumulated) >= step) {
    roll(Math.sign(accumulated))
    accumulated = 0
  }
}
function begin(event: PointerEvent) {
  if (disabled || !event.isPrimary || event.button !== 0) return
  stopRoll()
  pointer = event.pointerId
  ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
  origin = event.clientY
  moved = false
}
function move(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  const distance = event.clientY - origin
  if (!moved && Math.abs(distance) < 5) return
  moved = dragging.value = true
  const rows = Math.trunc(distance / step)
  if (rows) change(-rows)
  origin += rows * step
  offset.value = distance - rows * step
}
function finish(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  if (Math.abs(offset.value) >= step / 2 && event.type !== 'pointercancel')
    change(-Math.sign(offset.value))
  pointer = undefined
  dragging.value = false
  offset.value = 0
}
</script>
<template>
  <div
    class="wheel"
    :style="{ '--row-height': step + 'px' }"
    :class="{ dragging, locked: disabled }"
    @wheel="wheel"
    @pointerdown="begin"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
    @dragstart.prevent
  >
    <div
      ref="track"
      class="track"
      :style="{ transform: 'translateY(' + offset + 'px)' }"
    >
      <span v-for="i in [-3, -2]" :key="i" aria-hidden="true" class="buffer">{{
        disabled ? '' : neighbor(i)
      }}</span>
      <span aria-hidden="true" @click="!moved && change(-1)">{{
        disabled ? '' : neighbor(-1)
      }}</span>
      <input
        v-model="value"
        :disabled="disabled"
        :aria-label="label"
        inputmode="numeric"
        maxlength="2"
        autocomplete="off"
        @keydown="stopRoll"
        @focus="($event.target as HTMLInputElement).select()"
        @keydown.up.prevent="change(1)"
        @keydown.down.prevent="change(-1)"
        @blur="value = value.padStart(2, '0')"
      />
      <span aria-hidden="true" @click="!moved && change(1)">{{
        disabled ? '' : neighbor(1)
      }}</span>
      <span v-for="i in [2, 3]" :key="i" aria-hidden="true" class="buffer">{{
        disabled ? '' : neighbor(i)
      }}</span>
    </div>
  </div>
</template>
<style scoped>
.wheel {
  width: 40px;
  height: calc(3 * var(--row-height));
  overflow: clip;
  touch-action: none;
  user-select: none;
  position: relative;
  font-variant-numeric: tabular-nums;
}
.track {
  position: absolute;
  inset: calc(-2 * var(--row-height)) 0;
  transition: transform 0.14s ease-out;
}
.buffer {
  pointer-events: none;
}
.dragging .track {
  transition: none;
}
span {
  display: block;
  height: var(--row-height);
  line-height: var(--row-height);
  text-align: center;
  font-size: 12px;
  color: var(--faint);
  cursor: pointer;
}
span:hover {
  color: var(--a);
}
.wheel input:not([type='checkbox']) {
  height: var(--row-height);
  margin: 0;
  padding: 0;
  text-align: center;
  background: transparent;
  color: var(--a);
  border: 1px solid transparent;
  border-radius: 7px;
  font-size: 17px;
  font-weight: 650;
  touch-action: none;
}
.wheel input:not([type='checkbox']):focus {
  box-shadow: none;
}
.wheel:has(input:focus-visible)::after {
  content: '';
  position: absolute;
  inset: auto 10px var(--row-height);
  height: 2px;
  border-radius: 2px;
  background: var(--a);
  pointer-events: none;
}
.locked span {
  cursor: default;
}
</style>
