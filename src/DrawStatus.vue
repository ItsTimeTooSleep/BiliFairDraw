<script setup lang="ts">
import { computed } from 'vue'
import { drawStatus, type StatusInput } from '../core/drawStatus'
import { t } from './ui'
const props = defineProps<StatusInput>()
const status = computed(() => drawStatus(props, t))
</script>

<template>
  <span class="tag" :data-status="status.key">{{ status.label }}</span>
</template>

<style scoped>
.tag {
  background: color-mix(in srgb, currentColor 14%, var(--paper));
}
[data-status='cancelled'],
[data-status='upcoming'] {
  color: light-dark(#586174, #c4cad6);
}
[data-status='open'] {
  color: var(--ok);
}
[data-status='closing'] {
  color: light-dark(#886000, #ffe477);
}
[data-status='delayed'] {
  color: var(--a);
}
[data-status='awaiting'] {
  color: var(--warn);
}
[data-status='frozen'] {
  color: light-dark(#235da0, #91c5ff);
}
[data-status='reviewing'] {
  color: light-dark(#9b386f, #ffabd5);
}
[data-status='drawn'] {
  color: light-dark(#6942a5, #cdb0ff);
}
</style>
