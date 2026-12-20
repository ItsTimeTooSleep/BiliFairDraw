<script setup lang="ts">
import { computed } from 'vue'
import {
  TicketCheck,
  House,
  Gift,
  Layers,
  BookOpen,
  Languages,
  Moon,
  Sun,
} from 'lucide-vue-next'
import { t, en, dark } from './ui'
import { followPointer } from './followPointer'
import { offline } from './client'
defineProps<{ section: string }>()
const nav = computed(
  () =>
    [
      ['home', t('首页', 'Home'), House],
      ['create', t('发起抽奖', 'Create'), Gift],
      ['draws', t('活动大厅', 'Draws'), Layers],
      ['guide', t('抽奖指南', 'Guide'), BookOpen],
    ] as const,
)
</script>
<template>
  <header>
    <div class="bar">
      <RouterLink
        class="logo pointer-ink"
        aria-label="BiliFairDraw"
        to="/"
        @pointerenter="followPointer"
        @pointermove="followPointer"
      >
        <span><TicketCheck :size="25" /></span>
        <span class="word prefix">Bili</span><span class="word">FairDraw</span>
      </RouterLink>
      <nav v-if="!offline" :aria-label="t('主导航', 'Main navigation')">
        <RouterLink
          v-for="[name, label, Icon] of nav"
          :key="name"
          :to="{ name }"
          :class="{ active: section === name }"
          :aria-current="section === name ? 'page' : undefined"
          ><component :is="Icon" :size="18" />{{ label }}</RouterLink
        >
      </nav>
      <div class="tools">
        <button
          class="icon"
          :title="t('切换明暗模式', 'Toggle dark mode')"
          @click="dark = !dark"
        >
          <Sun v-if="dark" /><Moon v-else />
        </button>
        <button class="icon language" title="中文 / English" @click="en = !en">
          <Languages />{{ en ? '中' : 'EN' }}
        </button>
      </div>
    </div>
  </header>
</template>
