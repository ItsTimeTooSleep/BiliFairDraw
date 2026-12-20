<script setup lang="ts">
import { useRouter } from 'vue-router'
import { drawLocation } from './drawLinks'
import { computed, ref, reactive, watch } from 'vue'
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
} from 'lucide-vue-next'
import {
  now,
  registerDraw,
  sourceOf,
  validate,
  check,
  type Event,
  type CreateRules,
  type Prize,
} from '../core/protocol.ts'
import {
  defaults,
  reactionsOnly,
  needsReactions,
  type Filters,
} from '../core/filters.ts'
import RulesForm from './RulesForm.vue'
import RuleSummary from './RuleSummary.vue'
import PrizeSummary from './PrizeSummary.vue'
import SlotInput from './SlotInput.vue'
import { prizeTitle } from './prizes'
import { request } from './client'
import { t, local, time, busy, run } from './ui'
const router = useRouter()
const step = ref(1),
  invite = ref(''),
  agree = ref(false)
const options = ref<Filters>({
  ...structuredClone(defaults),
  ...JSON.parse(sessionStorage.options || 'null'),
})
watch(options, () => (sessionStorage.options = JSON.stringify(options.value)), {
  deep: true,
})
const form = reactive({
  title: '',
  source: '',
  prize: '',
  extraPrizes: [],
  count: 1,
  reserves: 0,
  cutoff: null,
  ...JSON.parse(sessionStorage.draft || '{}'),
}) as {
  title: string
  source: string
  prize: string
  extraPrizes: Prize[]
  count: number
  reserves: number
  cutoff: string | null
}
watch(form, () => (sessionStorage.draft = JSON.stringify(form)))
let lastCustom = ''
function chooseCutoff(custom: boolean) {
  if (form.cutoff) lastCustom = form.cutoff
  form.cutoff = custom ? lastCustom || local(now() + 86400) : null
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
      exclude: f.exclude,
    }
  if (JSON.stringify(f) === JSON.stringify(defaults)) return undefined
  return { ...f, keyword: f.keyword.trim(), blocked: f.blocked.trim() }
})
const groups = computed(() => [
  { name: form.prize.trim(), count: Number(form.count) },
  ...form.extraPrizes.map((p) => ({
    name: p.name.trim(),
    count: Number(p.count),
  })),
])
const rules = computed<CreateRules>(() => ({
  count: groups.value.reduce((sum, p) => sum + p.count, 0),
  ...(form.extraPrizes.length ? { extraPrizes: groups.value.slice(1) } : {}),
  reserves: form.reserves,
  ...(configured.value ? { filters: configured.value } : {}),
  title: form.title.trim(),
  source: sourceOf(form.source),
  prize: form.prize.trim(),
  cutoff: form.cutoff === null ? 'now' : Date.parse(form.cutoff) / 1000,
}))
const review = computed(() => registerDraw(rules.value).rules)
function next() {
  run(async () => {
    if (reactionsOnly(options.value) && !needsReactions(options.value))
      throw Error('actions')
    if (rules.value.source.startsWith('BV') && needsReactions(options.value))
      throw Error('video')
    registerDraw(rules.value)
    step.value = 2
    window.scrollTo({ top: 0 })
  })
}
async function submit() {
  await run(async () => {
    const { id } = registerDraw(rules.value)
    const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
    const storage = 'owner.' + id
    const owner =
      localStorage.getItem(storage) ||
      localStorage.getItem('pending.' + id) ||
      key
    localStorage.setItem('pending.' + id, owner)
    const e = await request<Event>('events', rules.value, owner, invite.value)
    await validate(e)
    const expected = registerDraw(rules.value, e.registered)
    check(e.rulesHash === expected.rulesHash && !e.snapshot, 'mismatch')
    localStorage.setItem(storage, owner)
    localStorage.setItem('rules.' + e.id, e.rulesHash)
    localStorage.removeItem('pending.' + e.id)
    sessionStorage.removeItem('draft')
    sessionStorage.removeItem('options')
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
      <Transition name="step" mode="out-in">
        <form v-if="step === 1" key="setup" class="body" @submit.prevent="next">
          <h2>
            <span class="symbol"><Ticket /></span
            >{{ t('活动信息', 'Draw details') }}
          </h2>
          <label
            >{{ t('B 站动态或视频链接', 'Bilibili post or video') }}<em>*</em>
            <div class="input">
              <TvMinimal /><input
                v-model="form.source"
                required
                maxlength="500"
                :placeholder="
                  t('粘贴动态链接、视频链接或 BV 号', 'Paste a URL or BV ID')
                "
              /></div
          ></label>
          <label
            >{{ t('活动名称', 'Draw title') }}<em>*</em>
            <div class="input">
              <input
                required
                v-model="form.title"
                maxlength="60"
                :placeholder="
                  t('例如，十万粉丝感谢祭', 'e.g. 100K subscriber giveaway')
                "
              /><small>{{ form.title.length }} / 60</small>
            </div></label
          >
          <div class="prizes">
            <label
              >{{ t('奖品名称', 'Prize') }}
              <small>{{ t('选填', 'Optional') }}</small>
              <div class="input">
                <Gift /><input
                  v-model="form.prize"
                  maxlength="60"
                  :placeholder="t('输入奖品名称，如京东卡', 'e.g. gift card')"
                /></div
            ></label>
            <label
              >{{ t('中奖名额', 'Winning slots') }}
              <SlotInput
                v-model="form.count"
                :label="t('中奖名额', 'Winning slots')"
              />
            </label>
            <label
              >{{ t('候补名额', 'Reserves') }}
              <SlotInput
                v-model="form.reserves"
                :min="0"
                :label="t('候补名额', 'Reserves')"
              />
            </label>
          </div>
          <div class="prizes extra" v-for="(p, i) of form.extraPrizes" :key="i">
            <label
              >{{ t('奖项', 'Prize') }} {{ i + 2 }}
              <small>{{ t('选填', 'Optional') }}</small>
              <div class="input">
                <Gift /><input
                  v-model="p.name"
                  maxlength="60"
                  :placeholder="t('输入奖品名称', 'Prize name')"
                />
              </div>
            </label>
            <label
              >{{ t('中奖名额', 'Winning slots') }}
              <SlotInput
                v-model="p.count"
                :label="
                  t('奖项 ', 'Prize ') + (i + 2) + t(' 中奖名额', ' slots')
                "
              />
            </label>
            <button
              type="button"
              class="text remove"
              @click="form.extraPrizes.splice(i, 1)"
            >
              <X />{{ t('移除', 'Remove') }}
            </button>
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
          <fieldset class="closing">
            <legend>
              {{ t('参与截止时间', 'Participation closes') }}<em>*</em>
            </legend>
            <div class="closing-options">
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
            <input
              v-if="form.cutoff !== null"
              type="datetime-local"
              required
              :aria-label="t('参与截止时间', 'Participation closes')"
              v-model="form.cutoff"
            />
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
          <RulesForm v-model="options" :video="rules.source.startsWith('BV')" />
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
              t(
                '每条动态或视频只能发起一次抽奖。参与截止后即可核对名单，确认名单约 10 分钟后自动开奖。',
                'One draw per post. Review the list once entries close. The draw runs automatically about 10 minutes after you confirm the list.',
              )
            }}
          </p>
          <div class="row">
            {{ t('来源', 'Source') }}<b>{{ rules.source }}</b>
          </div>
          <PrizeSummary :rules="review" />
          <small>{{
            t(
              '创建后不能更改参与条件、截止时间或已有奖项。确认名单前可公开追加奖项或推迟确认。',
              'Entry rules, closing time and existing prizes are fixed. Before confirming the list you can add prizes or postpone confirmation publicly.',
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
          <label
            >{{ t('创建邀请码（按需填写）', 'Invitation if required')
            }}<input type="password" v-model="invite" autocomplete="off"
          /></label>
          <label class="check"
            ><input type="checkbox" v-model="agree" required />{{
              t(
                '我确认有权发起此活动，并将公开规则、入选 UID、记录 ID 和时间。',
                'I am authorized and will publish rules, eligible UIDs, record IDs and times.',
              )
            }}</label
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
.add-prize {
  margin-top: 10px;
}
.extra {
  align-items: end;
}
.remove {
  height: 45px;
  justify-self: start;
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
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  margin-top: 8px;
  padding: 4px;
  background: var(--minor);
  border-radius: 10px;
}
.closing-options button {
  font-size: 14px;
  color: var(--muted);
  border-radius: 7px;
  min-height: 36px;
  gap: 6px;
}
.closing-options button[aria-pressed='true'] {
  background: var(--field);
  color: var(--a);
  box-shadow: 0 1px 4px #0001;
  font-weight: 650;
}
.closing small {
  display: block;
  margin-top: 7px;
}
</style>
