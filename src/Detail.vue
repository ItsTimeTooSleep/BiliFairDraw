<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import {
  RefreshCw,
  Download,
  LockKeyhole,
  Upload,
  Search,
  Clock3,
  Gift,
  ExternalLink,
  ChevronLeft,
  Users,
  Eye,
  Link,
} from 'lucide-vue-next'
import { t, time, copy, run, busy, error, toast } from './ui'
import { request, origin, exportFile, parseRecords } from './client'
import {
  type Event as Draw,
  type Entry,
  validate,
  structure,
  verify,
  now,
  atRound,
  check,
  resolveDraw,
  downloadBeacon,
  hash,
  confirmAfter,
  ruleHistory,
} from '../core/protocol.ts'
import { collect, connected } from './bridge'
import { selectComments, requirements, reactionsOnly } from '../core/filters.ts'
import InfoTip from './InfoTip.vue'
import RuleSummary from './RuleSummary.vue'
import PrizeSummary from './PrizeSummary.vue'
import { prizeSummary } from './prizes'
import ChangeHistory from './ChangeHistory.vue'
import AmendDraw from './AmendDraw.vue'
import ExtensionHelp from './ExtensionHelp.vue'
import Result from './Result.vue'
import Compare from './Compare.vue'
import Publications from './Publications.vue'
import NoticeCheck from './NoticeCheck.vue'
import { drawLocation } from './drawLinks'
import { drawURL } from '../core/notices.ts'
const { id, anchor, manage } = defineProps<{
  id: string
  anchor?: string
  manage: boolean
}>()
const installer = ref<InstanceType<typeof ExtensionHelp>>()
const e = shallowRef<Draw>(),
  failure = ref(''),
  invalid = ref(false),
  current = ref(now()),
  q = ref(''),
  limit = ref(30)
const controller = shallowRef<AbortController>(),
  progress = ref(0)
const key = localStorage.getItem('owner.' + id)
const owner = manage ? key : null
const requiredFields = computed(() => requirements(e.value?.rules.filters))
const staged = ref(0),
  draft = shallowRef<Entry[]>([]),
  rawCount = ref(0),
  consent = ref(false)
const list = computed(() => e.value?.snapshot?.entries || draft.value)
const matches = computed(() =>
  list.value.filter((row) => row.uid.includes(q.value.trim())),
)
const open = computed(
  () => e.value && !e.value.snapshot && current.value > e.value.rules.cutoff,
)
const ready = computed(
  () => e.value?.snapshot && current.value >= atRound(e.value.round),
)
const delayed = computed(
  () =>
    !!e.value &&
    !e.value.snapshot &&
    current.value < confirmAfter(e.value.rules),
)
const shortfall = computed(() =>
  e.value && staged.value
    ? Math.max(
        0,
        e.value.rules.count + e.value.rules.reserves - draft.value.length,
      )
    : 0,
)
const canSubmit = computed(
  () =>
    open.value &&
    !delayed.value &&
    !shortfall.value &&
    staged.value > e.value!.rules.cutoff,
)
// The closing second is inclusive. Do not collect a preview during that second.
const closing = computed(
  () =>
    !!e.value &&
    e.value.registered >= e.value.rules.cutoff &&
    current.value <= e.value.rules.cutoff,
)
const countdown = computed(() => {
  const remaining =
    e.value?.round && e.value.snapshot
      ? Math.max(0, atRound(e.value.round) - current.value)
      : 0
  return [Math.floor(remaining / 60), remaining % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
})
const upcoming = computed(
  () => current.value < (e.value?.rules.filters?.start || 0),
)
const status = computed(() =>
  !e.value
    ? ''
    : e.value.result
      ? t('已开奖', 'Drawn')
      : e.value.snapshot
        ? t('名单已冻结', 'Frozen')
        : delayed.value
          ? t('确认已延期', 'Confirmation delayed')
          : closing.value
            ? t('正在截止', 'Closing')
            : current.value <= e.value.rules.cutoff
              ? upcoming.value
                ? t('未开始', 'Upcoming')
                : t('进行中', 'Open')
              : t('等待提交名单', 'Awaiting list'),
)

const source = computed(
  () =>
    (e.value?.rules.source.startsWith('BV')
      ? 'https://www.bilibili.com/video/'
      : 'https://t.bilibili.com/') + e.value?.rules.source,
)
const noComments = computed(() => reactionsOnly(e.value?.rules.filters))
function sample() {
  const rules = e.value!.rules
  const f = rules.filters
  exportFile('BFD-format', [
    {
      uid: '123',
      id: noComments.value ? '123' : '456',
      time: rules.cutoff,
      ...Object.fromEntries(
        requiredFields.value.map((k) => [
          k,
          k === 'text' ? f?.keyword || 'example' : k === 'level' ? 6 : true,
        ]),
      ),
    },
  ])
}
let loading = false
function acceptRules(event: Draw) {
  const stored = localStorage.getItem('rules.' + id)
  const hashes = event.rules.changes
    ? ruleHistory(event).map((v) => v.rulesHash)
    : [event.rulesHash]
  check(
    event.id === id &&
      (anchor === undefined || hashes.includes(anchor)) &&
      (!stored || hashes.includes(stored)) &&
      (!e.value || hashes.includes(e.value.rulesHash)),
    'mismatch',
  )
  // Valid amendments preserve eligibility and cutoff. Keep the preview, but
  // require the host to review the new allocation before submitting it.
  if (e.value && e.value.rulesHash !== event.rulesHash) consent.value = false
  localStorage.setItem('rules.' + id, event.rulesHash)
  e.value = event
  failure.value = ''
}
async function load() {
  if (loading || !id?.match(/^[0-9a-f]{64}$/)) {
    if (!loading) failure.value = error(Error('missing'))
    return
  }
  loading = true
  try {
    const initial = e.value
    const event = await request<Draw>('events/' + id)
    try {
      const base = event.result
        ? structure(await verify(event))
        : await validate(event)
      if (initial !== e.value) return
      const saved = localStorage.getItem('pin.' + id)
      check(!saved || saved === hash(base))
      acceptRules(event)
      if (event.snapshot && !saved)
        localStorage.setItem('pin.' + id, hash(base))
      invalid.value = false
      failure.value = ''
    } catch {
      invalid.value = true
      failure.value = error(Error('mismatch'))
    }
  } catch (ex) {
    failure.value = error(ex)
  } finally {
    loading = false
  }
}
load()
let lastRefresh = now()
const watch = setInterval(() => {
  current.value = now()
  if (
    current.value - lastRefresh >= (ready.value ? 5 : 20) &&
    !e.value?.result &&
    !busy.value &&
    !invalid.value
  ) {
    lastRefresh = current.value
    load()
  }
}, 1000)
onUnmounted(() => {
  clearInterval(watch)
  controller.value?.abort()
})
function clear() {
  staged.value = 0
  q.value = ''
  limit.value = 30
  draft.value = []
  rawCount.value = 0
  consent.value = false
}
function stage(rows: Entry[], count: number, started: number) {
  staged.value = started
  draft.value = rows
  rawCount.value = count
  if (!draft.value.length)
    toast(t('没有符合条件的评论', 'No eligible comments'))
}
async function file(ev: Event) {
  const el = ev.target as HTMLInputElement,
    f = el.files?.[0]
  el.value = ''
  if (!f) return
  clear()
  try {
    check(f.size < 10500000)
    const started = now(),
      rows = parseRecords(await f.text())
    stage(selectComments(rows, e.value!.rules), rows.length, started)
  } catch (err) {
    toast(error((err as Error).message === 'metadata' ? err : Error('records')))
  }
}
async function grab() {
  if (!connected.value) return installer.value?.show()
  if (!e.value || !owner) return
  clear()
  const c = new AbortController(),
    started = now()
  controller.value = c
  progress.value = 0
  try {
    const { count, entries } = await collect(
      e.value,
      c.signal,
      (n) => (progress.value = n),
    )
    if (!c.signal.aborted) stage(entries, count, started)
  } catch (err) {
    if (!c.signal.aborted)
      toast(
        error(
          [
            'metadata',
            'author',
            'emptySource',
            'partial',
            'bridge',
            'occupied',
            'records',
          ].includes((err as Error).message)
            ? err
            : Error('capture'),
        ),
      )
  } finally {
    controller.value = undefined
  }
}
function submit() {
  run(async () => {
    const list = draft.value
    check(list.length >= e.value!.rules.count + e.value!.rules.reserves, 'few')
    const result = await request<Draw>(
      'events/' + id + '/freeze',
      { entries: list, rulesHash: e.value!.rulesHash },
      owner!,
    )
    await validate(result)
    check(
      !result.result &&
        result.id === id &&
        result.registered === e.value!.registered,
      'mismatch',
    )
    check(
      result.rulesHash === e.value!.rulesHash &&
        result.snapshot?.hash === hash(list),
      'mismatch',
    )
    localStorage.setItem('pin.' + id, hash(result))
    e.value = result
    current.value = now()
    clear()
    window.scrollTo({ top: 0 })
  })
}
function compute() {
  run(async () => {
    const original = e.value!
    const b = await downloadBeacon(original.round)
    e.value = await resolveDraw(original, b)
  })
}
</script>
<template>
  <div v-if="failure" class="warning" role="alert">
    {{ failure
    }}<button class="text" @click="load">{{ t('刷新', 'Refresh') }}</button>
  </div>

  <div v-if="e && !invalid" class="detail">
    <div class="line spread crumb">
      <RouterLink class="text" to="/draws"
        ><ChevronLeft />{{ t('活动大厅', 'Draws') }}</RouterLink
      >
      <div class="line">
        <button
          v-if="!owner || e.snapshot"
          class="text"
          @click="copy(drawURL(e, origin))"
        >
          <Link />{{ t('复制活动链接', 'Copy draw link') }}
        </button>
        <RouterLink v-if="key" class="text" :to="drawLocation(e, !owner)"
          ><Eye />{{
            owner
              ? t('查看观众页', 'Audience view')
              : t('返回管理页', 'Manage draw')
          }}</RouterLink
        >
        <button class="icon" :title="t('刷新', 'Refresh')" @click="load">
          <RefreshCw />
        </button>
      </div>
    </div>
    <div class="line headline">
      <h1>{{ e.rules.title }}</h1>
      <span class="tag">{{ status }}</span>
      <InfoTip
        v-if="owner && !e.snapshot"
        :label="t('管理权限', 'Host access')"
        >{{
          t(
            '请在此浏览器完成提交。清除站点数据会失去管理权限。',
            'Submit from this browser. Clearing site data removes host access.',
          )
        }}</InfoTip
      >
    </div>
    <div class="line prize">
      <Gift :size="18" />{{ prizeSummary(e.rules)
      }}<span v-if="e.rules.reserves"
        >· {{ t('候补', 'Reserves') }} {{ e.rules.reserves }}</span
      >
      <a class="text" :href="source" target="_blank" rel="noopener noreferrer"
        >{{ t('打开原帖', 'Original post') }}<ExternalLink
      /></a>
    </div>
    <div class="layout">
      <div class="stack">
        <section
          v-if="e.rules.extraPrizes || e.rules.changes"
          class="panel body updates"
        >
          <PrizeSummary :rules="e.rules" compact />
          <small v-if="anchor && anchor !== e.rulesHash">{{
            t(
              '此链接对应较早的规则，下方列出了全部变更。',
              'This link points to earlier rules. All updates are listed below.',
            )
          }}</small>
          <ChangeHistory :event="e" />
        </section>
        <section v-if="e.result" class="panel body">
          <Result :managing="!!owner" detail :event="e" />
        </section>
        <section class="panel body countdown" v-if="e.snapshot && !e.result">
          <div class="line spread">
            <h2>
              <Clock3 :size="20" />{{
                ready
                  ? t('正在等待开奖结果', 'Waiting for results')
                  : t('距离自动开奖', 'Time until the draw')
              }}
            </h2>
            <strong v-if="!ready" role="timer">{{ countdown }}</strong>
          </div>
          <p>
            {{ t('FreeTSA 时间戳已验证 · ', 'FreeTSA timestamp verified · ')
            }}{{
              t(
                '名单已锁定，建议在开奖前保存快照。',
                'List locked. Save a snapshot before the draw.',
              )
            }}
          </p>
          <button
            class="primary"
            v-if="ready"
            :disabled="busy"
            @click="compute"
          >
            {{ t('获取签名并在本机开奖', 'Fetch beacon and draw locally') }}
          </button>
        </section>
        <section v-if="owner && !e.result" class="panel body">
          <Publications :event="e" :current="current" />
          <AmendDraw
            v-if="!e.snapshot"
            :key="e.rulesHash"
            :event="e"
            :owner="owner"
            @updated="acceptRules"
          />
        </section>
        <section v-if="!owner" class="panel body audience">
          <RuleSummary :rules="e.rules" />
          <a
            v-if="current <= e.rules.cutoff && !upcoming && !closing"
            class="primary"
            :href="source"
            target="_blank"
            rel="noopener noreferrer"
            >{{ t('去 B 站参与', 'Enter on Bilibili') }}<ExternalLink
          /></a>
          <NoticeCheck v-if="!e.result" :event="e" />
          <Compare v-if="e.snapshot && !e.result" :event="e" />
          <p v-else-if="!e.snapshot && open && !delayed" class="muted">
            {{
              t(
                '参与已截止，等待主办方提交名单。',
                'Entries closed. Waiting for the list.',
              )
            }}
          </p>
        </section>
        <section v-if="owner && !e.snapshot" class="panel body collect">
          <h2>
            <Users :size="20" />{{
              open || closing
                ? t('核对参与名单', 'Review participants')
                : t('预览参与名单', 'Preview participants')
            }}<InfoTip :label="t('名单提交说明', 'About submission')">{{
              open || closing
                ? t(
                    '获取名单后，请核对参与记录。确认后名单将公开且无法修改。',
                    'Check the entries before confirming. The confirmed list is public and cannot be changed.',
                  )
                : t(
                    '截止前可以预览。截止后请重新获取并核对，确认冻结后才会公开。',
                    'Preview now and collect again after closing. Only confirmed lists are published.',
                  )
            }}</InfoTip>
          </h2>
          <div class="line tools-collect">
            <button
              class="primary"
              :data-bfd-source="e.rules.source"
              :disabled="busy || closing"
              @click="controller ? controller.abort() : grab()"
            >
              {{
                controller
                  ? t('停止读取', 'Stop') + ' · ' + progress
                  : t('获取参与名单', 'Get participants')
              }}
            </button>
            <ExtensionHelp ref="installer" />
          </div>
          <details>
            <summary>
              {{ t('手动导入名单', 'Import records manually') }}
            </summary>
            <div class="line">
              <label class="secondary upload" v-if="!controller"
                ><Upload />{{ t('导入名单', 'Import list')
                }}<input
                  type="file"
                  accept=".json,.csv"
                  :disabled="busy || closing"
                  @change="file" /></label
              ><button class="text" @click="sample">
                {{ t('格式示例', 'Example JSON') }}
              </button>
            </div>
            <small>{{
              requiredFields.length
                ? t(
                    '此规则需要 JSON 附加字段 ',
                    'Additional JSON fields required ',
                  ) + requiredFields.join(', ')
                : t(
                    'CSV 表头为 uid,id,time，时间使用 Unix 秒。',
                    'CSV header uid,id,time with Unix seconds.',
                  )
            }}</small>
            <small v-if="noComments">{{
              t(
                '纯互动名单的 id 填 UID，time 统一填截止秒，参考格式示例。',
                'Use UID as id and the closing second as time.',
              )
            }}</small>
          </details>
          <p class="totals" v-if="staged">
            {{ t('原始记录', 'Records') }} {{ rawCount }} ·
            {{ t('入选', 'Eligible') }} {{ draft.length }} ·
            {{ t('排除或合并', 'Excluded or merged') }}
            {{ rawCount - draft.length }}
          </p>

          <p v-if="shortfall" class="warning">
            {{
              t(
                `当前名单还差 ${shortfall} 条有效记录才能覆盖中奖和候补名额。`,
                `The list needs ${shortfall} more eligible entries to cover winners and reserves.`,
              )
            }}
          </p>
          <p v-if="delayed" class="muted">
            {{
              t(
                '参与截止时间不变。最早可确认名单的时间为 ',
                'Entries close as planned. Confirm the list from ',
              )
            }}{{ time(confirmAfter(e.rules)) }}
          </p>
          <template v-if="draft.length">
            <button class="text" @click="exportFile('entries', draft)">
              <Download />{{ t('导出预览名单', 'Export preview') }}
            </button>
            <p class="warning" v-if="open && staged <= e.rules.cutoff">
              {{
                t(
                  '这是截止前的预览。请在截止后重新获取名单。',
                  'Reload records after closing before submission.',
                )
              }}
            </p>
            <p class="muted" v-if="canSubmit">
              {{
                t(
                  '确认后将锁定名单，约 10 分钟后自动开奖。仅向 FreeTSA 提交摘要以获取时间戳。',
                  'Confirmation locks the list. Only a digest goes to FreeTSA. The draw runs about 10 minutes after timestamping.',
                )
              }}
            </p>
            <label class="check" v-if="canSubmit"
              ><input type="checkbox" :disabled="busy" v-model="consent" />{{
                t(
                  '已核对名单与漏人情况，确认永久公开并冻结，提交后无法撤回。',
                  'I checked for omissions and agree to publish this list permanently. This cannot be undone.',
                )
              }}</label
            >
            <button
              class="primary"
              v-if="canSubmit"
              :disabled="!consent || busy"
              @click="submit"
            >
              <LockKeyhole />{{
                busy
                  ? t('正在确认名单…', 'Confirming…')
                  : t('确认名单并开始开奖', 'Confirm list and start draw')
              }}
            </button>
          </template>
        </section>
        <section class="panel body participants" v-if="list.length">
          <h2>
            <Users :size="20" />
            {{
              e.snapshot
                ? t('公示名单', 'Public list')
                : t('名单预览', 'List preview')
            }}
            · {{ list.length }}
            {{
              e.rules.filters?.keep === 'all'
                ? t('条', 'entries')
                : t('人', 'people')
            }}
          </h2>
          <div class="input">
            <Search /><input
              v-model="q"
              :placeholder="t('搜索 UID', 'Search UID')"
            />
          </div>
          <div class="records">
            <div class="row">
              <b>UID</b
              ><b v-if="!noComments">{{ t('评论 ID', 'Comment ID') }}</b
              ><b v-if="!noComments">{{ t('发布时间', 'Posted') }}</b>
            </div>
            <div
              class="row"
              v-for="item in matches.slice(0, limit)"
              :key="item.id"
            >
              <span>{{ item.uid }}</span><span v-if="!noComments">{{
                item.id
              }}</span
              ><span v-if="!noComments">{{ time(item.time) }}</span>
            </div>
          </div>
          <p v-if="!matches.length">{{ t('没有匹配记录', 'No matches') }}</p>
          <button
            class="text"
            v-if="matches.length > limit"
            @click="limit += 100"
          >
            {{ t('显示更多', 'More') }}
          </button>
        </section>
      </div>
      <aside class="panel body meta">
        <h2>
          <Clock3 :size="20" />{{ t('活动时间', 'Schedule')
          }}<InfoTip :label="t('时间说明', 'Time information')">{{
            t(
              '以下为本地时间。云端记录仅供参考，请独立保存并核对快照。',
              'Times shown locally. Save and compare snapshots independently.',
            )
          }}</InfoTip>
        </h2>
        <ol>
          <li
            v-for="([label, date], i) in [
              [t('参与截止', 'Entries close'), e.rules.cutoff],
              [
                delayed
                  ? t('最早确认名单', 'Earliest confirmation')
                  : t('确认名单', 'Confirm list'),
                e.snapshot?.at ?? (delayed ? confirmAfter(e.rules) : undefined),
              ],
              [
                t('自动开奖', 'Automatic draw'),
                e.round ? atRound(e.round) : undefined,
              ],
            ] as const"
            :key="i"
            :class="{
              active: !e.result && i === (e.snapshot ? 2 : open ? 1 : 0),
            }"
          >
            {{ label
            }}<time>{{
              date
                ? time(date)
                : i === 1
                  ? t('截止后由主办方确认', 'By the host after closing')
                  : t(
                      '确认名单后约 10 分钟',
                      'About 10 minutes after confirmation',
                    )
            }}</time>
          </li>
        </ol>
        <p class="muted">
          {{ t('活动创建时间', 'Draw created') }} · {{ time(e.registered) }}
        </p>
        <RuleSummary v-if="owner" :rules="e.rules" />
        <details class="evidence">
          <summary>{{ t('核验信息', 'Evidence') }}</summary>
          <template
            v-for="[label, value] of [
              [
                t('时间戳签发时间', 'Timestamp issued'),
                e.snapshot ? 'FreeTSA · ' + time(e.snapshot.at) : '',
              ],
              ['drand quicknet', e.round ? '#' + e.round : ''],
              [t('活动 ID', 'Draw ID'), e.id],
              [t('规则哈希', 'Rules hash'), e.rulesHash],
              [t('名单哈希', 'List hash'), e.snapshot?.hash],
              [t('随机数', 'Randomness'), e.result?.beacon.randomness],
              [t('签名', 'Signature'), e.result?.beacon.signature],
            ]"
          >
            <template v-if="value"
              ><small>{{ label }}</small
              ><code>{{ value }}</code></template
            >
          </template>
        </details>
        <button
          class="secondary"
          @click="exportFile('BFD-' + id + '-snapshot', structure(e))"
        >
          <Download />{{
            e.snapshot
              ? t('保存快照', 'Save snapshot')
              : t('保存规则', 'Save rules')
          }}
        </button>
      </aside>
    </div>
  </div>
  <div class="panel empty" v-else-if="!failure">
    {{ t('读取活动中…', 'Loading…') }}
  </div>
</template>

<style scoped>
.countdown strong {
  font-size: 32px;
  color: var(--a);
  font-variant-numeric: tabular-nums;
}
.countdown h2 {
  margin: 0;
}
.countdown p {
  font-size: 14px;
  color: var(--muted);
  margin-top: 8px;
}
.detail {
  padding-top: 22px;
}
.crumb .line {
  gap: 20px;
}
.headline {
  margin: 12px 0 10px;
  gap: 10px;
}
.headline h1 {
  font-size: 30px;
}
.prize {
  margin-bottom: 26px;
  overflow-wrap: anywhere;
  gap: 9px;
  font-weight: 550;
}
.prize > svg {
  color: var(--a);
}
.prize a {
  margin-left: 7px;
}
.stack {
  min-width: 0;
  display: grid;
  grid-template-columns: 100%;
  gap: 18px;
}
.detail h2 {
  flex-wrap: wrap;
  gap: 7px;
}
.detail .body {
  padding: 24px 27px;
}
.collect details,
.evidence {
  font-size: 14px;
  margin-bottom: 0;
}
.totals {
  font-size: 14px;
  font-weight: 550;
}
.collect .check {
  margin: 16px 0;
}
.meta .secondary {
  width: 100%;
  margin: 17px 0 0;
}
.meta ol {
  padding: 0;
  margin: 16px 0 22px;
  list-style: none;
}
.meta li {
  font-size: 13px;
  color: var(--muted);
  padding-left: 23px;
  position: relative;
}
.meta li + li {
  margin-top: 17px;
}
.meta li:before {
  content: '';
  position: absolute;
  border-radius: 50%;
  width: 9px;
  height: 9px;
  left: 1px;
  top: 6px;
  background: var(--border);
}
.meta li.active:before {
  background: var(--brand);
  box-shadow: 0 0 0 4px var(--wash);
}
.meta li.active {
  color: var(--a);
  font-weight: 650;
}
.meta li:not(:last-child):after {
  content: '';
  width: 1px;
  position: absolute;
  left: 5px;
  top: 20px;
  bottom: -18px;
  background: var(--border);
}
time {
  display: block;
  margin-top: 3px;
  font-size: 14px;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.qualify {
  margin: 0;
  padding: 18px 0;
  background: none;
  border-radius: 0;
  border-top: 1px solid var(--border);
  overflow-wrap: anywhere;
}
.audience .qualify {
  padding-top: 0;
  border: 0;
}
.evidence {
  border-top: 1px solid var(--border);
  padding-top: 17px;
  margin-top: 0;
}
.participants .input {
  margin: 17px 0 4px;
}
@media (max-width: 860px) {
  .meta ol {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  .meta li {
    flex: 1;
    min-width: 115px;
    padding-left: 18px;
  }
  .meta li + li {
    margin: 0;
  }
  .meta li:after {
    display: none;
  }
}
@media (max-width: 570px) {
  .participants .row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 5px;
  }
  .participants .row:first-child {
    display: none;
  }
  .participants .row span:first-child {
    font-weight: 650;
    font-size: 14px;
  }
  .participants .row span:first-child:before {
    content: 'UID ';
  }
  .participants .row span:nth-child(2) {
    grid-row: 2;
    grid-column: 1/-1;
    color: var(--muted);
  }
  .participants .row span:nth-child(2):before {
    content: 'ID ';
  }
  .participants .row span:nth-child(3) {
    color: var(--muted);
    text-align: right;
  }
  .detail {
    padding-top: 12px;
  }
  .detail .body {
    padding: 18px 16px;
  }
  .headline h1 {
    font-size: 24px;
  }
  .prize {
    margin-bottom: 17px;
    font-size: 14px;
  }
  .crumb .line {
    gap: 12px;
  }
  .meta ol {
    display: grid;
  }
  .meta li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 5px;
    flex-wrap: wrap;
  }
  time {
    font-size: 12px;
  }
}
</style>
