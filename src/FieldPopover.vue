<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

const visible = defineModel<boolean>({ required: true })
const emit = defineEmits<{ escape: [event: KeyboardEvent] }>()
const { role } = defineProps<{ role: 'listbox' | 'dialog'; label: string }>()
const anchor = ref<HTMLElement>()
const layer = ref<HTMLElement>()
const popup = ref<HTMLElement>()
const id = useId()
const observer = new ResizeObserver(position)

// The top layer keeps menus outside the clipping region of the folding rules.
function position() {
  if (!anchor.value || !popup.value) return
  const rect = anchor.value.getBoundingClientRect()
  if (role === 'listbox' && (rect.bottom <= 0 || rect.top >= innerHeight)) {
    visible.value = false
    return
  }
  const panel = popup.value
  const edge = 8
  const viewport = window.visualViewport
  const left = (viewport?.offsetLeft ?? 0) + edge
  const top = (viewport?.offsetTop ?? 0) + edge
  const width = (viewport?.width ?? innerWidth) - 2 * edge
  const height = (viewport?.height ?? innerHeight) - 2 * edge
  const below = top + height - rect.bottom - 6
  const above = rect.top - top - 6
  panel.style.width =
    Math.min(role === 'dialog' ? 336 : rect.width, width) + 'px'
  // A calendar can overlap its trigger when neither side fits the full grid.
  panel.style.setProperty('--available-height', height + 'px')
  panel.style.maxHeight =
    (role === 'dialog'
      ? height
      : Math.min(height, Math.max(200, above, below))) + 'px'
  const up = panel.scrollHeight + 2 > below && above > below
  const y = up ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6
  panel.style.top =
    Math.max(top, Math.min(y, top + height - panel.offsetHeight)) + 'px'
  panel.style.left =
    Math.max(left, Math.min(rect.left, left + width - panel.offsetWidth)) + 'px'
}
function outside(event: Event) {
  if (!anchor.value?.contains(event.target as Node)) visible.value = false
}
let pressedBackdrop = false
function keepFocus(event: PointerEvent) {
  if (role !== 'dialog') return
  pressedBackdrop = event.target === layer.value
  if (!(event.target as Element).closest('button, input'))
    event.preventDefault()
}
function clickBackdrop(event: MouseEvent) {
  if (!pressedBackdrop || !popup.value) return
  // Leave a narrow margin around the panel for imprecise taps near its edge.
  const rect = popup.value.getBoundingClientRect()
  const distance = Math.max(
    rect.left - event.clientX,
    event.clientX - rect.right,
    rect.top - event.clientY,
    event.clientY - rect.bottom,
  )
  if (distance > 6) dismiss()
}
function containTab(event: KeyboardEvent) {
  if (role !== 'dialog' || !popup.value) return
  const controls = popup.value.querySelectorAll<HTMLElement>(
    'button:enabled:not([tabindex="-1"]), input:enabled',
  )
  const available = Array.from(controls).filter((el) => !el.closest('[inert]'))
  const first = available[0]
  const last = available.at(-1)
  if (
    !popup.value.contains(document.activeElement) ||
    document.activeElement === (event.shiftKey ? first : last)
  ) {
    event.preventDefault()
    ;(event.shiftKey ? last : first)?.focus()
  }
}
function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  emit('escape', event)
  if (!event.defaultPrevented) {
    event.preventDefault()
    dismiss()
  }
}
function dismiss() {
  visible.value = false
  anchor.value
    ?.querySelector<HTMLButtonElement>('[aria-expanded]')
    ?.focus({ preventScroll: true })
}
function cleanup() {
  observer.disconnect()
  layer.value?.hidePopover()
  window.removeEventListener('resize', position)
  window.removeEventListener('scroll', position, true)
  window.visualViewport?.removeEventListener('resize', position)
  window.visualViewport?.removeEventListener('scroll', position)
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('focusin', outside)
  document.removeEventListener('keydown', escape)
}
watch(visible, async (show) => {
  if (!show) return cleanup()
  await nextTick()
  if (!visible.value || !popup.value || !layer.value) return
  layer.value.showPopover()
  position()
  observer.observe(popup.value)
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position, true)
  window.visualViewport?.addEventListener('resize', position)
  window.visualViewport?.addEventListener('scroll', position)
  if (role === 'listbox') {
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
  }
  document.addEventListener('keydown', escape)
})
onBeforeUnmount(cleanup)
</script>
<template>
  <div ref="anchor" class="anchor" @keydown.tab="visible && containTab($event)">
    <slot name="trigger" :id="id" />
    <div
      ref="layer"
      popover="manual"
      class="layer"
      :class="{ shield: role === 'dialog' }"
      @pointerdown="keepFocus"
      @click.self="clickBackdrop"
    >
      <div ref="popup" :id="id" :role="role" :aria-label="label" class="popup">
        <slot :dismiss="dismiss" :id="id" />
      </div>
    </div>
  </div>
</template>
<style scoped>
.anchor {
  min-width: 0;
  margin-top: 8px;
}
.layer {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  overflow: hidden;
  pointer-events: none;
  background: transparent;
}
.layer.shield,
.popup {
  pointer-events: auto;
}
.popup[role='dialog'] {
  scrollbar-width: none;
}
.popup {
  position: fixed;
  inset: auto;
  margin: 0;
  padding: 5px;
  overflow: auto;
  overscroll-behavior: contain;
  font-size: 14px;
  font-weight: 400;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: 13px;
  box-shadow:
    0 8px 28px #32191624,
    0 2px 5px #32191612;
}
.layer:popover-open .popup {
  animation: reveal 0.16s ease-out;
}
@keyframes reveal {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
}
</style>
