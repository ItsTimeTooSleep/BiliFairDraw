<script setup lang="ts">
import { t } from './ui'
import { ArrowLeft } from 'lucide-vue-next'
</script>
<template>
  <section class="empty">
    <svg
      class="doodle"
      viewBox="-100 -60 200 120"
      style="width: 155px"
      aria-hidden="true"
    >
      <use href="#stub" transform="rotate(-12)" />
      <use href="#spark" transform="translate(80 -40) scale(.6)" />
    </svg>
    <h1>{{ t('找不到这个页面', 'Page not found') }}</h1>
    <p>
      {{
        t(
          '请检查链接是否完整，或到活动大厅查找抽奖。',
          'Check the link or look for the draw in the directory.',
        )
      }}
    </p>
    <RouterLink to="/draws" class="primary"
      ><ArrowLeft />{{ t('进入活动大厅', 'Browse draws') }}</RouterLink
    >
  </section>
</template>
