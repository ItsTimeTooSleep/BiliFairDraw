<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
</script>

<template>
  <a
    href="https://github.com/ItsTimeTooSleep/BiliFairDraw"
    target="_blank"
    rel="noopener noreferrer"
  >
    <slot>GitHub</slot><ArrowUpRight :size="14" aria-hidden="true" />
  </a>
</template>
