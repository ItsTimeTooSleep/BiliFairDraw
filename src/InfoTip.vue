<script setup lang="ts">
import { ref, nextTick, onUnmounted, useId } from 'vue'
import { Info } from 'lucide-vue-next'
defineProps<{ label: string }>()
const id = useId(),
  button = ref<HTMLButtonElement>(),
  bubble = ref<HTMLElement>()
const open = ref(false),
  position = ref({ left: '0px', top: '0px' })
let timer: number | undefined
function locate() {
  if (!button.value || !bubble.value) return
  const r = button.value.getBoundingClientRect()
  const { offsetWidth: w, offsetHeight: h } = bubble.value
  const left = Math.max(
    10,
    Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2),
  )
  const top =
    r.bottom + h + 14 <= innerHeight ? r.bottom + 5 : Math.max(8, r.top - h - 5)
  position.value = { left: left + 'px', top: top + 'px' }
}
function show() {
  clearTimeout(timer)
  if (open.value) return
  open.value = true
  nextTick(locate)
  window.addEventListener('resize', locate)
  window.addEventListener('scroll', locate, true)
  window.addEventListener('keydown', escape)
}
function hide() {
  clearTimeout(timer)
  open.value = false
  window.removeEventListener('resize', locate)
  window.removeEventListener('scroll', locate, true)
  window.removeEventListener('keydown', escape)
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape') hide()
}
function leave() {
  clearTimeout(timer)
  timer = window.setTimeout(hide, 120)
}
onUnmounted(hide)
</script>
<template>
  <button
    ref="button"
    type="button"
    class="info"
    :aria-label="label"
    :aria-describedby="open ? id : undefined"
    @mouseenter="show"
    @mouseleave="leave"
    @focus="show"
    @click="show"
    @blur="hide"
  >
    <Info :size="16" />
  </button>
  <Teleport to="body">
    <span
      v-if="open"
      ref="bubble"
      role="tooltip"
      :id="id"
      :style="position"
      class="tip"
      @mouseenter="show"
      @mouseleave="leave"
      ><slot
    /></span>
  </Teleport>
</template>
<style scoped>
.info {
  width: 30px;
  height: 30px;
  vertical-align: middle;
  color: var(--muted);
  border-radius: 50%;
}
.info:hover,
.info[aria-describedby] {
  color: var(--a);
  background: var(--wash);
}
.tip {
  position: fixed;
  z-index: 1000;
  width: max-content;
  max-width: min(310px, calc(100vw - 20px));
  pointer-events: auto;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 5px 22px #39232024;
  padding: 10px 13px;
  border-radius: 10px;
  overflow-wrap: anywhere;
}
</style>
