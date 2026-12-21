<script lang="ts">
import { ref } from 'vue'
// Keep the filter selection when coming back from an event, but refresh results.
const q = ref(''),
  onlyMine = ref(false)
</script>
<script setup lang="ts">
import { useRoute } from 'vue-router'
import { watch, onMounted, onUnmounted } from 'vue'
import { recoverRegistration } from './registration'
import {
  UserRoundCheck,
  Gift,
  Layers,
  ChevronRight,
  ExternalLink,
  Search,
  RefreshCw,
  Plus,
} from 'lucide-vue-next'
import { t, time, error } from './ui'
import { request } from './client'
import { type Event, now, atRound } from '../core/protocol.ts'
import { drawLocation, ownsDraw, sourceURL } from './drawLinks'
import { prizeSummary } from './prizes'
import DrawStatus from './DrawStatus.vue'
const source = String(useRoute().query.source ?? '')
if (source) {
  q.value = ''
  onlyMine.value = false
}
const next = ref<number>()
type Summary = Event & {
  cursor?: number
  expired?: boolean
  size?: number
  done: boolean
  reviewing?: boolean
}
const events = ref<Summary[]>([]),
  loading = ref(false),
  failed = ref(false)
let generation = 0
let timer: ReturnType<typeof setTimeout>
let mine: Summary[] | undefined
async function owned(version: number) {
  // Use public IDs individually. Never send a list of owners or their keys to search.
  const keys = Object.keys(localStorage)
  const rows: Summary[] = []
  for (const key of keys.filter((k) => /^pending\.[a-f0-9]{64}$/.test(k))) {
    if (version !== generation) return []
    await recoverRegistration(key.slice(8))
  }
  const ids = Object.keys(localStorage)
    .filter((k) => /^owner\.[a-f0-9]{64}$/.test(k))
    .map((k) => k.slice(6))
  for (let i = 0; i < ids.length; i += 4) {
    if (version !== generation) return []
    const pages = await Promise.all(
      ids.slice(i, i + 4).map((id) => request<Summary[]>('events?id=' + id)),
    )
    rows.push(...pages.flat().filter((row) => ownsDraw(row.id)))
  }
  return rows.sort((a, b) => (b.cursor ?? 0) - (a.cursor ?? 0))
}
async function load(more = false, refresh = false) {
  clearTimeout(timer)
  const version = ++generation
  loading.value = true
  failed.value = false
  const term = q.value.trim().toLowerCase()
  try {
    let page: Summary[]
    if (onlyMine.value) {
      const rows = (!refresh && mine) || (await owned(version))
      if (version !== generation) return
      mine = rows
      page = rows.filter(
        (x) =>
          (!source || source === x.rules.source) &&
          [x.id, x.rules.title, x.rules.source].some((s) =>
            s.toLowerCase().includes(term),
          ),
      )
    } else {
      const query = new URLSearchParams()
      if (source) query.set('source', source)
      if (term) query.set('q', term)
      if (more && next.value) query.set('before', String(next.value))
      page = await request<Summary[]>(
        'events' + (query.size ? '?' + query : ''),
      )
    }
    if (version !== generation) return
    events.value = more ? [...events.value, ...page] : page
    next.value =
      !onlyMine.value && page.length === 50 ? page.at(-1)?.cursor : undefined
  } catch {
    if (version === generation) failed.value = true
  } finally {
    if (version === generation) loading.value = false
  }
}
watch([q, onlyMine], () => {
  generation++
  clearTimeout(timer)
  loading.value = true
  next.value = undefined
  timer = setTimeout(() => void load(), 220)
})
onMounted(() => void load())
onUnmounted(() => {
  generation++
  clearTimeout(timer)
})
</script>
<template>
  <section class="panel body">
    <div class="line" v-if="source">
      {{ t('同一原帖', 'Same post') }} · {{ source }}
      <RouterLink to="/draws" class="text">{{
        t('全部活动', 'All draws')
      }}</RouterLink>
    </div>
    <div class="line spread filters-bar">
      <div class="input search">
        <Search /><input
          v-model="q"
          maxlength="120"
          type="search"
          :aria-label="t('搜索活动', 'Search draws')"
          :placeholder="
            t('搜索活动名称、BV 号或活动 ID', 'Search title, BV or draw ID')
          "
        />
      </div>
      <label class="check"
        ><input type="checkbox" v-model="onlyMine" />{{
          t('我发起的', 'Mine')
        }}</label
      >
      <button
        class="icon"
        :disabled="loading"
        :title="t('刷新', 'Refresh')"
        @click="load(false, true)"
      >
        <RefreshCw />
      </button>
      <RouterLink class="primary" to="/create"
        ><Plus />{{ t('发起抽奖', 'Create') }}</RouterLink
      >
    </div>
    <div class="empty" v-if="loading || failed || !events.length">
      <svg
        v-if="!loading && !failed"
        class="doodle"
        viewBox="-100 -65 200 130"
        style="width: 148px"
        aria-hidden="true"
      >
        <use href="#stub" transform="translate(-7 4) rotate(-12)" />
        <use href="#chick" transform="translate(43 24) rotate(12) scale(.8)" />
        <use href="#spark" transform="translate(-79 -31) scale(.55)" /></svg
      ><Layers v-else :size="38" />{{
        loading
          ? t('加载中…', 'Loading…')
          : failed
            ? error(null)
            : t('暂无匹配的活动', 'No matching draws')
      }}<button v-if="failed" class="text" @click="load(false, true)">
        {{ t('重新加载', 'Retry') }}
      </button>
    </div>
    <div v-else v-for="e of events" :key="e.id" class="row event">
      <div class="symbol"><Gift /></div>
      <div class="event-name">
        <RouterLink class="event-title" :to="drawLocation(e, ownsDraw(e.id))">
          {{ e.rules.title }}
        </RouterLink>
        <span class="mine" v-if="ownsDraw(e.id)">
          <UserRoundCheck :size="14" />{{ t('我发起的', 'My draw') }}
        </span>
      </div>
      <small class="event-meta">
        <a
          class="text entry-link"
          :href="sourceURL(e.rules.source)"
          :title="sourceURL(e.rules.source)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span
            >{{
              e.rules.source.startsWith('BV')
                ? t('视频', 'Video')
                : t('动态', 'Post')
            }}
            {{ e.rules.source }}</span
          >
          <ExternalLink :size="14" aria-hidden="true" />
        </a>
        <span>{{ prizeSummary(e.rules, { showWinners: true }) }}</span>
        <span v-if="e.cancellation"
          >{{ t('取消时间', 'Cancelled on') }}
          {{ time(e.cancellation.at) }}</span
        >
        <span v-else>
          {{ e.round ? t('开奖', 'Draw') : t('参与截止', 'Entries close') }}
          {{ time(e.round ? atRound(e.round) : e.rules.cutoff) }}
        </span>
      </small>
      <DrawStatus
        compact
        :rules="e.rules"
        :current="now()"
        :reviewing="e.reviewing"
        :drawn="e.done"
        :expired="e.expired"
        :cancelled="!!e.cancellation"
        :frozen="!!e.size"
      />
      <ChevronRight class="chevron" />
    </div>
    <button class="text" v-if="next" :disabled="loading" @click="load(true)">
      {{ t('加载更早的活动', 'Load earlier draws') }}
    </button>
  </section>
</template>
<style scoped>
.filters-bar {
  padding-bottom: 22px;
  border-bottom: 2px dashed var(--edge);
}

.event {
  position: relative;
  display: grid;
  grid-template:
    'icon title status arrow' auto
    'icon meta status arrow' auto / auto minmax(0, 1fr) auto auto;
  gap: 4px 12px;
  padding: 21px 10px;
  transition: background-color 0.2s;
}
.event:hover {
  background-color: var(--minor);
}
.event:last-child {
  border-bottom: 0;
}
.symbol {
  grid-area: icon;
}
.event-name {
  grid-area: title;
}
.event-title {
  min-width: 0;
  font-weight: 700;
}
.event a {
  transform: none;
}
/* Keep the whole row clickable without nesting the Bilibili link. */
.event-title::after {
  content: '';
  position: absolute;
  inset: 0;
}
.event-meta {
  grid-area: meta;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 18px;
}
.entry-link {
  position: relative;
  gap: 4px;
}
.entry-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.tag {
  grid-area: status;
}
.chevron {
  grid-area: arrow;
  color: var(--muted);
}
@media (max-width: 570px) {
  .event {
    grid-template:
      'title status' auto
      'meta meta' auto / minmax(0, 1fr) fit-content(45%);
    gap: 8px;
    padding: 16px 0;
  }
  .event-meta {
    gap: 2px 12px;
  }
  .symbol,
  .chevron {
    display: none;
  }
  .filters-bar .primary {
    padding: 0 10px;
    gap: 4px;
    font-size: 13px;
  }
  .filters-bar .check {
    margin-right: auto;
  }
}
</style>
