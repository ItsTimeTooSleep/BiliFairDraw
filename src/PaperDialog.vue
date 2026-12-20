<script setup lang="ts">
import { ref } from 'vue'
import { X } from 'lucide-vue-next'
import { t } from './ui'

const dialog = ref<HTMLDialogElement>()
const body = ref<HTMLElement>()
function open() {
  dialog.value?.showModal()
  body.value?.scrollTo(0, 0)
}
function close() {
  dialog.value?.close()
}
defineExpose({ open, close })
</script>
<template>
  <dialog ref="dialog" class="paper-dialog">
    <button
      type="button"
      class="close-detail"
      @click="close"
      :aria-label="t('关闭', 'Close')"
    >
      <X :size="20" />
    </button>
    <div class="detail-body" ref="body"><slot /></div>
  </dialog>
</template>
<style scoped>
.paper-dialog {
  --settle: cubic-bezier(0.18, 0.84, 0.26, 1);
  --spring: cubic-bezier(0.21, 0.92, 0.3, 1.22);
  text-align: left;
  padding: 0;
  max-height: min(86svh, 760px);
  overflow: hidden;
  border-radius: 26px;
  background: var(--minor);
  box-shadow:
    0 5px 0 var(--line),
    0 22px 65px #3919132b;
  animation: none;
  opacity: 0;
  transform: translateY(12px) scale(0.98);
  transition:
    opacity 0.18s,
    transform 0.22s cubic-bezier(0.4, 0, 1, 1),
    display 0.22s allow-discrete,
    overlay 0.22s allow-discrete;
}
.paper-dialog[open] {
  transform: none;
  opacity: 1;
  transition-duration: 0.26s, 0.44s, 0.44s, 0.44s;
  transition-timing-function: var(--settle), var(--spring);
}
.paper-dialog::backdrop {
  opacity: 0;
  transition:
    opacity 0.22s,
    display 0.22s allow-discrete,
    overlay 0.22s allow-discrete;
}
.paper-dialog[open]::backdrop {
  opacity: 1;
}
@starting-style {
  .paper-dialog[open] {
    opacity: 0;
    transform: translateY(26px) scale(0.94) rotate(-1deg);
  }
  .paper-dialog[open]::backdrop {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .paper-dialog::backdrop {
    transition: none;
  }
}
.close-detail {
  position: absolute;
  z-index: 2;
  top: 12px;
  right: 14px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: var(--a);
  background: var(--wash);
}
.close-detail svg {
  transition: transform 0.4s var(--spring);
}
.close-detail:hover svg {
  transform: rotate(90deg);
}
.detail-body {
  max-height: calc(min(86svh, 760px) - 16px);
  overflow: auto;
  overscroll-behavior: contain;
  margin: 6px;
  border-radius: 19px;
  padding: var(--dialog-padding, clamp(14px, 4vw, 24px));
  background: var(--paper);
  box-shadow: inset 0 0 0 1px var(--border);
}
</style>
