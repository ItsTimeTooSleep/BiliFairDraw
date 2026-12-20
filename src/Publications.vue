<script setup lang="ts">
import { computed, ref } from 'vue'
import { Copy, Pin, Share2, Link } from 'lucide-vue-next'
import PaperDialog from './PaperDialog.vue'
import { notices, shareText, drawURL } from '../core/notices.ts'
import { atRound, type Event } from '../core/protocol.ts'
import { t, en, copy } from './ui'
import { origin } from './client'
const emit = defineEmits<{ shared: [] }>()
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
const dialog = ref<InstanceType<typeof PaperDialog>>()
const failed = ref(false)
const title = computed(() =>
  pin.value
    ? t('开奖前置顶公示', 'Pin before the draw')
    : t('分享活动', 'Share draw'),
)
function show() {
  failed.value = false
  dialog.value?.open()
}
async function copyText(value: string) {
  failed.value = !(await copy(value))
  if (!failed.value) {
    dialog.value?.close()
    if (!localOnly) emit('shared')
  }
}
async function copyPin() {
  if (!pin.value) return
  if (localOnly) return show()
  if (!(await copy(text.value))) {
    failed.value = true
    dialog.value?.open()
  } else emit('shared')
}
defineExpose({ copyPin })
</script>
<template>
  <button class="text share" aria-haspopup="dialog" @click="show">
    <Pin v-if="pin" /><Share2 v-else />{{
      pin ? t('置顶公示', 'Pin comment') : title
    }}
  </button>
  <PaperDialog ref="dialog" class="announcements" :aria-label="title">
    <h2>{{ title }}</h2>
    <p v-if="pin">
      {{
        event.rules.filters?.followMode
          ? t(
              '建议将名单哈希和开奖轮次置顶到原帖评论区。排名生成后，请回到管理页核验关注。',
              'Pin the list hash and round on the post. Return to check follows once candidates are ranked.',
            )
          : t(
              '建议将名单哈希和开奖轮次置顶到原帖评论区，方便观众提前核对。不发布也会自动开奖。',
              'Pin the list hash and round on the original post so viewers can check them in advance. The draw runs with or without a comment.',
            )
      }}
    </p>
    <pre>{{ text }}</pre>
    <p v-if="localOnly" class="local">
      {{
        t(
          '这是本机链接，其他人无法打开。请用公网地址打开活动后再分享。',
          'Only this device can open the link. Open the draw at a public address before sharing.',
        )
      }}
    </p>
    <p v-if="failed" role="alert">
      {{ t('请手动选取并复制。', 'Select and copy manually.') }}
    </p>
    <div class="line">
      <button class="primary" @click="copyText(text)">
        <Copy />{{
          pin
            ? t('复制置顶评论', 'Copy pinned comment')
            : t('复制分享文案', 'Copy share text')
        }}
      </button>
      <button class="text" @click="copyText(drawURL(event, origin))">
        <Link />{{ t('仅复制链接', 'Copy link only') }}
      </button>
    </div>
  </PaperDialog>
</template>
<style scoped>
.share {
  min-height: 44px;
}
h2 {
  padding-right: 40px;
  margin-bottom: 14px;
}
pre {
  font: inherit;
  font-size: 14px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: all;
  line-height: 1.75;
  background: var(--minor);
  padding: 16px;
  border-radius: 12px;
}
.local,
[role='alert'] {
  color: var(--warn);
}
.line {
  margin-top: 20px;
  gap: 8px 20px;
}
.line .text {
  min-height: 44px;
}
</style>
