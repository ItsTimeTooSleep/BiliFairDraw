<script lang="ts">
import { ref } from 'vue'
// Keep the filter selection when coming back from an event, but refresh results.
const q = ref(''),
  onlyMine = ref(false)
</script>
<script setup lang="ts">
import { useRoute } from 'vue-router'
import { computed, onMounted } from 'vue'
import {
  UserRoundCheck,
  Gift,
  Layers,
  ChevronRight,
  Search,
  RefreshCw,
  Plus,
} from 'lucide-vue-next'
import { t, time, error } from './ui'
import { request } from './client'
import { type Event, now, atRound } from '../core/protocol.ts'
import { drawLocation, ownsDraw } from './drawLinks'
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
const filtered = computed(() =>
  events.value.filter(
    (x) =>
      (!onlyMine.value || ownsDraw(x.id)) &&
      (x.id + x.rules.title + x.rules.source)
        .toLowerCase()
        .includes(q.value.trim().toLowerCase()),
  ),
)
async function load(more = false) {
  loading.value = true
  failed.value = false
  try {
    const query = new URLSearchParams()
    if (source) query.set('source', source)
    if (more && next.value) query.set('before', String(next.value))
    const page = await request<Summary[]>(
      'events' + (query.size ? '?' + query : ''),
    )
    events.value = more ? [...events.value, ...page] : page
    next.value = page.length === 50 ? page.at(-1)?.cursor : undefined
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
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
        @click="load()"
      >
        <RefreshCw />
      </button>
      <RouterLink class="primary" to="/create"
        ><Plus />{{ t('发起抽奖', 'Create') }}</RouterLink
      >
    </div>
    <div class="empty" v-if="loading || failed || !filtered.length">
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
      }}<button v-if="failed" class="text" @click="load()">
        {{ t('重新加载', 'Retry') }}
      </button>
    </div>
    <RouterLink
      v-else
      v-for="e of filtered"
      :key="e.id"
      class="row event"
      :to="drawLocation(e, ownsDraw(e.id))"
      ><div class="symbol"><Gift /></div>
      <div class="grow">
        <div class="event-name">
          <b>{{ e.rules.title }}</b><span class="mine" v-if="ownsDraw(e.id)"
            ><UserRoundCheck :size="14" />{{ t('我发起的', 'My draw') }}</span
          >
        </div>
        <small
          >{{
            e.rules.collection
              ? t('服务器采集', 'Server collection')
              : t('主办方提交', 'Host submission')
          }}
          · {{ prizeSummary(e.rules) }} ·
          {{ e.round ? t('开奖', 'Draw') : t('参与截止', 'Entries close') }}
          {{ time(e.round ? atRound(e.round) : e.rules.cutoff) }}</small
        >
      </div>
      <DrawStatus
        compact
        :rules="e.rules"
        :current="now()"
        :reviewing="e.reviewing"
        :drawn="e.done"
        :expired="e.expired"
        :frozen="!!e.size" /><ChevronRight
    /></RouterLink>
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

@media (max-width: 570px) {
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
