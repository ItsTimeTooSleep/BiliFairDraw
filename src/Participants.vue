<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { Search, Download, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { type Entry, type Event as Draw } from '../core/protocol.ts'
import { pageSize, type Profile, reactionsOnly } from '../core/filters.ts'
import type { PreviewProfile } from '../core/profiles.ts'
import { request, exportFile } from './client'
import { loadProfiles } from './profiles'
import { t } from './ui'
import { entryStatus } from './entryStatus'
import Participant from './Participant.vue'
const props = defineProps<{
  event: Draw
  entries: Entry[]
  preview: PreviewProfile[]
}>()
const publicId = computed(() => (props.event.snapshot ? props.event.id : ''))
const local = computed(() => new Map(props.preview.map((row) => [row.id, row])))
const q = ref(''),
  offset = ref(0),
  retry = ref(0)
const comments = computed(() => !reactionsOnly(props.event.rules.filters))
const label = computed(() =>
  comments.value
    ? t('搜索 UID、昵称或评论', 'Search UID, name or comment')
    : t('搜索 UID 或昵称', 'Search UID or name'),
)
const matches = shallowRef<Entry[]>([])
const page = computed(() =>
  matches.value.slice(offset.value, offset.value + pageSize),
)
const direction = ref(0)
function turnPage(step: -1 | 1) {
  direction.value = step
  offset.value += step * pageSize
}
const remote = shallowRef(new Map<string, Profile>())
const searching = ref(false),
  searchFailed = ref(false),
  loadFailed = ref(false)
const term = computed(() => q.value.trim().toLowerCase())
// Polling the same frozen list must not reset pagination or scroll.
watch(
  [term, () => props.event.snapshot?.hash ?? props.entries, publicId, retry],
  ([query, , id], _, cleanup) => {
    const entries = props.entries
    let stale = false
    direction.value = 0
    offset.value = 0
    searchFailed.value = false
    searching.value = false
    const filter = (ids: Set<string>) =>
      entries.filter((row) => row.uid.includes(query) || ids.has(row.id))
    if (!query) {
      matches.value = entries
      return
    }
    if (!id) {
      matches.value = filter(
        new Set(
          props.preview
            .filter(
              (p) =>
                p.name?.toLowerCase().includes(query) ||
                p.text?.toLowerCase().includes(query),
            )
            .map((p) => p.id),
        ),
      )
      return
    }
    searching.value = true
    matches.value = []
    const timer = setTimeout(async () => {
      try {
        const result = await request<{ matches: string[] }>(
          'events/' + id + '/profiles',
          { query },
        )
        if (!stale) matches.value = filter(new Set(result.matches))
      } catch {
        if (!stale) {
          searchFailed.value = true
          matches.value = filter(new Set())
        }
      } finally {
        if (!stale) searching.value = false
      }
    }, 220)
    cleanup(() => {
      stale = true
      clearTimeout(timer)
    })
  },
  { immediate: true },
)
const status = computed(() => {
  if (!props.event.result || !term.value || !matches.value.length) return ''
  const uid =
    matches.value.find((row) => row.uid === term.value)?.uid ??
    (matches.value.length === 1 ? matches.value[0].uid : undefined)
  return uid ? 'UID ' + uid + ' · ' + entryStatus(props.event, uid) : ''
})
const records = ref<HTMLElement>()
watch(
  [page, publicId, retry],
  async ([rows, id], _, cleanup) => {
    let stale = false
    cleanup(() => {
      stale = true
    })
    if (records.value) records.value.scrollTop = 0
    loadFailed.value = false
    remote.value = new Map()
    if (!id || !rows.length) return
    try {
      const result = await loadProfiles(id, rows)
      if (!stale) remote.value = result
    } catch {
      if (!stale) loadFailed.value = true
    }
  },
  { immediate: true },
)
</script>
<template>
  <div class="line tools-list">
    <div class="input">
      <Search /><input
        v-model="q"
        type="text"
        maxlength="120"
        :aria-label="label"
        :placeholder="label"
      />
    </div>
    <button
      class="text"
      v-if="!publicId"
      @click="exportFile('entries', entries)"
    >
      <Download />{{ t('导出预览名单', 'Export preview') }}
    </button>
  </div>
  <p class="match-status" role="status" v-if="status">{{ status }}</p>
  <div class="records" ref="records">
    <div
      :key="offset"
      :class="{ turning: direction }"
      :style="{ '--step': direction }"
    >
      <Participant
        v-for="row in page"
        :key="row.id"
        :entry="row"
        :profile="(publicId ? remote : local).get(row.id)"
        :comments="comments"
        :source="event.rules.source"
      />
    </div>
  </div>
  <p v-if="searchFailed || loadFailed" role="status" class="muted">
    {{
      t(
        '展示资料暂时不可用，仍可按 UID 查询。',
        'Profiles are unavailable. You can still search by UID.',
      )
    }}
    <button class="text" @click="retry++">{{ t('重试', 'Retry') }}</button>
  </p>
  <p v-else-if="searching" class="muted" role="status">
    {{ t('搜索中…', 'Searching…') }}
  </p>
  <p v-else-if="!matches.length" role="status">
    {{ t('没有匹配记录', 'No matches') }}
  </p>
  <div class="line spread pages" v-if="matches.length > pageSize">
    <button class="text" :disabled="!offset" @click="turnPage(-1)">
      <ChevronLeft />{{ t('上一页', 'Previous') }}
    </button>
    <span class="muted"
      >{{ offset + 1 }}–{{ offset + page.length }} / {{ matches.length }}</span
    >
    <button
      class="text"
      :disabled="offset + pageSize >= matches.length"
      @click="turnPage(1)"
    >
      {{ t('下一页', 'Next') }}<ChevronRight />
    </button>
  </div>
</template>
<style scoped>
.tools-list {
  margin: 17px 0 4px;
}
.tools-list .input {
  flex: 1 1 160px;
  min-width: 0;
  margin: 0;
}
.match-status {
  color: var(--a);
  font-size: 14px;
  overflow-wrap: anywhere;
  font-weight: 600;
  margin: 12px 0 4px;
}
.records {
  max-height: min(60vh, 540px);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px;
}
.turning {
  animation: turn 0.24s ease-out;
}
@keyframes turn {
  from {
    opacity: 0;
    transform: translateX(calc(var(--step) * 16px));
  }
}
.pages {
  border-top: 1px solid var(--border);
  gap: 4px;
}
.text {
  min-height: 44px;
}
</style>
