<script setup lang="ts">
import { ref, computed } from 'vue'
import { reactionsOnly } from '../core/filters'
import RuleSummary from './RuleSummary.vue'
import { timingLabel } from './drawTiming'
import PrizeSummary from './PrizeSummary.vue'
import ChangeHistory from './ChangeHistory.vue'
import { prizeTitle, prizeSummary } from './prizes'
import Compare from './Compare.vue'
import {
  CheckCircle2,
  Download,
  TriangleAlert,
  Trophy,
  Search,
  ClipboardCopy,
} from 'lucide-vue-next'
import { passedFollow, prizeGroups, type Event } from '../core/protocol.ts'
import { t, time, copy } from './ui'
import { exportFile } from './client'
const props = defineProps<{
  event: Event
  pinned?: boolean
  managing?: boolean
  detail?: boolean
}>()
const q = ref('')
const review = computed(() => props.event.result?.review)
const shown = ref(20)
const decisions = computed(
  () => new Map(review.value?.checks.map((item) => [item.uid, item])),
)
const history = computed(() => {
  const rows = []
  let passed = 0
  const { count, reserves } = props.event.rules
  for (const [i, uid] of (review.value?.order ?? []).entries()) {
    if (passed >= count + reserves) break
    const item = decisions.value.get(uid)
    if (!item) break
    const place = passedFollow(item) ? ++passed : 0
    rows.push({ ...item, rank: i + 1, place })
  }
  return rows
})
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
  if (review.value) {
    const candidate = review.value.order.indexOf(uid) + 1
    const decision = decisions.value.get(uid)
    const prefix = t('随机排名 #', 'Random rank #') + candidate + ' · '
    if (decision?.late)
      return prefix + t('截止后关注，已跳过', 'Skipped, followed after closing')
    if (decision && !decision.following)
      return (
        prefix +
        t('主办方报告未关注，已跳过', 'Skipped, reported as not following')
      )
    if (review.value.next)
      return (
        prefix +
        (decision
          ? t('已通过，等待核验结束', 'Passed, awaiting completion')
          : t('尚未核验', 'Not checked yet'))
      )
    if (!decision)
      return (
        prefix + t('名额已满，未核验', 'All places filled before this rank')
      )
  }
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
        review
          ? t(
              '已复算随机排名和递补顺序',
              'Random order and substitutions verified',
            )
          : t(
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
      <p class="muted">{{ timingLabel(event.rules) }}</p>
      <PrizeSummary :rules="event.rules" />
      <ChangeHistory :event="event" />
      <RuleSummary :rules="event.rules" />
    </template>
    <slot name="notice" />
    <section v-if="review" class="review">
      <h3>
        {{
          review.next
            ? t('等待主办方核验关注', 'Awaiting host follow checks')
            : t('关注核验已结束', 'Follow checks complete')
        }}
      </h3>
      <p role="status">
        {{
          t('已核验 ', 'Checked ') +
          review.checks.length +
          t(' 人 · 通过 ', ' UIDs · Qualified ') +
          event.result.ranking.length +
          ' / ' +
          (event.rules.count + event.rules.reserves)
        }}
      </p>
      <small v-if="review.next"
        >{{ t('下一位 ', 'Next ') }}#{{ history.length + 1 }} · UID
        {{ review.next }}</small
      >
      <small
        v-else-if="
          event.result.ranking.length < event.rules.count + event.rules.reserves
        "
      >
        {{
          t(
            '已核验全部候选人，其余名额空缺。',
            'All candidates checked. Remaining places are unfilled.',
          )
        }}
      </small>
      <p class="muted">
        {{
          t(
            '核验结论由主办方报告。公开证明可复算递补顺序，无法独立验证关注关系或关注时间。',
            'The host reports the checks. The proof verifies substitutions but cannot establish whether or when someone followed.',
          )
        }}
      </p>
      <details v-if="history.length">
        <summary>
          {{ t('查看核验与递补记录', 'View checks and substitutions') }}
        </summary>
        <div
          v-for="row in history.slice(0, shown)"
          :key="row.rank"
          class="record"
        >
          <b>#{{ row.rank }} · UID {{ row.uid }}</b>
          <span>{{
            row.late
              ? t('截止后关注，跳过', 'Followed after closing, skipped')
              : !row.following
                ? t('未关注，跳过', 'Not following, skipped')
                : row.place <= event.rules.count
                  ? t('通过 · 名额 #', 'Passed · Place #') + row.place
                  : t('通过 · 候补 #', 'Passed · Reserve #') +
                    (row.place - event.rules.count)
          }}</span>
          <small>{{ t('记录于 ', 'Recorded ') }}{{ time(row.at) }}</small>
        </div>
        <button v-if="shown < history.length" class="text" @click="shown += 50">
          {{ t('显示更多', 'Show more') }}
        </button>
      </details>
    </section>
    <template v-if="!review?.next">
      <div class="line spread">
        <h2><Trophy />{{ t('中奖名单', 'Winners') }}</h2>
        <button
          class="text"
          v-if="event.result.ranking.length"
          @click="
            copy(event.result.ranking.slice(0, event.rules.count).join('\n'))
          "
        >
          <ClipboardCopy />{{ t('复制 UID', 'Copy UIDs') }}
        </button>
      </div>
      <p v-if="!event.result.ranking.length">
        {{ t('无人符合关注条件。', 'No candidates passed the follow check.') }}
      </p>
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
    </template>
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
<style scoped>
.review {
  background: var(--wash);
  padding: 16px;
  border-radius: 12px;
  margin: 18px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.review p {
  margin: 8px 0;
}
.record {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 10px 0;
  border-top: 1px solid var(--border);
}
</style>
