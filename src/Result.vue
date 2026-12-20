<script setup lang="ts">
import { ref, computed } from 'vue'
import { reactionsOnly } from '../core/filters'
import RuleSummary from './RuleSummary.vue'
import PrizeSummary from './PrizeSummary.vue'
import ChangeHistory from './ChangeHistory.vue'
import { prizeTitle, prizeSummary } from './prizes'
import Compare from './Compare.vue'
import NoticeCheck from './NoticeCheck.vue'
import {
  CheckCircle2,
  Download,
  TriangleAlert,
  Trophy,
  Search,
  ClipboardCopy,
} from 'lucide-vue-next'
import { prizeGroups, type Event } from '../core/protocol.ts'
import { t, time, copy } from './ui'
import { exportFile } from './client'
const props = defineProps<{
  event: Event
  pinned?: boolean
  managing?: boolean
  detail?: boolean
}>()
const q = ref('')
const awards = computed(() => {
  const groups = prizeGroups(props.event.rules)
  if (groups.length === 1 && !groups[0].name) return []
  return groups.flatMap((p, i) =>
    Array<string>(p.count).fill(' · ' + prizeTitle(p, i)),
  )
})
const award = (i: number) => awards.value[i] ?? ''
const status = computed(() => {
  const uid = q.value.trim()
  const { result, rules, snapshot } = props.event
  const entries = snapshot!.entries.filter((x) => x.uid === uid)
  if (!entries.length) return t('未在名单中找到', 'Not listed')
  const ranks = result!.ranking.flatMap((id, i) =>
    id !== uid
      ? []
      : [
          i < rules.count
            ? t('中奖 #', 'Winner #') + (i + 1) + award(i)
            : t('候补 #', 'Reserve #') + (i + 1 - rules.count),
        ],
  )
  const description = ranks.length
    ? ranks.join('、')
    : t('已入选，未中奖', 'Eligible, not selected')
  if (rules.filters?.keep === 'all')
    return t('入选记录 ', 'Entries ') + entries.length + ' · ' + description
  if (reactionsOnly(rules.filters)) return description
  return description + ' · ' + entries[0].id + ' · ' + time(entries[0].time)
})
</script>
<template>
  <div class="result" v-if="event.result && event.snapshot">
    <div class="success">
      <CheckCircle2 />{{
        t(
          '本机已验证签名、名单哈希和中奖排名',
          'Signature, list hash and ranking verified on this device',
        )
      }}
    </div>
    <p class="muted">
      {{ t('FreeTSA 时间戳已验证', 'FreeTSA timestamp verified') }} ·
      {{ time(event.snapshot.at) }}
    </p>
    <div class="muted">
      <TriangleAlert />{{
        pinned
          ? t(
              '与导入的早期快照相符。仍需独立核实发布时间、唯一性和名单完整性。',
              'Matches your snapshot. Check publication time, uniqueness and coverage separately.',
            )
          : t(
              '尚未核实公开时间、提交唯一性和名单完整性。',
              'Publication time, uniqueness and coverage remain unverified.',
            )
      }}
    </div>
    <template v-if="!detail">
      <PrizeSummary :rules="event.rules" />
      <ChangeHistory :event="event" />
      <RuleSummary :rules="event.rules" />
    </template>
    <NoticeCheck v-if="!managing" :event="event" />
    <div class="line spread">
      <h2><Trophy />{{ t('中奖名单', 'Winners') }}</h2>
      <button
        class="text"
        @click="
          copy(event.result.ranking.slice(0, event.rules.count).join('\n'))
        "
      >
        <ClipboardCopy />{{ t('复制 UID', 'Copy UIDs') }}
      </button>
    </div>
    <div class="winners">
      <div
        v-for="(uid, i) in event.result.ranking"
        :key="i"
        :style="{ '--delay': Math.min(i, 10) * 60 + 'ms' }"
        :class="{ reserve: i >= event.rules.count }"
      >
        <span>{{
          i < event.rules.count
            ? '#' + (i + 1)
            : t('候补 ', 'Reserve ') + (i - event.rules.count + 1)
        }}</span>
        UID {{ uid }}{{ award(i) }}
      </div>
    </div>
    <div class="input">
      <Search /><input
        :placeholder="
          t(
            '输入 UID 查询参与和中奖状态',
            'Enter UID to check eligibility and rank',
          )
        "
        v-model="q"
      />
    </div>
    <p v-if="q">{{ status }}</p>
    <Compare v-if="!managing" :event="event" :key="event.id" />
    <details v-if="!detail">
      <summary>{{ t('查看复算依据', 'View evidence') }}</summary>
      <p>
        {{ event.rules.title }} · {{ prizeSummary(event.rules) }} ·
        {{ event.rules.source }}
      </p>
      <small>{{ t('规则哈希', 'Rules') }}</small><code>{{
        event.rulesHash
      }}</code>
      <small
        >{{ t('名单哈希', 'Participants') }} ·
        {{ event.snapshot?.entries.length }} {{ t('条记录', 'entries') }}</small
      ><code>{{ event.snapshot?.hash }}</code>
      <small>drand quicknet #{{ event.round }}</small
      ><code>{{ event.result.beacon.randomness }}</code>
      <small>{{ t('签名', 'Signature') }}</small><code>{{
        event.result.beacon.signature
      }}</code>
    </details>
    <button class="secondary" @click="exportFile('BFD-' + event.id, event)">
      <Download />{{ t('导出证明', 'Export proof') }}
    </button>
  </div>
</template>
