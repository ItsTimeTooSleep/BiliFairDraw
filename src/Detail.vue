<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import {
  RefreshCw,
  Download,
  LockKeyhole,
  Upload,
  Clock3,
  Gift,
  ExternalLink,
  ChevronLeft,
  Users,
  Eye,
  Link,
  Ellipsis,
  CalendarClock,
  ChevronDown,
  Puzzle,
  ListChecks,
  Fingerprint,
  Copy,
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
  timingOf,
  check,
  resolveDraw,
  downloadBeacon,
  hash,
  confirmAfter,
  ruleHistory,
  followCursor,
  type FollowCheck,
} from '../core/protocol.ts'
import { collect, connected } from './bridge'
import { captureError } from './capture'
import {
  selectComments,
  requirements,
  reactionsOnly,
  maxFreezeBytes,
} from '../core/filters.ts'
import Art from './Art.vue'
import DrawStatus from './DrawStatus.vue'
import PaperDialog from './PaperDialog.vue'
import InfoTip from './InfoTip.vue'
import RuleSummary from './RuleSummary.vue'
import PrizeSummary from './PrizeSummary.vue'
import { prizeSummary } from './prizes'
import ChangeHistory from './ChangeHistory.vue'
import AmendDraw from './AmendDraw.vue'
import DrawAction from './DrawAction.vue'
import { reasonLabel } from './cancellation'
import ExtensionHelp from './ExtensionHelp.vue'
import Participants from './Participants.vue'
import {
  readDraft,
  saveDraft,
  removeDraft,
  type ParticipantDraft,
} from './participantCache'
import {
  hasPublicFields,
  previewProfilesFor,
  profilesFor,
  type PreviewProfile,
} from '../core/profiles.ts'
import { profileNotice } from './profiles'
import Result from './Result.vue'
import ServerCollection from './ServerCollection.vue'
import AuthorNotice from './AuthorNotice.vue'
import {
  drawVersion,
  type CollectionReport,
  type Publication,
  type Incident,
} from '../core/collection'
import Compare from './Compare.vue'
import { modeLabel, timingLabel, waitLabel } from './drawTiming'
import Publications from './Publications.vue'
import { guideLink } from './guideSteps'
import { drawLocation, sourceURL } from './drawLinks'
import { drawURL } from '../core/notices.ts'
const { id, anchor, manage } = defineProps<{
  id: string
  anchor?: string
  manage: boolean
}>()
const actions = ref<HTMLElement>()
const publications = ref<InstanceType<typeof Publications>>()
const actionsButton = ref<HTMLButtonElement>()
function positionActions() {
  if (!actionsButton.value || !actions.value) return
  const rect = actionsButton.value.getBoundingClientRect()
  const menu = actions.value
  menu.style.top = scrollY + rect.bottom + 5 + 'px'
  menu.style.right = document.documentElement.clientWidth - rect.right + 'px'
  menu.style.maxHeight = Math.max(132, innerHeight - rect.bottom - 16) + 'px'
}

const amendment = ref<InstanceType<typeof AmendDraw>>()
const importer = ref<InstanceType<typeof PaperDialog>>()
const prizes = ref<InstanceType<typeof PaperDialog>>()
const installer = ref<InstanceType<typeof ExtensionHelp>>()
const e = shallowRef<Draw>(),
  failure = ref(''),
  invalid = ref(false),
  current = ref(now())
const display = shallowRef<PreviewProfile[]>([])
const hasProfiles = computed(() => display.value.some(hasPublicFields))
const report = shallowRef<CollectionReport>()
const incident = shallowRef<Incident>()
const authorship = ref<InstanceType<typeof AuthorNotice>>()
const status = shallowRef<{
  version: string
  related: boolean
  expired: boolean
  publication?: Publication
  incident?: Incident
  report?: CollectionReport
}>()
const method = ref<ParticipantDraft['method']>('extension')
const cacheState = ref<'' | 'saved' | 'failed'>('')
let generation = 0
const controller = shallowRef<AbortController>(),
  progress = ref(0)
const key = localStorage.getItem('owner.' + id)
const owner = computed(() =>
  manage && !status.value?.expired && !e.value?.cancellation ? key : null,
)
const reviewing = ref(false)
const reviewError = ref('')
const pendingReview = computed(() => !!e.value?.result?.review?.next)
const requiredFields = computed(() => requirements(e.value?.rules.filters))
const staged = ref(0),
  draft = shallowRef<Entry[]>([]),
  rawCount = ref(0),
  consent = ref(false)
const list = computed(
  () => e.value?.snapshot?.entries || (owner.value ? draft.value : []),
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
  const hours = Math.floor(remaining / 3600)
  return [
    ...(hours ? [hours] : []),
    Math.floor(remaining / 60) % 60,
    remaining % 60,
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
})
const upcoming = computed(
  () => current.value < (e.value?.rules.filters?.start || 0),
)

const source = computed(() => (e.value ? sourceURL(e.value.rules.source) : ''))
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
function pinChecks(event: Draw) {
  const checks = event.result?.review?.checks ?? []
  const storageKey = 'checks.' + id
  const saved = localStorage.getItem(storageKey)
  if (saved) {
    const { length, digest } = JSON.parse(saved)
    check(
      checks.length >= length && hash(checks.slice(0, length)) === digest,
      'mismatch',
    )
  }
  if (checks.length)
    localStorage.setItem(
      storageKey,
      JSON.stringify({ length: checks.length, digest: hash(checks) }),
    )
}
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
  if (event.cancellation) {
    localStorage.setItem('pin.' + id, hash(event))
    controller.value?.abort()
    if (key && !event.rules.collection) clear()
  }
  e.value = event
  failure.value = ''
}
function cancelled(event: Draw) {
  acceptRules(event)
  window.scrollTo({ top: 0 })
}
function published(notice: Incident) {
  incident.value = notice
  window.scrollTo({ top: 0 })
}
async function load() {
  if (reviewing.value) return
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
      if (initial !== e.value || reviewing.value) return
      const saved = localStorage.getItem('pin.' + id)
      check(!saved || saved === hash(base))
      check(event.id === id, 'mismatch')
      pinChecks(event)
      acceptRules(event)
      if (event.snapshot && !saved)
        localStorage.setItem('pin.' + id, hash(base))
      if (owner.value && !event.rules.collection) {
        if (event.snapshot && !initial?.snapshot) clear()
        else if (!initial && !event.snapshot) void restore(event)
      }
      void refreshReport()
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
let reportVersion = 0
async function refreshReport() {
  const version = ++reportVersion
  const current = e.value
  const info = await request<NonNullable<typeof status.value>>(
    'events/' + id + '/status',
  ).catch(() => undefined)
  if (version !== reportVersion || current !== e.value || !info) return
  status.value = info
  if (info.incident) incident.value = info.incident
  if (
    info.expired &&
    manage &&
    key &&
    !current?.snapshot &&
    !current?.rules.collection
  )
    clear()
  if (info.report?.method) report.value = info.report
}
load()
let lastRefresh = now()
let polling = false
function refreshVisible(force = false) {
  const draw = e.value
  const final = !!draw?.result && !pendingReview.value
  const interval = final
    ? 60
    : ready.value ||
        (draw?.rules.collection && (open.value || pendingReview.value))
      ? 3
      : 20
  if (
    document.hidden ||
    draw?.cancellation ||
    status.value?.expired ||
    reviewing.value ||
    busy.value ||
    invalid.value ||
    loading ||
    (polling && !force) ||
    (!force && current.value - lastRefresh < interval)
  )
    return
  lastRefresh = current.value
  if (!draw) void load()
  else {
    polling = true
    void refreshReport().then(() => {
      polling = false
      if (
        !final &&
        draw === e.value &&
        status.value &&
        status.value.version !== drawVersion(draw)
      )
        void load()
    })
  }
}
function resume() {
  current.value = now()
  if (!document.hidden) refreshVisible(true)
}
const watch = setInterval(() => {
  current.value = now()
  refreshVisible()
}, 1000)
window.addEventListener('focus', resume)
document.addEventListener('visibilitychange', resume)
window.addEventListener('resize', positionActions)
onUnmounted(() => {
  generation++
  window.removeEventListener('resize', positionActions)
  clearInterval(watch)
  reportVersion++
  window.removeEventListener('focus', resume)
  document.removeEventListener('visibilitychange', resume)
  controller.value?.abort()
})
function clear() {
  generation++
  cacheState.value = ''
  void removeDraft(id).catch(() => {})
  staged.value = 0
  display.value = []
  draft.value = []
  rawCount.value = 0
  consent.value = false
}
async function restore(event: Draw) {
  const version = generation
  const saved = await readDraft(event).catch(() => undefined)
  if (saved && version === generation && !controller.value && !staged.value)
    stage(saved, true)
}
function stage(data: ParticipantDraft, restored = false) {
  if (!owner.value || !e.value || e.value.snapshot) return
  const version = ++generation
  consent.value = false
  method.value = data.method
  display.value = data.profiles
  staged.value = data.started
  draft.value = data.entries
  rawCount.value = data.count
  cacheState.value = restored ? 'saved' : ''
  if (restored) return
  void saveDraft(e.value, data).then(
    () => {
      if (version === generation) cacheState.value = 'saved'
    },
    () => {
      if (version === generation) cacheState.value = 'failed'
    },
  )
  if (!data.entries.length)
    toast(t('没有符合条件的评论', 'No eligible comments'))
}
async function file(ev: Event) {
  const el = ev.target as HTMLInputElement,
    f = el.files?.[0]
  el.value = ''
  if (!f) return
  importer.value?.close()
  const version = ++generation
  try {
    check(f.size < 10500000)
    const started = now(),
      rows = parseRecords(await f.text())
    if (version !== generation) return
    const entries = selectComments(rows, e.value!.rules)
    stage({
      method: 'import',
      entries,
      count: rows.length,
      started,
      profiles: previewProfilesFor(entries, rows, noComments.value),
    })
  } catch (err) {
    toast(error((err as Error).message === 'metadata' ? err : Error('records')))
  }
}
async function grab() {
  if (!connected.value) return installer.value?.show()
  if (!e.value || !owner.value) return
  const version = ++generation
  consent.value = false
  const c = new AbortController(),
    started = now()
  controller.value = c
  progress.value = 0
  try {
    const { count, entries, profiles } = await collect(
      e.value,
      c.signal,
      (n) => (progress.value = n),
      undefined,
      true,
    )
    if (!c.signal.aborted && version === generation)
      stage({ method: 'extension', entries, count, started, profiles })
  } catch (err) {
    if (!c.signal.aborted) toast(error(Error(captureError(err))))
  } finally {
    controller.value = undefined
  }
}
async function reviewFollows() {
  if (reviewing.value) {
    controller.value?.abort()
    return
  }
  if (!connected.value) return installer.value?.show()
  if (!owner.value || !e.value || !pendingReview.value) return
  const c = new AbortController()
  controller.value = c
  reviewing.value = true
  reviewError.value = ''
  try {
    const advance = followCursor(e.value)
    await collect(
      e.value,
      c.signal,
      () => {},
      async (uid, following, late) => {
        const event = e.value!
        const review = event.result?.review
        check(
          review?.next &&
            uid === review.next &&
            typeof following === 'boolean' &&
            (event.rules.filters?.followMode === 'afterWithTime'
              ? typeof late === 'boolean' && (!late || following)
              : late === undefined),
          'mismatch',
        )
        c.signal.throwIfAborted()
        const item = await request<FollowCheck>(
          'events/' + id + '/checks',
          {
            rulesHash: event.rulesHash,
            index: review.checks.length,
            uid,
            following,
            late,
          },
          owner.value!,
        )
        check(
          item.uid === uid &&
            item.following === following &&
            item.late === late,
          'mismatch',
        )
        const next = advance(item)
        pinChecks(next)
        e.value = next
        return item
      },
    )
    check(!pendingReview.value, 'transfer')
  } catch (err) {
    if (!c.signal.aborted) {
      const code = captureError(err, 'reviewPaused')
      reviewError.value = error(
        Error(
          code === 'author'
            ? 'reviewAuthor'
            : code === 'metadata'
              ? 'reviewPaused'
              : code,
        ),
      )
    }
  } finally {
    reviewing.value = false
    controller.value = undefined
    lastRefresh = now()
    await load()
  }
}
function submit() {
  run(async () => {
    const list = draft.value
    check(list.length <= 50000, 'entriesLimit')
    check(list.length >= e.value!.rules.count + e.value!.rules.reserves, 'few')
    const body = {
      entries: list,
      method: method.value,
      rulesHash: e.value!.rulesHash,
      profiles: profilesFor(list, display.value, noComments.value),
    }
    if (new Blob([JSON.stringify(body)]).size > maxFreezeBytes)
      throw Error('profileSize')
    const result = await request<Draw>(
      'events/' + id + '/freeze',
      body,
      owner.value!,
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
    report.value = { method: method.value, state: 'frozen' }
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
        <Publications
          ref="publications"
          @shared="authorship?.schedule()"
          v-if="owner"
          :event="e"
          :current="current"
        />
        <button v-else class="text" @click="copy(drawURL(e, origin))">
          <Link />{{ t('复制活动链接', 'Copy draw link') }}
        </button>
        <AuthorNotice
          v-if="owner"
          ref="authorship"
          :event="e"
          :owner="owner"
          :source="source"
          :publication="status?.publication"
        />
        <button
          v-if="!key || e.cancellation"
          class="icon"
          :title="t('刷新', 'Refresh')"
          @click="load"
        >
          <RefreshCw />
        </button>
        <button
          v-else
          class="icon"
          :aria-label="t('更多操作', 'More actions')"
          ref="actionsButton"
          popovertarget="draw-actions"
        >
          <Ellipsis />
        </button>
        <div
          v-if="key && !e.cancellation"
          id="draw-actions"
          ref="actions"
          popover="auto"
          class="actions"
          @beforetoggle="positionActions"
          @click.capture="actions?.hidePopover()"
        >
          <RouterLink :to="drawLocation(e, !owner)">
            <Eye />{{
              owner
                ? t('查看观众页', 'Audience view')
                : t('返回管理页', 'Manage draw')
            }}
          </RouterLink>
          <template v-if="owner && !e.snapshot">
            <button aria-haspopup="dialog" @click="amendment?.open('delay')">
              <CalendarClock />{{ t('推迟名单确认', 'Postpone confirmation') }}
            </button>
            <button
              aria-haspopup="dialog"
              :disabled="e.rules.count + e.rules.reserves >= 1000"
              @click="amendment?.open('bonus')"
            >
              <Gift />{{ t('追加奖品', 'Add prize') }}
            </button>
            <button
              v-if="!e.rules.collection"
              aria-haspopup="dialog"
              @click="installer?.show()"
            >
              <Puzzle />{{
                connected
                  ? t('扩展已连接', 'Extension connected')
                  : t('安装浏览器扩展', 'Get extension')
              }}
            </button>
          </template>
          <button @click="load">
            <RefreshCw />{{ t('刷新活动', 'Refresh draw') }}
          </button>
        </div>
      </div>
    </div>
    <template v-if="owner && !e.snapshot">
      <AmendDraw
        ref="amendment"
        :key="e.rulesHash"
        :event="e"
        :owner="owner"
        @updated="acceptRules"
      />
    </template>
    <ExtensionHelp
      v-if="owner && !e.rules.collection"
      ref="installer"
      hide-trigger
    />
    <div class="line headline">
      <h1>{{ e.rules.title }}</h1>
      <DrawStatus
        :rules="e.rules"
        :current="current"
        :reviewing="pendingReview"
        :drawn="!!e.result"
        :frozen="!!e.snapshot"
        :expired="status?.expired"
        :cancelled="!!e.cancellation"
        :closing="closing"
      />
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
      <button
        v-if="e.rules.extraPrizes || e.rules.changes"
        class="text"
        aria-haspopup="dialog"
        @click="prizes?.open()"
      >
        {{
          e.rules.changes
            ? t('奖项与变更', 'Prizes and updates') +
              ' (' +
              e.rules.changes.length +
              ')'
            : t('奖项明细', 'Prize details')
        }}<ChevronDown />
      </button>
      <a
        class="text source-link"
        :href="source"
        :title="source"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ e.rules.source }}<ExternalLink :size="15" aria-hidden="true" />
      </a>
      <AuthorNotice
        v-if="!owner"
        :event="e"
        :owner="null"
        :source="source"
        :publication="status?.publication"
      />
      <RouterLink
        v-if="status?.related"
        class="text"
        :to="{ path: '/draws', query: { source: e.rules.source } }"
        >{{
          t('查看同一原帖的其他抽奖', 'Other draws for this post')
        }}</RouterLink
      >
    </div>
    <PaperDialog
      v-if="e.rules.extraPrizes || e.rules.changes"
      ref="prizes"
      :aria-label="t('奖项明细', 'Prize details')"
    >
      <h2>{{ t('奖项明细', 'Prize details') }}</h2>
      <PrizeSummary :rules="e.rules" />
      <ChangeHistory :event="e" />
    </PaperDialog>
    <div v-if="anchor && anchor !== e.rulesHash" class="warning earlier">
      {{ t('此链接对应较早的规则。', 'This link points to earlier rules.') }}
      <button class="text" @click="prizes?.open()">
        {{ t('查看全部变更', 'View all updates') }}
      </button>
    </div>

    <div v-if="e.cancellation" class="panel body statement" role="status">
      <h2>{{ t('主办方已取消本次抽奖', 'The host cancelled this draw') }}</h2>
      <p>{{ reasonLabel(e.cancellation.reason) }}</p>
      <p v-if="e.cancellation.detail">{{ e.cancellation.detail }}</p>
      <small
        >{{ t('取消时间', 'Cancelled on') }} ·
        {{ time(e.cancellation.at) }}</small
      >
    </div>
    <div
      v-else-if="e.snapshot && incident"
      class="panel body statement"
      role="status"
    >
      <h2>{{ t('主办方异常情况说明', 'Incident notice from the host') }}</h2>
      <p>{{ incident.detail }}</p>
      <small
        >{{ time(incident.at) }} ·
        {{
          t(
            '此说明不影响开奖流程和结果。',
            'This notice does not change the draw or results.',
          )
        }}</small
      >
    </div>
    <div v-else-if="status?.expired && !e.snapshot" class="warning">
      {{
        e.rules.drawAt && current >= e.rules.drawAt
          ? t(
              '预定轮次前未锁定名单，本场已停止。不能补交名单或改用其他轮次。',
              'The list was not locked before the fixed round. This draw has stopped. No late submissions or replacement round.',
            )
          : t(
              '活动已过期，未锁定名单。',
              'This draw expired without a locked list.',
            )
      }}
    </div>
    <div class="layout">
      <div class="stack">
        <section v-if="e.result" class="panel body">
          <ServerCollection
            v-if="pendingReview && owner && e.rules.collection"
            class="review-action"
            :draw="e"
            :owner="owner"
            :current="current"
            :report="report"
            @refresh="refreshReport"
          />
          <div v-else-if="pendingReview && owner" class="review-action">
            <h2>{{ t('随机排名已生成', 'Candidates ranked') }}</h2>
            <p>
              {{
                t(
                  '请在同一浏览器登录原帖作者账号，保持此页打开。按排名逐人核验并公开记录，暂停后可继续。',
                  'Sign in as the author in this browser and keep this page open. Each check is published in order. You can pause and resume.',
                )
              }}
            </p>
            <p v-if="reviewError" class="warning" role="alert">
              {{ reviewError }}
            </p>
            <button
              class="primary"
              :data-bfd-source="e.rules.source"
              data-bfd-review
              @click="reviewFollows"
            >
              {{
                reviewing
                  ? t('暂停核验', 'Pause checks')
                  : !connected
                    ? t('安装浏览器扩展', 'Get extension')
                    : e.result.review?.checks.length
                      ? t('继续核验关注', 'Resume checks')
                      : t('开始核验关注', 'Check follows')
              }}
            </button>
          </div>
          <Result detail :event="e" />
        </section>
        <section class="panel body countdown" v-if="e.snapshot && !e.result">
          <div class="line spread">
            <h2>
              <Clock3 :size="20" />{{
                ready
                  ? t('正在等待开奖结果', 'Waiting for results')
                  : e.rules.filters?.followMode
                    ? t('距离生成排名', 'Time until ranking')
                    : t('距离自动开奖', 'Time until the draw')
              }}
            </h2>
            <strong v-if="!ready" role="timer">{{ countdown }}</strong>
          </div>
          <p>
            {{ t('FreeTSA 时间戳已验证 · ', 'FreeTSA timestamp verified · ')
            }}{{
              ready
                ? t(
                    '名单已锁定，正在等待指定轮次的签名。',
                    'List locked. Waiting for the scheduled round’s signature.',
                  )
                : owner
                  ? t(
                      '名单已锁定。建议在原帖评论区置顶公示，提醒观众在开奖前保存快照。',
                      'List locked. We recommend pinning a notice on the original post so viewers can save a snapshot before the draw.',
                    )
                  : t(
                      '名单已锁定，建议在开奖前保存快照。',
                      'List locked. Save a snapshot before the draw.',
                    )
            }}
          </p>
          <div v-if="!ready" class="line witness-actions">
            <button
              v-if="owner"
              class="secondary"
              @click="publications?.copyPin()"
            >
              <Copy />{{ t('复制置顶评论', 'Copy pinned comment') }}
            </button>
            <RouterLink
              class="text"
              target="_blank"
              rel="noopener"
              :to="guideLink(4, !owner)"
              >{{
                owner
                  ? t('为什么建议公示？', 'Why pin a notice?')
                  : t('如何核对名单？', 'How do I check the list?')
              }}<ExternalLink
            /></RouterLink>
          </div>
          <button
            class="primary"
            v-if="ready && !e.rules.filters?.followMode"
            :disabled="busy"
            @click="compute"
          >
            {{ t('获取签名并在本机开奖', 'Fetch beacon and draw locally') }}
          </button>
          <ServerCollection
            v-if="owner && e.rules.collection && e.rules.filters?.followMode"
            class="await-rank"
            :draw="e"
            :owner="owner"
            :current="current"
            :report="report"
            @refresh="refreshReport"
          />
        </section>
        <section v-if="!owner" class="panel body audience">
          <RuleSummary :rules="e.rules" />
          <a
            v-if="
              !e.cancellation &&
              current <= e.rules.cutoff &&
              !upcoming &&
              !closing
            "
            class="primary"
            :href="source"
            target="_blank"
            rel="noopener noreferrer"
            >{{ t('去 B 站参与', 'Enter on Bilibili') }}<ExternalLink
          /></a>
          <p
            v-if="
              !e.cancellation &&
              !status?.expired &&
              !e.snapshot &&
              open &&
              !delayed
            "
            class="muted"
          >
            {{
              e.rules.collection
                ? report?.state === 'failed'
                  ? t(
                      '服务器采集暂停，名单尚未锁定。',
                      'Server collection paused. The list remains unlocked.',
                    )
                  : t(
                      '参与已截止，等待服务器锁定名单。',
                      'Entries closed. Waiting for the server to lock the list.',
                    )
                : t(
                    '参与已截止，等待主办方提交名单。',
                    'Entries closed. Waiting for the list.',
                  )
            }}
          </p>
        </section>
        <section
          v-if="!e.cancellation"
          class="panel body participants"
          :class="{ collect: owner && !e.snapshot }"
        >
          <ServerCollection
            v-if="owner && !e.snapshot && e.rules.collection"
            :draw="e"
            :owner="owner"
            :current="current"
            :report="report"
            @refresh="refreshReport"
          />
          <template v-else-if="owner && !e.snapshot">
            <div class="collect-start" :class="{ populated: staged }">
              <Art v-if="!staged" kind="draws" />
              <h2>
                <Users v-if="staged" :size="20" />{{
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

              <p v-if="!staged" class="muted">
                {{
                  controller
                    ? t(
                        '正在读取原帖的参与记录…',
                        'Reading entries from the original post…',
                      )
                    : open || closing
                      ? t(
                          '参与已截止，请获取并核对最终名单。',
                          'Entries have closed. Collect and review the final list.',
                        )
                      : t(
                          '现在可以预览名单，参与截止后需重新获取。',
                          'Preview the list now and collect it again after entries close.',
                        )
                }}
              </p>
              <div class="line collect-actions">
                <button
                  :class="staged ? 'text' : 'primary'"
                  :data-bfd-source="e.rules.source"
                  :disabled="busy || closing"
                  @click="controller ? controller.abort() : grab()"
                >
                  <RefreshCw v-if="staged" />
                  {{
                    controller
                      ? t('停止读取', 'Stop') + ' · ' + progress
                      : staged
                        ? t('重新获取', 'Collect again')
                        : t('获取参与名单', 'Get participants')
                  }}
                </button>
                <button
                  v-if="!controller"
                  class="text"
                  aria-haspopup="dialog"
                  :disabled="busy || closing"
                  @click="importer?.open()"
                >
                  <Upload />{{ t('手动导入名单', 'Import records manually') }}
                </button>
              </div>
            </div>
            <PaperDialog
              ref="importer"
              :aria-label="t('手动导入名单', 'Import records manually')"
              class="importer"
            >
              <h2>{{ t('手动导入名单', 'Import records manually') }}</h2>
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
              <small>{{
                noComments
                  ? t(
                      'JSON 中入选用户的 name 和 avatar 将在确认名单后自动公开 30 天。',
                      'Eligible users’ name and avatar fields in JSON are public for 30 days from confirmation.',
                    )
                  : t(
                      'JSON 中入选用户的 name、avatar、level 和 text 将在确认名单后自动公开 30 天。',
                      'Eligible users’ name, avatar, level and text fields in JSON are public for 30 days from confirmation.',
                    )
              }}</small>
              <small v-if="noComments">{{
                t(
                  '纯互动名单的 id 填 UID，time 统一填截止秒，参考格式示例。',
                  'Use UID as id and the closing second as time.',
                )
              }}</small>
            </PaperDialog>
            <p class="totals" v-if="staged">
              {{ t('原始记录', 'Records') }} {{ rawCount }} ·
              {{
                e.rules.filters?.followMode
                  ? t('候选', 'Candidates')
                  : t('入选', 'Eligible')
              }}
              {{ draft.length }} ·
              {{ t('排除或合并', 'Excluded or merged') }}
              {{ rawCount - draft.length }}
            </p>
            <small v-if="cacheState === 'saved'" class="muted">
              {{ t('名单已保存在此浏览器', 'List saved in this browser') }} ·
              {{
                method === 'import'
                  ? t('导入于', 'Imported')
                  : t('获取于', 'Collected')
              }}
              {{ time(staged) }}
            </small>
            <p v-if="cacheState === 'failed'" class="warning" role="status">
              {{
                t(
                  '此浏览器未能保存本次名单，刷新后需要重新获取。',
                  'This browser could not save the list. Collect it again after reloading.',
                )
              }}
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
            <p
              class="warning"
              v-if="draft.length && open && staged <= e.rules.cutoff"
            >
              {{
                t(
                  '这是截止前的预览。请在截止后重新获取名单。',
                  'Reload records after closing before submission.',
                )
              }}
            </p>
          </template>
          <h2 v-if="!owner || e.snapshot">
            <Users :size="20" />{{ t('公示名单', 'Public list') }}
            <template v-if="e.snapshot">
              · {{ list.length }}
              {{
                e.rules.filters?.keep === 'all'
                  ? t('条', 'entries')
                  : t('人', 'people')
              }}
            </template>
            <template v-else> · {{ t('未锁定', 'Not locked') }}</template>
          </h2>
          <div class="origin-note" :class="{ server: e.rules.collection }">
            <b
              ><Fingerprint :size="17" />{{ t('名单来源', 'List source') }} ·
              {{
                e.rules.collection
                  ? t('服务器直接采集', 'Server collection')
                  : report?.method === 'extension'
                    ? t('本地插件（主办方声明）', 'Extension (host reported)')
                    : report?.method === 'import'
                      ? t(
                          '手动导入（主办方声明）',
                          'File import (host reported)',
                        )
                      : t('主办方提交', 'Host submission')
              }}
              <InfoTip
                v-if="!e.rules.collection"
                :label="t('名单来源说明', 'About the list source')"
                >{{
                  t(
                    '由主办方在本机采集或导入，服务器未独立核实原始记录。',
                    'The host collects or imports records locally. The server does not independently verify the source.',
                  )
                }}</InfoTip
              >
            </b>
            <span v-if="e.rules.collection">{{
              t(
                'BiliFairDraw 服务器按公开规则筛选并锁定名单，主办方不能增删记录。',
                'BiliFairDraw applies the published rules and locks the list on the server. The host cannot edit entries.',
              )
            }}</span>
            <small v-if="e.rules.collection && report?.collected && e.snapshot">
              {{
                report.authenticated
                  ? t('已登录 B 站采集', 'Signed-in collection')
                  : t('访客采集', 'Guest collection')
              }}
              · {{ time(report.collected) }} · {{ t('原始记录', 'Records') }}
              {{ report.raw }} · {{ t('入选', 'Eligible') }} {{ list.length }}
            </small>
            <small
              v-if="
                e.rules.collection && report?.attempts && report.attempts > 1
              "
              >{{ t('采集次数', 'Collection attempts') }} ·
              {{ report.attempts }}</small
            >
          </div>
          <Participants
            v-if="list.length"
            :event="e"
            :entries="list"
            :preview="display"
          />
          <div class="confirm" v-if="owner && canSubmit && !controller">
            <p class="muted">
              {{
                e.rules.filters?.followMode
                  ? t(
                      `确认后将锁定候选名单，约 ${waitLabel(e.rules)}后生成随机排名。请回到本页核验关注。`,
                      `Confirmation locks the candidate list. Return in about ${waitLabel(e.rules)} to check follows in rank order.`,
                    )
                  : t(
                      `确认后将锁定名单，约 ${waitLabel(e.rules)}后自动开奖。仅向 FreeTSA 提交摘要以获取时间戳。`,
                      `Confirmation locks the list. Only a digest goes to FreeTSA. The draw runs about ${waitLabel(e.rules)} after timestamping.`,
                    )
              }}
            </p>
            <p v-if="hasProfiles" class="muted">
              {{ profileNotice(noComments) }}
            </p>
            <label class="check"
              ><input
                type="checkbox"
                required
                :disabled="busy"
                v-model="consent"
              /><span
                >{{
                  t(
                    '已核对名单，同意永久公开 UID、记录 ID 和时间。确认后无法修改。',
                    'I checked the list and agree to publish UIDs, record IDs and times permanently. This cannot be undone.',
                  )
                }}<em>*</em></span
              ></label
            >
            <button
              class="primary"
              :disabled="!consent || busy"
              @click="submit"
            >
              <LockKeyhole />{{
                busy
                  ? t('正在确认名单…', 'Confirming…')
                  : t('确认名单并开始开奖', 'Confirm list and start draw')
              }}
            </button>
          </div>
        </section>
      </div>
      <aside class="meta">
        <h2>
          <Clock3 :size="20" />{{ t('活动时间', 'Schedule')
          }}<InfoTip :label="t('时间说明', 'Time information')">{{
            t(
              '以下为本地时间。云端记录仅供参考，请独立保存并核对快照。',
              'Times shown locally. Save and compare snapshots independently.',
            )
          }}</InfoTip>
        </h2>
        <p v-if="e.rules.auto && !e.cancellation" class="muted">
          {{ t('服务器自动开奖', 'Automatic server draw') }}
          <template v-if="e.rules.drawAt">
            · {{ t('创建时已锁定轮次', 'Round fixed at creation') }}<br />
            drand quicknet #{{ e.round }}
          </template>
        </p>
        <ol v-if="e.cancellation">
          <li>
            {{ t('活动创建', 'Draw created')
            }}<time>{{ time(e.registered) }}</time>
          </li>
          <li>
            {{ t('原定参与截止', 'Original entry deadline')
            }}<time>{{ time(e.rules.cutoff) }}</time>
          </li>
          <li>
            {{ t('抽奖取消', 'Draw cancelled')
            }}<time>{{ time(e.cancellation.at) }}</time>
          </li>
        </ol>
        <ol v-else>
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
                (e.rules.filters?.followMode
                  ? t('生成排名 · ', 'Ranking · ')
                  : '') +
                  (e.rules.drawAt
                    ? t('预定开奖', 'Scheduled draw')
                    : e.round
                      ? timingLabel(e.rules)
                      : modeLabel(timingOf(e.rules).mode)),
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
                  ? status?.expired
                    ? t('未锁定', 'Not locked')
                    : e.rules.collection
                      ? t('采集后自动锁定', 'Locked after collection')
                      : t('截止后由主办方确认', 'By the host after closing')
                  : t(
                      `确认名单后约 ${waitLabel(e.rules)}`,
                      `About ${waitLabel(e.rules)} after confirmation`,
                    )
            }}</time>
          </li>
        </ol>
        <details v-if="owner">
          <summary>
            <ListChecks />{{ t('参与规则', 'Eligibility') }}<ChevronDown />
          </summary>
          <RuleSummary :rules="e.rules" compact />
        </details>
        <details class="evidence">
          <summary>
            <Fingerprint />{{ t('核验信息', 'Evidence') }}<ChevronDown />
          </summary>
          <Compare v-if="e.snapshot" :event="e" :key="e.id" />
          <small
            >{{ t('活动创建时间', 'Draw created') }} ·
            {{ time(e.registered) }}</small
          >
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
          v-if="!e.result"
          @click="
            exportFile(
              'BFD-' + id + (e.cancellation ? '-cancelled' : '-snapshot'),
              structure(e),
            )
          "
        >
          <Download />{{
            e.cancellation
              ? t('保存取消记录', 'Save cancellation record')
              : e.snapshot
                ? t('保存快照', 'Save snapshot')
                : t('保存规则', 'Save rules')
          }}
        </button>
      </aside>
    </div>
    <DrawAction
      v-if="owner && (!e.snapshot || !incident)"
      :key="e.rulesHash + '.' + e.round + '.' + !!e.snapshot"
      :event="e"
      :owner="owner"
      @cancelled="cancelled"
      @published="published"
      @refresh="load"
    />
  </div>
  <div class="panel empty" v-else-if="!failure">
    {{ t('读取活动中…', 'Loading…') }}
  </div>
</template>

<style scoped>
.statement {
  margin-bottom: 20px;
  overflow-wrap: anywhere;
}
.statement p,
.statement small {
  display: block;
  margin-top: 8px;
}
.await-rank {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px dashed var(--border);
}
.origin-note {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 14px;
  margin-top: 12px;
  font-size: 13px;
  color: var(--muted);
  line-height: 1.65;
}
.origin-note b {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink);
}
.origin-note.server b {
  color: var(--ok);
}
.origin-note small {
  flex-basis: 100%;
}
.review-action {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px dashed var(--border);
}
.review-action p {
  margin: 12px 0;
  font-size: 14px;
}
.countdown strong {
  font-size: 32px;
  color: var(--a);
  font-variant-numeric: tabular-nums;
}
.countdown h2 {
  margin: 0;
}
.witness-actions {
  margin-top: 12px;
  gap: 6px 18px;
  flex-wrap: wrap;
}
.witness-actions a,
.witness-actions button {
  font-size: 14px;
  min-height: 42px;
  padding-block: 6px;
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
  gap: 14px;
}
.crumb .icon {
  width: 44px;
  height: 44px;
}
.crumb .icon[popovertarget] {
  transform: none;
}
.crumb .icon:has(+ :popover-open) {
  background: var(--wash);
  color: var(--a);
}
.actions {
  padding: 6px;
  border: 1px solid var(--edge);
  border-radius: 15px;
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 8px 28px #32191624;
  position: absolute;
  inset: auto;
  margin: 0;
  max-width: calc(100vw - 36px);
  overflow-y: auto;
}
.actions :is(a, button) {
  display: flex;
  width: 100%;
  justify-content: flex-start;
  gap: 12px;
  padding: 8px 14px;
  min-height: 44px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 550;
}
.actions :is(a, button):hover {
  background: var(--wash);
}
.actions svg {
  width: 17px;
  color: var(--a);
}
.earlier {
  margin-bottom: 20px;
  flex-wrap: wrap;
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
.source-link {
  gap: 4px;
  white-space: nowrap;
}
.source-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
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
.collect-start {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: space-between;
}
.collect-start:not(.populated) {
  min-height: 350px;
  justify-content: center;
  flex-direction: column;
  text-align: center;
}
.collect-start:not(.populated) h2 {
  justify-content: center;
  font-size: 22px;
}
.collect-start .art {
  width: min(242px, 100%);
  height: auto;
  position: static;
  margin-bottom: 10px;
}
.collect-actions {
  gap: 4px 20px;
}
.collect-start:not(.populated) .collect-actions {
  margin-top: 15px;
  flex-direction: column;
}
.collect-actions .primary {
  min-width: 175px;
}
.collect-actions .text {
  min-height: 44px;
}
.importer h2 {
  padding-right: 42px;
}
.importer .line {
  margin: 22px 0 16px;
}
.importer small {
  display: block;
}
.confirm {
  margin-top: 22px;
}
.meta {
  padding: 12px 20px;
  min-width: 0;
}
.meta > details {
  margin: 0;
  font-size: 14px;
  border-top: 1px solid var(--border);
}
.meta summary {
  display: flex;
  align-items: center;
  min-height: 50px;
  gap: 10px;
  font-weight: 600;
  color: var(--ink);
}
.meta summary:hover {
  color: var(--a);
}
.meta summary svg {
  width: 18px;
  color: var(--a);
}
.meta summary svg:last-child {
  margin-left: auto;
  color: var(--muted);
  transition: transform 0.2s;
}
.meta details[open] summary svg:last-child {
  transform: rotate(180deg);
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
  padding: 0 0 18px;
  background: none;
  overflow-wrap: anywhere;
}
.evidence code:last-child {
  padding-bottom: 14px;
}
@media (min-width: 861px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) clamp(270px, 26vw, 330px);
    gap: clamp(20px, 3vw, 48px);
  }
}
@media (max-width: 860px) {
  .meta {
    padding: 12px 10px;
  }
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
  .collect-start:not(.populated) {
    min-height: 300px;
  }
  .collect-start .art {
    width: 190px;
  }
  .collect-start:not(.populated) h2 {
    font-size: 19px;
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
    margin-left: auto;
    gap: 8px;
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
