<script setup lang="ts">
import { computed } from 'vue'
import { Copy, Pin, Link } from 'lucide-vue-next'
import { notices, shareText } from '../core/notices.ts'
import { atRound, type Event } from '../core/protocol.ts'
import { t, en, copy } from './ui'
import { origin } from './client'
const { event, current } = defineProps<{ event: Event; current: number }>()
const pin = computed(
  () => !!event.snapshot && !event.result && current < atRound(event.round),
)
const text = computed(() =>
  pin.value
    ? notices(event, origin, en.value).comment
    : shareText(event, origin, en.value),
)
const localOnly = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(
  origin,
)
</script>
<template>
  <div class="announcements">
    <div class="notice-step">
      <div class="line spread">
        <b v-if="pin"
          ><Pin />{{ t('开奖前置顶公示', 'Pin before the draw') }}
          <span class="tag">{{ t('推荐', 'Recommended') }}</span></b
        >
        <b v-else><Link />{{ t('分享活动', 'Share draw') }}</b>
        <button class="secondary" @click="copy(text)">
          <Copy />{{
            pin
              ? t('复制置顶评论', 'Copy pinned comment')
              : t('复制平台和链接', 'Copy name and link')
          }}
        </button>
      </div>
      <small v-if="pin">{{
        t(
          '建议将名单哈希和开奖轮次置顶到原帖评论区，方便观众提前核对。不发布也会自动开奖。',
          'Pin the list hash and round on the original post so viewers can check them in advance. The draw runs with or without a comment.',
        )
      }}</small>
      <details :key="String(pin)">
        <summary>
          {{
            pin
              ? t('预览评论', 'Preview comment')
              : t('预览分享内容', 'Preview share text')
          }}
        </summary>
        <pre>{{ text }}</pre>
      </details>
    </div>
    <small v-if="localOnly" class="local">{{
      t(
        '活动链接仅本机可用，请勿直接发布。',
        'Local link only. Use a public address before posting.',
      )
    }}</small>
  </div>
</template>
<style scoped>
.notice-step {
  padding: 0;
  border: 0;
}
.notice-step details {
  margin-top: 8px;
}
</style>
