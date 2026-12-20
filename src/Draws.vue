<script lang="ts">
import { ref } from 'vue'
// Keep the filter selection when coming back from an event, but refresh results.
const q = ref(''),
  onlyMine = ref(false)
</script>
<script setup lang="ts">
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
import { confirmAfter } from '../core/protocol'
type Summary = Event & { size?: number; done: boolean; reviewing?: boolean }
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
async function load() {
  loading.value = true
  failed.value = false
  try {
    events.value = await request('events')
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
        @click="load"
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
      }}<button v-if="failed" class="text" @click="load">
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
          >{{ prizeSummary(e.rules) }} ·
          {{ e.round ? t('开奖', 'Draw') : t('参与截止', 'Entries close') }}
          {{ time(e.round ? atRound(e.round) : e.rules.cutoff) }}</small
        >
      </div>
      <span class="tag">{{
        e.reviewing
          ? t('待核验关注', 'Checking follows')
          : e.done
            ? t('已开奖', 'Drawn')
            : e.size
              ? t('已冻结', 'Frozen')
              : confirmAfter(e.rules) > now()
                ? t('确认已延期', 'Confirmation delayed')
                : now() > e.rules.cutoff
                  ? t('待提交', 'Awaiting list')
                  : now() < (e.rules.filters?.start || 0)
                    ? t('未开始', 'Upcoming')
                    : t('进行中', 'Open')
      }}</span><ChevronRight
    /></RouterLink>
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
