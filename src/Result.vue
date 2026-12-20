<script setup lang="ts">
import { ref, computed, shallowRef, watch } from 'vue'
import InfoTip from './InfoTip.vue'
import { entryStatus, awardLabels } from './entryStatus'
import Participant from './Participant.vue'
import { drawURL } from '../core/notices.ts'
import { loadProfiles } from './profiles'
import { winnerCopy } from './winnerCopy'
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
  detail?: boolean
  localNames?: ReadonlyMap<string, string>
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
const awards = computed(() => awardLabels(props.event.rules))
const profiles = shallowRef(new Map<string, Profile>())
const missingProfiles = ref(false)
const loadingProfiles = ref(false)
const retry = ref(0)
const tickets = computed(() =>
  review.value?.next ? [] : winningEntries(props.event),
)
const winners = computed(() => tickets.value.slice(0, props.event.rules.count))
const reserves = computed(() => tickets.value.slice(props.event.rules.count))
const verifiedLabel = computed(() =>
  review.value?.next
    ? t('排名已验证', 'Ranking verified')
    : t('已验证', 'Verified'),
)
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
    if (props.localNames) {
      const data = new Map<string, Profile>()
      for (const { id, uid } of rows) {
        const name = props.localNames.get(id)
        if (name) data.set(id, { id, uid, name })
      }
      profiles.value = data
      loadingProfiles.value = false
      return
    }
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
const formats = computed(() => {
  const text = winnerCopy(winners.value, profiles.value)
  if (!text) return []
  return [
    {
      label: t('复制“名字 UID”', 'Copy “Name UID”'),
      example: t('小明 12345678', 'Alex 12345678'),
      text: text.names,
    },
    {
      label: t('复制“@名字 UID”', 'Copy “@Name UID”'),
      example: t('@小明 12345678', '@Alex 12345678'),
      text: text.mentionsWithUID,
    },
    {
      label: t('复制“@名字 …”', 'Copy “@Name …”'),
      example: t('@小明 @小红 @小刚', '@Alex @Sam @Jo'),
      text: text.mentions,
    },
  ]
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
</script>
<template>
  <div class="result" v-if="event.result && event.snapshot">
    <div class="line heading">
      <h2 v-if="!review?.next"><Trophy />{{ t('中奖名单', 'Winners') }}</h2>
      <InfoTip :label="verifiedLabel">
        <template #trigger
          ><span class="verified"
            ><CheckCircle2 :size="16" />{{ verifiedLabel }}</span
          ></template
        >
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
        <template v-if="detail && !event.rules.collection"
          ><br />
          {{
            t(
              '昵称、头像、等级和评论由主办方提供，不参与结果验证。',
              'Names, avatars, levels and comments are supplied by the host and are outside the proof.',
            )
          }}
        </template>
      </InfoTip>
    </div>
    <p class="muted" v-if="pinned">
      {{ t('与导入的早期快照相符。', 'Matches your earlier snapshot.') }}
    </p>
    <template v-if="!detail">
      <p class="muted">
        {{
          event.rules.collection
            ? t(
                '规则指定服务器采集。离线证明无法独立验证采集来源或完整性。',
                'Rules specify server collection. Offline verification cannot establish origin or completeness.',
              )
            : t('名单来源 · 主办方提交', 'List source · host submission')
        }}
      </p>
      <p class="muted">{{ timingLabel(event.rules) }}</p>
      <PrizeSummary :rules="event.rules" />
      <ChangeHistory :event="event" />
      <RuleSummary :rules="event.rules" />
    </template>
    <slot name="notice" />
    <template v-if="!review?.next">
      <div v-if="winners.length" class="copy-tools">
        <div
          v-if="formats.length"
          class="copy-formats"
          role="group"
          :aria-label="t('中奖名单一键复制', 'Copy winners')"
        >
          <div v-for="item in formats" :key="item.label" class="format">
            <button type="button" @click="copy(item.text)">
              {{ item.label }}
            </button>
            <span>{{ t('示例：', 'Example: ') }}{{ item.example }}</span>
          </div>
        </div>
        <div class="line batch">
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
          :award="'#' + (i + 1) + (awards[i] ?? '')"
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
            ? event.rules.collection
              ? t('等待服务器核验关注', 'Awaiting server follow checks')
              : t('等待主办方核验关注', 'Awaiting host follow checks')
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
            event.rules.collection
              ? t(
                  '关注结论由服务器记录。公开证明可复算递补顺序，无法独立验证关注关系或关注时间。',
                  'The server reports follow decisions. The proof replays substitutions but cannot independently verify follow status or time.',
                )
              : t(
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
    <div v-if="!detail" class="input">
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
    <p v-if="!detail && q.trim()" role="status">
      {{ entryStatus(event, q.trim(), true) }}
    </p>
    <details v-if="!detail">
      <summary>{{ t('查看复算依据', 'View evidence') }}</summary>
      <Compare :event="event" :key="event.id" />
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
  display: inline-flex;
  align-items: center;
  color: var(--ok);
  font-size: 13px;
  font-weight: 650;
  gap: 5px;
  min-height: 32px;
}
.copy-tools {
  container-type: inline-size;
}
.copy-formats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 6px;
}
.format {
  display: grid;
  gap: 5px;
  align-items: center;
  text-align: center;
}
.format button {
  font-weight: 650;
  font-size: 14px;
  line-height: 1.35;
  color: var(--a);
  border: 1px solid var(--edge);
  background: var(--paper);
  border-radius: 10px;
  min-height: 40px;
  padding: 6px;
}
.format button:hover {
  border-color: var(--a);
  background: var(--wash);
}
.format span {
  font-size: 12px;
  color: var(--muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
@container (max-width:480px) {
  .copy-formats {
    grid-template-columns: 1fr;
    gap: 7px;
    margin-bottom: 8px;
  }
  .format {
    grid-template-columns: minmax(126px, 1fr) minmax(0, 1fr);
    text-align: left;
    gap: 12px;
  }
  .format button {
    font-size: 13px;
    min-height: 38px;
  }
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
