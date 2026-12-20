<script setup lang="ts">
import { ref, computed, shallowRef, watch } from 'vue'
import Participant from './Participant.vue'
import { drawURL } from '../core/notices.ts'
import { loadProfiles } from './profiles'
import { reactionsOnly, type Profile } from '../core/filters.ts'
import RuleSummary from './RuleSummary.vue'
import { timingLabel } from './drawTiming'
import PrizeSummary from './PrizeSummary.vue'
import ChangeHistory from './ChangeHistory.vue'
import { prizeTitle, prizeSummary } from './prizes'
import Compare from './Compare.vue'
import {
  CheckCircle2,
  Download,
  Trophy,
  Search,
  ClipboardCopy,
  AtSign,
  Megaphone,
} from 'lucide-vue-next'
import {
  passedFollow,
  prizeGroups,
  winningEntries,
  type Event,
} from '../core/protocol.ts'
import { t, time, copy } from './ui'
import { exportFile, origin } from './client'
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
const profiles = shallowRef(new Map<string, Profile>())
const missingProfiles = ref(false)
const loadingProfiles = ref(false)
const retry = ref(0)
const tickets = computed(() =>
  review.value?.next ? [] : winningEntries(props.event),
)
const winners = computed(() => tickets.value.slice(0, props.event.rules.count))
const reserves = computed(() => tickets.value.slice(props.event.rules.count))
const evidence = ref(false)
const showReserves = ref(false)
watch(
  [tickets, retry],
  async ([rows], _, cleanup) => {
    let stale = false
    cleanup(() => {
      stale = true
    })
    profiles.value = new Map()
    missingProfiles.value = false
    loadingProfiles.value = !!(props.detail && rows.length)
    if (!loadingProfiles.value) return
    try {
      const data = await loadProfiles(props.event.id, rows)
      if (!stale) profiles.value = data
    } catch {
      if (!stale) missingProfiles.value = true
    } finally {
      if (!stale) loadingProfiles.value = false
    }
  },
  { immediate: true },
)
const mentions = computed(() => {
  const names = new Map<string, string>()
  for (const row of winners.value) {
    const name = profiles.value.get(row.id)?.name
    if (!name) return ''
    names.set(row.uid, '@' + name)
  }
  return [...names.values()].join(' ')
})
function announcement() {
  const lines = [t('开奖啦！', 'Results for ') + props.event.rules.title]
  let i = 0
  for (const [index, p] of prizeGroups(props.event.rules).entries()) {
    const people = winners.value.slice(i, i + p.count).map((row) => {
      const name = profiles.value.get(row.id)?.name
      return name ? '@' + name : 'UID ' + row.uid
    })
    i += p.count
    if (people.length)
      lines.push(prizeTitle(p, index) + t('：', ': ') + people.join(' '))
  }
  return [
    ...lines,
    t(
      '恭喜以上中奖者，请联系我领取奖品。',
      'Congratulations! Please contact me to claim your prize.',
    ),
    t('开奖结果与核验 ', 'Results and verification ') +
      drawURL(props.event, origin),
  ].join('\n')
}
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
    <div class="line heading">
      <h2 v-if="!review?.next"><Trophy />{{ t('中奖名单', 'Winners') }}</h2>
      <button
        class="verified"
        :aria-expanded="evidence"
        @click="evidence = !evidence"
      >
        <CheckCircle2 :size="16" />{{
          review?.next
            ? t('排名已验证', 'Ranking verified')
            : t('已验证', 'Verified')
        }}
      </button>
    </div>
    <div v-if="evidence" class="muted verification">
      {{
        review
          ? t(
              '已复算随机排名和递补顺序',
              'Random order and substitutions verified',
            )
          : t(
              '本机已验证签名、名单哈希和中奖排名',
              'Signature, list hash and ranking verified on this device',
            )
      }}<br />
      {{ t('FreeTSA 时间戳已验证', 'FreeTSA timestamp verified') }} ·
      {{ time(event.snapshot.at) }}
      <div v-if="detail">
        {{
          t(
            '昵称、头像、等级和评论由主办方提供，不参与结果验证。',
            'Names, avatars, levels and comments are supplied by the host and are outside the proof.',
          )
        }}
      </div>
    </div>
    <p class="muted" v-if="pinned">
      {{ t('与导入的早期快照相符。', 'Matches your earlier snapshot.') }}
    </p>
    <template v-if="!detail">
      <p class="muted">{{ timingLabel(event.rules) }}</p>
      <PrizeSummary :rules="event.rules" />
      <ChangeHistory :event="event" />
      <RuleSummary :rules="event.rules" />
    </template>
    <slot name="notice" />
    <template v-if="!review?.next">
      <div class="line batch" v-if="winners.length">
        <button v-if="mentions" class="text" @click="copy(mentions + ' ')">
          <AtSign />{{ t('复制全部 @', 'Copy mentions') }}
        </button>
        <button
          v-if="detail"
          :disabled="loadingProfiles"
          class="text"
          @click="copy(announcement())"
        >
          <Megaphone />{{ t('复制开奖公告', 'Copy announcement') }}
        </button>
        <button
          class="text"
          @click="copy(winners.map((row) => row.uid).join('\n'))"
        >
          <ClipboardCopy />{{ t('复制全部 UID', 'Copy UIDs') }}
        </button>
      </div>
      <p v-if="missingProfiles" class="muted">
        {{ t('暂时无法加载中奖者资料。', 'Winner profiles unavailable.') }}
        <button class="text" @click="retry++">{{ t('重试', 'Retry') }}</button>
      </p>
      <p v-if="!winners.length">
        {{ t('无人符合关注条件。', 'No candidates passed the follow check.') }}
      </p>
      <div class="winners">
        <Participant
          v-for="(entry, i) in winners"
          :key="entry.id"
          :entry="entry"
          :profile="profiles.get(entry.id)"
          :source="event.rules.source"
          :comments="!reactionsOnly(event.rules.filters)"
          :award="'#' + (i + 1) + award(i)"
          :style="{ '--delay': Math.min(i, 8) * 45 + 'ms' }"
        />
      </div>
      <details
        v-if="reserves.length"
        class="reserves"
        @toggle="showReserves = ($event.target as HTMLDetailsElement).open"
      >
        <summary>
          {{ t('候补名单', 'Reserves') }} · {{ reserves.length }}
        </summary>
        <div class="winners" v-if="showReserves">
          <Participant
            v-for="(entry, i) in reserves"
            :key="entry.id"
            reserve
            :entry="entry"
            :profile="profiles.get(entry.id)"
            :source="event.rules.source"
            :comments="!reactionsOnly(event.rules.filters)"
            :award="t('候补 ', 'Reserve ') + (i + 1)"
          />
        </div>
      </details>
    </template>
    <section v-if="review" class="review" :class="{ finished: !review.next }">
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
      <details v-if="history.length">
        <summary>
          {{ t('查看核验与递补记录', 'View checks and substitutions') }}
        </summary>
        <p class="muted">
          {{
            t(
              '核验结论由主办方报告。公开证明可复算递补顺序，无法独立验证关注关系或关注时间。',
              'The host reports the checks. The proof verifies substitutions but cannot establish whether or when someone followed.',
            )
          }}
        </p>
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
      <Download />{{
        review?.next
          ? t('导出当前证明', 'Export current proof')
          : t('导出开奖证明', 'Export draw proof')
      }}
    </button>
  </div>
</template>
<style scoped>
.result .heading {
  margin-top: 0;
  gap: 12px;
}
.verified {
  color: var(--ok);
  font-size: 13px;
  font-weight: 650;
  gap: 5px;
  min-height: 32px;
}
.verified:hover {
  color: var(--ok);
  text-decoration: underline;
}
.verification {
  border-left: 2px solid var(--ok);
  padding-left: 12px;
}
.batch {
  gap: 2px 20px;
}
.batch .text {
  min-height: 34px;
}
.winners {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  max-height: min(70vh, 690px);
  overflow: auto;
  padding: 4px;
}
.reserves summary {
  font-weight: 600;
  font-size: 14px;
  padding: 8px 0;
}

.review {
  background: var(--wash);
  padding: 16px;
  border-radius: 12px;
  margin: 18px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.review.finished {
  color: var(--muted);
  font-size: 13px;
  padding: 12px 0;
  border-block: 1px solid var(--border);
  background: none;
  border-radius: 0;
}
.finished h3,
.finished p[role='status'] {
  display: inline;
  font-size: inherit;
  margin: 0 10px 0 0;
  line-height: 1.9;
}
.finished summary {
  padding-top: 6px;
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
