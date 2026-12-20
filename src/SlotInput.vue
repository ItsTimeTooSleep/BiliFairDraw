<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'
const count = defineModel<number>({ required: true })
const { min = 1, label } = defineProps<{
  min?: number
  label: string
  error?: string
  id: string
}>()
function change(delta: number) {
  count.value = Math.min(1000, Math.max(min, Number(count.value) + delta))
}
</script>
<template>
  <div class="input spin">
    <button
      type="button"
      @click="change(-1)"
      :disabled="count <= min"
      :aria-label="label + ' −'"
    >
      <Minus />
    </button>
    <input
      type="number"
      :id="id"
      :aria-label="label"
      :aria-invalid="!!error"
      :aria-describedby="error ? id + '-error' : undefined"
      :min="min"
      max="1000"
      required
      v-model.number="count"
    />
    <button
      type="button"
      @click="change(1)"
      :disabled="count >= 1000"
      :aria-label="label + ' +'"
    >
      <Plus />
    </button>
  </div>
  <small v-if="error" :id="id + '-error'" class="field-error">{{
    error
  }}</small>
</template>
