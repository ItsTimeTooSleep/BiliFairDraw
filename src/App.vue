<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { t, notice } from './ui'
import AppHeader from './AppHeader.vue'
import AppFooter from './AppFooter.vue'
import FairnessDialog from './FairnessDialog.vue'
import Art from './Art.vue'
import DoodleDefs from './DoodleDefs.vue'

const route = useRoute()
const fairness = ref<InstanceType<typeof FairnessDialog>>()
const content = ref<HTMLElement>()
const section = computed(() => route.meta.section ?? String(route.name))
const title = computed(() => route.meta.title?.())
const intro = computed(() => route.meta.intro?.())
watchEffect(() => {
  document.title = title.value
    ? title.value + ' · BiliFairDraw'
    : t('BiliFairDraw · 可验证的 B 站抽奖', 'BiliFairDraw · Verifiable draws')
})
</script>
<template>
  <div class="shell">
    <DoodleDefs />
    <a class="skip" href="#content" @click.prevent="content?.focus()">{{
      t('跳到内容', 'Skip to content')
    }}</a>
    <AppHeader :section="section" />
    <main ref="content" id="content" tabindex="-1" class="wrap">
      <section v-if="intro" class="intro">
        <div>
          <h1>
            {{ title
            }}<svg width="32" height="28" viewBox="0 0 32 28">
              <path
                d="M4 14L8 4M12 19L24 9M18 26L29 24"
                stroke="currentColor"
                stroke-width="4"
                stroke-linecap="round"
              />
            </svg>
          </h1>
          <p>{{ intro }}</p>
        </div>
        <Art :kind="section" />
      </section>
      <RouterView v-slot="{ Component }">
        <div
          :key="route.name === 'guide' ? route.path : route.fullPath"
          :class="{ enter: route.name !== 'home' }"
        >
          <component :is="Component" />
        </div>
      </RouterView>
    </main>
    <AppFooter class="wrap" @fairness="fairness?.open()" />
    <FairnessDialog ref="fairness" />
    <Transition
      ><div class="toast" role="status" v-if="notice">
        {{ notice }}
      </div></Transition
    >
  </div>
</template>
