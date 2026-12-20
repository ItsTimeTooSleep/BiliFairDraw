<script setup lang="ts">
import { Download, ArrowUpRight } from 'lucide-vue-next'
import { extension, offline, origin, verifierUrl } from './client'
import { t } from './ui'
const files = offline || extension ? './' : '/'
defineEmits<{ fairness: [] }>()
</script>
<template>
  <footer>
    <span>BiliFairDraw</span
    ><button
      class="text"
      type="button"
      aria-haspopup="dialog"
      @click="$emit('fairness')"
    >
      {{ t('公平性说明', 'Fairness guide') }}</button
    ><a v-if="!offline" :href="verifierUrl" download
      ><Download :size="14" />{{ t('离线验证器', 'Offline verifier') }}</a
    ><a v-if="!offline" :href="origin + '/api/log'" target="_blank"
      >{{ t('公开日志', 'Public log') }}<ArrowUpRight :size="14"
    /></a>
    <a :href="files + 'BiliFairDraw-Source.zip'">{{
      t('源代码', 'Source code')
    }}</a>
    <a :href="files + 'LICENSES.txt'" target="_blank" rel="noopener">{{
      t('许可证', 'Licenses')
    }}</a>
  </footer>
</template>
