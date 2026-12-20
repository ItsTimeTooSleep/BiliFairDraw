<script setup lang="ts" generic="T extends string | number">
import { computed, ref, useId } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'
import FieldPopover from './FieldPopover.vue'

const value = defineModel<T>({ required: true })
const { options } = defineProps<{
  label: string
  options: { value: T; label: string }[]
}>()
const selected = computed(() =>
  options.findIndex((item) => item.value === value.value),
)
const open = ref(false)
const active = ref(0)
const prefix = useId()
function toggle() {
  active.value = Math.max(0, selected.value)
  open.value = !open.value
}
function choose(index: number) {
  value.value = options[index].value
  open.value = false
}
function navigate(event: KeyboardEvent) {
  const key = event.key
  if (key === 'Tab') {
    open.value = false
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key))
    return
  event.preventDefault()
  if (key === 'Enter' || key === ' ') {
    if (open.value) choose(active.value)
    else toggle()
    return
  }
  if (!open.value) toggle()
  else if (key === 'ArrowDown')
    active.value = Math.min(options.length - 1, active.value + 1)
  else if (key === 'ArrowUp') active.value = Math.max(0, active.value - 1)
  if (key === 'Home') active.value = 0
  if (key === 'End') active.value = options.length - 1
  requestAnimationFrame(() =>
    document
      .getElementById(prefix + '-' + active.value)
      ?.scrollIntoView({ block: 'nearest' }),
  )
}
</script>
<template>
  <div class="field">
    <label :for="prefix">{{ label }}<em aria-hidden="true">*</em></label>
    <FieldPopover v-model="open" role="listbox" :label="label">
      <template #trigger="{ id }">
        <button
          type="button"
          :id="prefix"
          class="input choice"
          role="combobox"
          :aria-label="label"
          aria-required="true"
          :aria-expanded="open"
          :aria-controls="id"
          :aria-activedescendant="open ? prefix + '-' + active : undefined"
          @click="toggle"
          @keydown="navigate"
        >
          {{ options[selected]?.label }}<ChevronDown :size="17" />
        </button>
      </template>
      <div
        v-for="(option, i) in options"
        :key="option.value"
        :id="prefix + '-' + i"
        class="option"
        role="option"
        :aria-selected="i === selected"
        :class="{ active: i === active }"
        @pointermove="active = i"
        @mousedown.prevent
        @click="choose(i)"
      >
        {{ option.label }}<Check v-if="i === selected" :size="16" />
      </div>
    </FieldPopover>
  </div>
</template>
<style scoped>
.field {
  min-width: 0;
}
label,
.choice {
  margin: 0;
}
.choice,
.option {
  justify-content: space-between;
  text-align: left;
  min-height: 45px;
  height: auto;
  padding: 8px 12px;
  gap: 6px;
}
.choice:hover:not(:disabled),
.choice[aria-expanded='true'] {
  border-color: var(--a);
  transform: none;
}
.choice svg {
  color: var(--muted);
  transition: transform 0.2s;
}
.choice[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.option {
  display: flex;
  align-items: center;
  min-height: 40px;
  border-radius: 8px;
  cursor: pointer;
}
.active {
  background: var(--wash);
}
.option[aria-selected='true'] {
  color: var(--a);
  font-weight: 650;
}
</style>
