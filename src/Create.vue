<script setup lang="ts">
import { useRouter } from 'vue-router'
import { drawLocation } from './drawLinks'
import {
  computed,
  ref,
  reactive,
  watch,
  nextTick,
  toRef,
  onUnmounted,
} from 'vue'
import {
  TvMinimal,
  Gift,
  Plus,
  X,
  ArrowRight,
  CalendarClock,
  Users,
  Clock3,
  Ticket,
  Check,
  ChevronLeft,
  FileCheck2,
  Sparkles,
  LockKeyhole,
  Server,
  Puzzle,
} from 'lucide-vue-next'
import {
  drawId,
  now,
  registerDraw,
  roundFor,
  minWait,
  sourceOf,
  validate,
  check,
  type Event,
  type CreateRules,
  type Prize,
  type DrawMode,
} from '../core/protocol.ts'
import { defaults, reactionsOnly, type Filters } from '../core/filters.ts'
import DrawTimingField from './DrawTimingField.vue'
import {
  preset,
  totalSeconds,
  timingLabel,
  waitLabel,
  type Duration,
} from './drawTiming'
import DateTimeField from './DateTimeField.vue'
import InfoTip from './InfoTip.vue'
import { endOfDay, parseMinute } from './localMinute'
import { drawErrors, ruleErrors, type FieldErrors } from './formErrors'
import RulesForm from './RulesForm.vue'
import RuleSummary from './RuleSummary.vue'
import PrizeSummary from './PrizeSummary.vue'
import SlotInput from './SlotInput.vue'
import { prizeTitle } from './prizes'
import { request } from './client'
import { recoverRegistration, rememberRegistration } from './registration'
import { profileNotice } from './profiles'
import { connected } from './bridge'
import { t, local, time, busy, run } from './ui'
const router = useRouter()
const step = ref(1),
  invite = ref(''),
  agree = ref(false)
const options = ref<Filters>({
  ...structuredClone(defaults),
  ...JSON.parse(sessionStorage.options || 'null'),
})
// Only migrate unfinished drafts, never change registered rules.
if (options.value.followMode === 'after')
  options.value.followMode = 'afterWithTime'
watch(options, () => (sessionStorage.options = JSON.stringify(options.value)), {
  deep: true,
})
const form = reactive({
  server: !connected.value,
  auto: !sessionStorage.draft,
  fixed: false,
  drawTime: '',
  title: '',
  source: '',
  prize: '',
  extraPrizes: [],
  count: 1,
  reserves: 0,
  start: options.value.start ? local(options.value.start) : '',
  cutoff: null,
  mode: 'quick',
  waits: { quick: preset('quick'), notice: preset('notice') },
  ...JSON.parse(sessionStorage.draft || '{}'),
}) as {
  server: boolean
  auto: boolean
  fixed: boolean
  drawTime: string
  title: string
  source: string
  prize: string
  extraPrizes: Prize[]
  count: number
  reserves: number
  start: string
  cutoff: string | null
  mode: DrawMode
  waits: Record<DrawMode, Duration>
}
watch(form, () => (sessionStorage.draft = JSON.stringify(form)))
let lastCustom = ''
function chooseCutoff(custom: boolean) {
  if (form.cutoff) lastCustom = form.cutoff
  form.cutoff = custom ? lastCustom || endOfDay(now(), 1) : null
}
const automatic = computed(() => form.server && form.auto)
const fixed = computed(() => automatic.value && form.fixed)
const earliestDraw = computed(
  () =>
    Math.ceil(
      (Math.max(now(), parseMinute(form.cutoff || '') || 0) + minWait) / 60,
    ) * 60,
)
function chooseFixed() {
  form.fixed = true
  if (!form.drawTime)
    form.drawTime = local(
      Math.ceil(Math.max(now(), parseMinute(form.cutoff || '') || 0) / 60) *
        60 +
        600,
    )
}
const configured = computed(() => {
  const f = options.value
  if (reactionsOnly(f))
    return {
      ...defaults,
      scope: f.scope,
      like: f.like,
      repost: f.repost,
      follow: f.follow,
      ...(f.followMode ? { followMode: f.followMode } : {}),
      exclude: f.exclude,
    }
  if (!form.start && JSON.stringify(f) === JSON.stringify(defaults))
    return undefined
  return {
    ...f,
    start: form.start ? parseMinute(form.start) || NaN : 0,
    keyword: f.keyword.trim(),
    blocked: f.blocked.trim(),
  }
})
const firstPrize = reactive({
  name: toRef(form, 'prize'),
  count: toRef(form, 'count'),
})
const prizes = computed(() => [firstPrize, ...form.extraPrizes])
const groups = computed(() =>
  prizes.value.map((p) => ({ name: p.name.trim(), count: Number(p.count) })),
)
// Keep an in-flight registration stable across reloads, including "now".
const instance = (sessionStorage.drawInstance ||= Array.from(
  crypto.getRandomValues(new Uint8Array(16)),
  (v) => v.toString(16).padStart(2, '0'),
).join(''))
const rules = computed<CreateRules>(() => ({
  instance,
  ...(form.server ? { collection: 'server' as const } : {}),
  ...(automatic.value ? { auto: true as const } : {}),
  ...(fixed.value
    ? { drawAt: parseMinute(form.drawTime) }
    : {
        timing: {
          mode: form.mode,
          seconds: totalSeconds(form.waits[form.mode]),
        },
      }),
  count: groups.value.reduce((sum, p) => sum + p.count, 0),
  ...(form.extraPrizes.length ? { extraPrizes: groups.value.slice(1) } : {}),
  reserves: form.reserves,
  ...(configured.value ? { filters: configured.value } : {}),
  title: form.title.trim(),
  source: sourceOf(form.source),
  prize: form.prize.trim(),
  cutoff: form.cutoff === null ? 'now' : parseMinute(form.cutoff),
}))
const setup = ref<HTMLFormElement>()
const filters = ref<InstanceType<typeof RulesForm>>()
const checkedAt = ref(0)
const review = computed(() => registerDraw(rules.value, checkedAt.value).rules)
const errors = computed<FieldErrors>(() =>
  checkedAt.value ? drawErrors(rules.value, groups.value, checkedAt.value) : {},
)
const filterErrors = computed<FieldErrors>(() =>
  checkedAt.value && configured.value
    ? ruleErrors(
        configured.value,
        rules.value.source.startsWith('BV'),
        rules.value.cutoff,
        checkedAt.value,
      )
    : {},
)
const recovering = ref(false)
const recoveryFailed = ref(false)
let mounted = true
onUnmounted(() => {
  mounted = false
})
async function recover() {
  const id = drawId(rules.value.source, instance)
  if (!localStorage.getItem('pending.' + id)) return
  recovering.value = true
  recoveryFailed.value = false
  try {
    const event = await recoverRegistration(id)
    if (event && mounted) await router.replace(drawLocation(event, true))
  } catch {
    recoveryFailed.value = true
  } finally {
    recovering.value = false
  }
}
void recover()
function next() {
  run(async () => {
    checkedAt.value = now()
    const invalidRules = Object.keys(filterErrors.value).length > 0
    if (invalidRules || Object.keys(errors.value).length) {
      if (invalidRules) filters.value?.expand()
      await nextTick()
      const first = setup.value?.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      )
      first?.focus({ preventScroll: true })
      first?.scrollIntoView({ block: 'center' })
      return
    }
    registerDraw(rules.value)
    step.value = 2
    window.scrollTo({ top: 0 })
  })
}
async function submit() {
  await run(async () => {
    const submitted = rules.value
    const { id } = registerDraw(submitted, checkedAt.value)
    const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
    const storage = 'owner.' + id
    const prior = localStorage.getItem('pending.' + id)
    const owner = localStorage.getItem(storage) || prior || key
    localStorage.setItem('pending.' + id, owner)
    const e = await request<Event>(
      'events',
      submitted,
      owner,
      invite.value,
    ).catch((err) => {
      if (err.message === 'duplicate') sessionStorage.removeItem('drawInstance')
      if (
        !prior &&
        [
          'quota',
          'collectQuota',
          'invite',
          'scheduleWindow',
          'challenge',
          'capacity',
          'throttled',
          'drawAt',
          'filtersStart',
          'localCreateRejected',
          'createRejected',
          'time',
        ].includes(err.message)
      )
        localStorage.removeItem('pending.' + id)
      throw err
    })
    await validate(e)
    const expected = registerDraw(submitted, e.registered)
    check(e.rulesHash === expected.rulesHash && !e.snapshot, 'mismatch')
    rememberRegistration(e, owner)
    await router.push(drawLocation(e, true))
  })
}
</script>
<template>
  <div class="layout">
    <section class="panel wizard" :class="{ reviewing: step === 2 }">
      <div class="steps">
        <template
          v-for="(label, i) in [
            t('活动设置', 'Setup'),
            t('确认规则', 'Review'),
            t('名单与开奖', 'Draw'),
          ]"
        >
          <i v-if="i" :class="{ filled: step > i }"></i>
          <div :class="{ current: step >= i + 1 }">
            <span
              ><Check v-if="step > i + 1" :size="15" /><template v-else>{{
                i + 1
              }}</template></span
            >{{ label }}
          </div></template
        >
      </div>
      <p role="status" class="body" v-if="recovering">
        {{
          t('正在确认上次创建的活动…', 'Checking your previous registration…')
        }}
      </p>
      <p v-if="recoveryFailed" class="warning" role="alert">
        {{
          t(
            '暂时无法确认上次创建结果，请先重试。',
            'Unable to confirm your previous draw. Please try again.',
          )
        }}
        <button class="text" @click="recover">{{ t('重试', 'Retry') }}</button>
      </p>
      <Transition
        v-if="!recovering && !recoveryFailed"
        name="step"
        mode="out-in"
      >
        <form
          v-if="step === 1"
          key="setup"
          ref="setup"
          novalidate
          class="body"
          @submit.prevent="next"
        >
          <h2>
            <span class="symbol"><Ticket /></span
            >{{ t('活动信息', 'Draw details') }}
          </h2>
          <label
            >{{ t('B 站动态或视频链接', 'Bilibili post or video') }}<em>*</em>
            <div class="input">
              <TvMinimal /><input
                v-model="form.source"
                :aria-invalid="!!errors.source"
                :aria-describedby="errors.source ? 'source-error' : undefined"
                required
                maxlength="500"
                :placeholder="
                  t('粘贴动态链接、视频链接或 BV 号', 'Paste a URL or BV ID')
                "
              />
            </div>
            <small v-if="errors.source" id="source-error" class="field-error">{{
              errors.source
            }}</small>
          </label>
          <label
            >{{ t('活动名称', 'Draw title') }}<em>*</em>
            <div class="input">
              <input
                required
                v-model="form.title"
                :aria-invalid="!!errors.title"
                :aria-describedby="errors.title ? 'title-error' : undefined"
                maxlength="60"
                :placeholder="
                  t('例如，十万粉丝感谢祭', 'e.g. 100K subscriber giveaway')
                "
              /><small>{{ form.title.length }} / 60</small>
            </div>
            <small v-if="errors.title" id="title-error" class="field-error">{{
              errors.title
            }}</small>
          </label>
          <div
            class="prizes"
            :class="{ extra: i > 0 }"
            v-for="(p, i) of prizes"
            :key="i"
          >
            <div class="prize-name">
              <label :for="'prize-' + i">
                {{
                  i ? t('奖项 ', 'Prize ') + (i + 1) : t('奖品名称', 'Prize')
                }}
                <small>{{ t('选填', 'Optional') }}</small>
              </label>
              <button
                v-if="i"
                type="button"
                class="text remove"
                :aria-label="t('移除奖项 ', 'Remove prize ') + (i + 1)"
                @click="form.extraPrizes.splice(i - 1, 1)"
              >
                <X :size="15" />{{ t('移除', 'Remove') }}
              </button>
              <div class="input">
                <Gift /><input
                  :id="'prize-' + i"
                  v-model="p.name"
                  maxlength="60"
                  :aria-invalid="!!errors['prize' + i]"
                  :aria-describedby="
                    errors['prize' + i] ? 'prize-error-' + i : undefined
                  "
                  :placeholder="
                    i
                      ? t('输入奖品名称', 'Prize name')
                      : t('输入奖品名称，如京东卡', 'e.g. gift card')
                  "
                />
              </div>
              <small
                v-if="errors['prize' + i]"
                :id="'prize-error-' + i"
                class="field-error"
                >{{ errors['prize' + i] }}</small
              >
            </div>
            <div class="winning">
              <label :for="'count-' + i"
                >{{ t('中奖名额', 'Winning slots') }}<em>*</em></label
              >
              <SlotInput
                v-model="p.count"
                :id="'count-' + i"
                :error="errors['count' + i]"
                :label="
                  i
                    ? t('奖项 ', 'Prize ') + (i + 1) + t(' 中奖名额', ' slots')
                    : t('中奖名额', 'Winning slots')
                "
              />
            </div>
          </div>
          <div class="line spread add-prize">
            <button
              type="button"
              class="text"
              :disabled="rules.count + form.reserves >= 1000"
              @click="form.extraPrizes.push({ name: '', count: 1 })"
            >
              <Plus />{{ t('添加奖品', 'Add prize') }}
            </button>
            <small v-if="form.extraPrizes.length"
              >{{ t('按上方顺序分配，共 ', 'In order above · ')
              }}{{ rules.count }}{{ t(' 个中奖名额', ' winning slots') }}</small
            >
          </div>
          <div class="reserves">
            <div class="reserve-label">
              <label for="reserves"
                >{{ t('候补名额', 'Reserves') }}<em>*</em></label
              >
              <InfoTip :label="t('候补名额说明', 'About reserves')">{{
                t(
                  '所有奖品共用一份候补名单。中奖者放弃领奖时，可按顺序递补。无需候补时填 0。',
                  'All prizes share one reserve list. If a winner declines, offer the prize to the next reserve. Use 0 for none.',
                )
              }}</InfoTip>
            </div>
            <SlotInput
              id="reserves"
              v-model="form.reserves"
              :min="0"
              :error="errors.reserves"
              :label="t('候补名额', 'Reserves')"
            />
          </div>
          <fieldset class="closing">
            <legend>
              {{ t('参与截止时间', 'Participation closes') }}<em>*</em>
            </legend>
            <div
              class="closing-options"
              :class="{ custom: form.cutoff !== null }"
            >
              <button
                type="button"
                :aria-pressed="form.cutoff === null"
                @click="chooseCutoff(false)"
              >
                <Clock3 :size="16" />{{ t('现在截止', 'Close now') }}
              </button>
              <button
                type="button"
                :aria-pressed="form.cutoff !== null"
                @click="chooseCutoff(true)"
              >
                <CalendarClock :size="16" />{{ t('指定时间', 'Set a time') }}
              </button>
            </div>
            <Transition name="field-fold">
              <div v-if="form.cutoff !== null" class="field-fold">
                <div>
                  <DateTimeField
                    :error="errors.cutoff"
                    required
                    :label="t('参与截止时间', 'Participation closes')"
                    v-model="form.cutoff"
                  />
                </div>
              </div>
            </Transition>
            <small>{{
              form.cutoff === null
                ? t(
                    '确认创建时截止，随后即可获取名单。',
                    'Entries close when you create the draw. You can then collect the list.',
                  )
                : t(
                    '可选择已过去的截止时间，或选择未来时间提前预约。',
                    'Choose a past deadline or schedule a future closing time.',
                  )
            }}</small>
          </fieldset>
          <fieldset class="closing collection-choice">
            <legend>{{ t('名单获取方式', 'Participant list source') }}</legend>
            <div class="closing-options" :class="{ custom: !form.server }">
              <button
                type="button"
                :aria-pressed="form.server"
                @click="form.server = true"
              >
                <Server :size="16" />{{ t('服务器采集', 'Server') }}
              </button>
              <button
                type="button"
                :aria-pressed="!form.server"
                @click="form.server = false"
              >
                <Puzzle :size="16" />{{ t('本地插件', 'Extension') }}
              </button>
            </div>
            <small>{{
              form.server
                ? t(
                    '无需插件。服务器按公开规则筛选并直接锁定名单，主办方不能增删记录。核验关注需原帖作者扫码登录 B 站。',
                    'No extension needed. The server filters and locks entries without host edits. Follow checks require the author’s Bilibili sign-in.',
                  )
                : t(
                    '在本机用浏览器插件读取，或手动导入文件。核对后由你提交名单，B 站登录凭据留在本机。',
                    'Read with the extension or import a file, then review and submit. Bilibili credentials stay on your device.',
                  )
            }}</small>
          </fieldset>
          <fieldset v-if="form.server" class="closing">
            <legend>{{ t('开奖触发方式', 'Start collection') }}</legend>
            <div class="closing-options" :class="{ custom: !form.auto }">
              <button
                type="button"
                :aria-pressed="form.auto"
                @click="form.auto = true"
              >
                {{ t('自动开奖', 'Automatic') }}
              </button>
              <button
                type="button"
                :aria-pressed="!form.auto"
                @click="form.auto = false"
              >
                {{ t('手动启动', 'Manual start') }}
              </button>
            </div>
            <small>{{
              form.auto
                ? t(
                    '截止后服务器自动采集并锁定名单，创建后可关闭网页。采集失败时请回到管理页处理。',
                    'The server collects and locks entries after closing. You can close this tab. Return to manage the draw if collection fails.',
                  )
                : t(
                    '创建后在管理页选择立即采集或预约采集，锁定名单后自动开奖。',
                    'Start or schedule collection on the management page. The draw runs automatically once the list is locked.',
                  )
            }}</small>
          </fieldset>
          <fieldset v-if="automatic" class="closing">
            <legend>{{ t('开奖时间', 'Draw time') }}</legend>
            <div class="closing-options" :class="{ custom: fixed }">
              <button
                type="button"
                :aria-pressed="!fixed"
                @click="form.fixed = false"
              >
                {{ t('锁定后倒计时', 'After list lock') }}
              </button>
              <button type="button" :aria-pressed="fixed" @click="chooseFixed">
                {{ t('指定开奖时间', 'Fixed time') }}
              </button>
            </div>
            <template v-if="fixed">
              <DateTimeField
                v-model="form.drawTime"
                required
                :min="earliestDraw"
                :label="t('指定开奖时间', 'Scheduled draw time')"
                :error="errors.drawAt"
              />
              <small v-if="rules.drawAt && !errors.drawAt" aria-live="polite">
                {{ t('创建时锁定', 'Locked at creation') }} · drand quicknet #{{
                  roundFor(rules.drawAt, 0)
                }}
              </small>
              <small>{{
                t(
                  '请为采集和核验预留充足时间。若开奖前未锁定名单，本场将停止，不能补交或换轮。',
                  'Allow time for collection and verification. If the list is not locked in time, the draw stops. No late submissions or replacement round.',
                )
              }}</small>
            </template>
          </fieldset>
          <DrawTimingField
            v-if="!fixed"
            v-model:mode="form.mode"
            v-model:waits="form.waits"
            :error="errors.timing"
          />
          <RulesForm
            ref="filters"
            v-model="options"
            v-model:start="form.start"
            :errors="filterErrors"
            :video="rules.source.startsWith('BV')"
          />
          <div class="bottom">
            <small
              ><Clock3 :size="15" /> {{ t('本地时间', 'Local time') }} ·
              {{ Intl.DateTimeFormat().resolvedOptions().timeZone }}</small
            >
            <button class="primary" :disabled="busy">
              {{ t('下一步', 'Continue') }} <ArrowRight />
            </button>
          </div>
        </form>
        <form v-else key="review" @submit.prevent="submit" class="body">
          <h2>
            <span class="symbol"><FileCheck2 /></span
            >{{ t('确认并锁定规则', 'Confirm and lock rules') }}
          </h2>
          <p class="muted">
            {{
              review.auto
                ? t(
                    '创建后自动预约，截止后由服务器采集并锁定名单。读取不完整或登录失效时会暂停，请回到管理页处理。',
                    'Creation schedules collection. The server locks the list after closing. If records are incomplete or sign-in expires, return to the management page.',
                  )
                : review.collection
                  ? t(
                      '创建后无法切换为本地提交。请在管理页启动服务器采集。记录不完整时会暂停，名单锁定后自动进入开奖流程。',
                      'The list source is fixed. Start server collection on the management page. Incomplete reads pause the draw. Locking starts the countdown automatically.',
                    )
                  : review.filters?.followMode
                    ? t(
                        '到预定轮次后自动生成随机排名。请用原帖作者账号在管理页核验关注，完成后公布中奖名单。',
                        'The scheduled round determines the ranking. Sign in as the author and check follows on the management page to finalize winners.',
                      )
                    : t(
                        `同一原帖可发起多场抽奖，请分享本场专属链接。参与截止后即可核对名单，确认名单约 ${waitLabel(review)}后自动开奖。`,
                        `Each draw has its own link, even on the same post. Review the list once entries close. The draw runs automatically about ${waitLabel(review)} after you confirm the list.`,
                      )
            }}
          </p>
          <div class="row">
            {{ t('来源', 'Source') }}<b>{{ rules.source }}</b>
          </div>
          <PrizeSummary :rules="review" />
          <div class="row">
            {{ t('名单来源', 'List source')
            }}<b>{{
              review.collection
                ? t('服务器直接采集', 'Server collection')
                : t(
                    '主办方提交 · 本地插件或导入',
                    'Host submission · extension or file',
                  )
            }}</b>
          </div>
          <small>{{
            t(
              '创建后不能更改参与条件、截止时间、开奖方式、等待时长或已有奖项。确认名单前可公开追加奖项或推迟确认。',
              'Entry rules, closing time, draw timing and existing prizes are fixed. Before confirming the list you can add prizes or postpone confirmation publicly.',
            )
          }}</small>
          <RuleSummary :rules="review" />
          <div class="row">
            {{ t('参与截止', 'Entries close')
            }}<b>{{
              rules.cutoff === 'now'
                ? t('确认创建时', 'When created')
                : time(rules.cutoff)
            }}</b>
          </div>
          <div v-if="review.collection" class="row">
            {{ t('开奖触发方式', 'Start collection') }}
            <b>{{
              review.auto
                ? t('自动开奖', 'Automatic')
                : t('手动启动', 'Manual start')
            }}</b>
          </div>
          <p v-if="review.auto && review.filters?.follow" class="muted">
            {{
              t(
                '核验关注需要原帖作者在管理页扫码登录，登录最长有效 1 小时。',
                'For follow checks, the author must sign in on the management page. Sign-in lasts up to one hour.',
              )
            }}
          </p>
          <div class="row draw-timing">
            {{ t('开奖方式', 'Draw timing') }}<b>{{ timingLabel(review) }}</b>
          </div>
          <template v-if="review.drawAt">
            <div class="row draw-timing">
              {{ t('锁定随机数轮次', 'Fixed round') }}
              <b>drand quicknet #{{ roundFor(review.drawAt, 0) }}</b>
            </div>
            <small>{{
              t(
                '若名单未能在预定轮次前锁定，本场将停止，不能补交或换轮。',
                'If the list is not locked before this round, the draw stops. No late submissions or replacement round.',
              )
            }}</small>
          </template>
          <label
            >{{ t('创建邀请码（按需填写）', 'Invitation if required')
            }}<input type="password" v-model="invite" autocomplete="off"
          /></label>
          <p class="muted">
            {{ profileNotice(reactionsOnly(review.filters)) }}
          </p>
          <label class="check"
            ><input type="checkbox" v-model="agree" required /><span
              >{{
                t(
                  '我确认有权发起此活动，并将公开规则、入选 UID、记录 ID 和时间。',
                  'I am authorized and will publish rules, eligible UIDs, record IDs and times.',
                )
              }}<em>*</em></span
            ></label
          >
          <div class="bottom">
            <button
              type="button"
              class="text"
              @click="
                () => {
                  step = 1
                  agree = false
                }
              "
            >
              <ChevronLeft />{{ t('返回修改', 'Edit') }}</button
            ><button class="primary" :disabled="busy || !agree">
              <LockKeyhole />{{
                t('锁定规则并创建抽奖', 'Lock rules and create draw')
              }}
            </button>
          </div>
        </form>
      </Transition>
    </section>
    <aside>
      <section class="ticket">
        <div class="ticketTop">
          <div class="line">
            <Ticket :size="19" /> {{ t('奖券预览', 'Ticket preview')
            }}<span>{{ t('草稿', 'Draft') }}</span>
          </div>
          <h2>{{ form.title.trim() || t('未命名抽奖', 'Untitled draw') }}</h2>
          <Sparkles class="spark" />
        </div>
        <div class="ticketBody">
          <template v-if="form.prize.trim() || groups.length > 1">
            <div v-for="(p, i) of groups" :key="i">
              <Gift />{{ t('奖品', 'Prize') }}
              {{ groups.length > 1 ? i + 1 : '' }}
              <strong
                >{{ prizeTitle(p, i)
                }}<template v-if="groups.length > 1">
                  × {{ p.count }}</template
                ></strong
              >
            </div>
          </template>
          <div>
            <Users />{{ t('中奖名额', 'Winners')
            }}<strong :key="rules.count"
              >{{ rules.count || 0 }}{{ t(' 个', '') }}</strong
            >
          </div>
          <div>
            <Ticket />{{ t('候补名额', 'Reserves')
            }}<strong :key="form.reserves"
              >{{ form.reserves || 0 }}{{ t(' 个', '') }}</strong
            >
          </div>
          <div>
            <CalendarClock />{{ t('参与截止', 'Closes')
            }}<strong>{{
              form.cutoff === null
                ? t('确认创建时', 'When created')
                : form.cutoff.replace('T', ' ')
            }}</strong>
          </div>
          <div>
            <Clock3 />{{ t('开奖方式', 'Draw timing')
            }}<strong>{{ timingLabel(rules) }}</strong>
          </div>
        </div>
        <div class="tear"></div>
        <div class="stub">
          <span>BILI FAIR DRAW</span>
          <div></div>
        </div>
      </section>
    </aside>
  </div>
</template>
<style scoped>
.draw-timing {
  gap: 12px;
  flex-wrap: wrap;
}
.draw-timing b {
  margin-left: auto;
}
.add-prize {
  margin-top: 10px;
}
.prizes,
.reserves {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 136px;
  gap: 14px;
}
.prizes > * {
  min-width: 0;
}
.prize-name {
  position: relative;
}
.prize-name label,
.prize-name small:not(.field-error) {
  line-height: 21px;
}
.remove {
  position: absolute;
  top: 12px;
  right: 0;
  height: 32px;
  gap: 3px;
  font-size: 13px;
}
.reserves {
  margin-top: 14px;
  padding-top: 16px;
  align-items: center;
  border-top: 1px solid var(--border);
  row-gap: 0;
}
.reserve-label {
  display: flex;
  align-items: center;
}
.reserve-label label,
.reserves :deep(.spin) {
  margin: 0;
}
.reserves :deep(.field-error) {
  grid-column: 1/-1;
  text-align: right;
}
@media (max-width: 640px) {
  .prizes {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .winning {
    display: grid;
    grid-template-columns: 1fr 122px;
    align-items: center;
    margin-top: 10px;
    gap: 4px;
  }
  .winning label,
  .prizes :deep(.spin) {
    margin: 0;
  }
  .prizes :deep(.field-error) {
    grid-column: 1/-1;
  }
  .reserves {
    grid-template-columns: 1fr 122px;
    gap: 4px;
  }
}
.closing {
  min-width: 0;
  padding: 0;
  border: 0;
  margin: 19px 0 0;
}
.closing legend {
  font-size: 14px;
  font-weight: 550;
  padding: 0;
}
.closing-options {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  margin-top: 8px;
  padding: 4px;
  background: var(--minor);
  border-radius: 10px;
}
.closing-options::before {
  content: '';
  position: absolute;
  inset: 4px auto 4px 4px;
  width: calc(50% - 6px);
  border-radius: 7px;
  background: var(--field);
  box-shadow: 0 1px 4px #0002;
  z-index: -1;
  transition: transform 0.28s cubic-bezier(0.22, 0.8, 0.28, 1);
}
.closing-options.custom::before {
  transform: translateX(calc(100% + 4px));
}
.closing-options button {
  font-size: 14px;
  color: var(--muted);
  border-radius: 7px;
  min-height: 36px;
  gap: 6px;
}
.closing-options button[aria-pressed='true'] {
  color: var(--a);
  font-weight: 650;
}
.closing small {
  display: block;
  margin-top: 7px;
}
</style>
