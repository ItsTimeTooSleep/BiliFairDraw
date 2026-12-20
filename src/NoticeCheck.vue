<script setup lang="ts">
import { computed, ref } from 'vue'
import { compareNotice, type NoticeKind } from '../core/notices.ts'
import type { Event } from '../core/protocol.ts'
import { t } from './ui'
const { event } = defineProps<{ event: Event }>()
const values = ref({ post: '', comment: '' })
const fields = computed<NoticeKind[]>(() =>
  event.snapshot ? ['post', 'comment'] : ['post'],
)
const results = computed(() =>
  fields.value.map((kind) => ({
    kind,
    status: compareNotice(event, kind, values.value[kind]),
  })),
)
const labels = computed(() => ({
  full: t('公示内容一致', 'Notice matches'),
  earlier: t(
    '匹配变更前的规则，请查看变更记录',
    'Earlier rules match. Check the updates.',
  ),
  hash: t('仅哈希一致', 'Hash matches only'),
  empty: t('尚未核对', 'Not compared'),
  pending: t('等待冻结', 'Awaiting freeze'),
  mismatch: t('不一致，请检查文案或哈希', 'Mismatch. Check text or hash'),
}))
</script>
<template>
  <details class="notice-check">
    <summary>{{ t('核对 B 站公示', 'Check Bilibili notices') }}</summary>
    <p class="muted">
      {{
        t(
          '可粘贴活动链接、置顶评论或对应的 64 位哈希。这里只比对内容，作者、域名和发布时间需另行确认。',
          'Paste a draw URL, pinned comment or matching hash. Check the author, domain and posting times separately.',
        )
      }}
    </p>
    <label v-for="{ kind, status } in results" :key="kind">
      <span class="line spread"
        >{{
          kind === 'post'
            ? t('活动链接 · 规则', 'Draw link · Rules')
            : t('置顶评论 · 名单', 'Pinned comment · List')
        }}<small :class="status" aria-live="polite">{{
          labels[status]
        }}</small></span
      >
      <textarea
        :data-kind="kind"
        v-model="values[kind]"
        rows="2"
        maxlength="4096"
        spellcheck="false"
        :placeholder="
          kind === 'post'
            ? t('活动链接或规则哈希', 'Draw URL or rules hash')
            : t('置顶评论或名单哈希', 'Comment or list hash')
        "
      ></textarea>
    </label>
    <p v-if="results.some((r) => r.status === 'mismatch')" class="warning">
      {{
        t(
          '公示核对未通过。即使排名复算一致，也请先核实差异。',
          'The notice check failed. Investigate the discrepancy even if the ranking matches.',
        )
      }}
    </p>
  </details>
</template>
