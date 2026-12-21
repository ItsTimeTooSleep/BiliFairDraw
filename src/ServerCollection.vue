<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { Server, QrCode, LogOut, Clock3 } from 'lucide-vue-next'
import QrcodeVue from 'qrcode.vue'
import {
  maxAttempts,
  type BiliSession,
  type CollectionReport,
} from '../core/collection'
import { confirmAfter, type Event as Draw } from '../core/protocol'
import { followBefore, reactionsOnly } from '../core/filters'
import { request } from './client'
import { profileNotice } from './profiles'
import { t, time, error } from './ui'

const props = defineProps<{
  draw: Draw
  owner: string
  current: number
  report?: CollectionReport
}>()
const emit = defineEmits<{ refresh: [] }>()
const reviewing = computed(() => !!props.draw.result?.review?.next)
const awaitingRank = computed(() => !!props.draw.snapshot && !props.draw.result)
const scheduled = computed(() => props.report?.state === 'scheduled')
const active = computed(() =>
  ['scheduled', 'running', 'reviewing'].includes(props.report?.state ?? ''),
)
const needsLogin = computed(
  () =>
    awaitingRank.value ||
    reviewing.value ||
    followBefore(props.draw.rules.filters),
)
const earliest = computed(() =>
  Math.max(props.draw.rules.cutoff + 1, confirmAfter(props.draw.rules)),
)
const path = 'events/' + props.draw.id + '/'
const session = ref<BiliSession>({ state: 'off' })
const logged = computed(() => session.value.state === 'connected')
const qr = ref('')
const submitting = ref(false)
const problem = ref('')
const started = ref(false)
let generation = 0
let timer: ReturnType<typeof setTimeout>
onUnmounted(() => {
  generation++
  clearTimeout(timer)
})
watch(
  () => props.report,
  () => {
    started.value = false
  },
)
watch(
  () => props.current,
  (n) => {
    if (session.value.expires && n >= session.value.expires) {
      generation++
      clearTimeout(timer)
      qr.value = ''
      session.value = { state: 'expired' }
    }
  },
)
async function auth(action: 'login' | 'session' | 'logout', poll = false) {
  const attempt = ++generation
  clearTimeout(timer)
  problem.value = ''
  if (!poll) submitting.value = true
  try {
    const data = await request<BiliSession>(
      path + action,
      { poll },
      props.owner,
    )
    if (attempt !== generation) return
    session.value = data
    qr.value = data.url || (poll ? qr.value : '')
    if (qr.value && (data.state === 'waiting' || data.state === 'scanned')) {
      timer = setTimeout(() => auth('session', true), 2500)
    } else qr.value = ''
  } catch (err) {
    if (attempt !== generation) return
    qr.value = ''
    problem.value = error(err)
  } finally {
    submitting.value = false
  }
}
void auth('session')
async function start() {
  submitting.value = true
  problem.value = ''
  try {
    await request(
      path + 'collect',
      {
        rulesHash: props.draw.rulesHash,
        authenticated: logged.value,
        publish: true,
      },
      props.owner,
    )
    started.value = true
    emit('refresh')
  } catch (err) {
    problem.value = error(err)
    if ((err as Error).message === 'expired')
      session.value = { state: 'expired' }
  } finally {
    submitting.value = false
  }
}
const exhausted = computed(
  () =>
    !props.draw.snapshot &&
    props.report?.state === 'failed' &&
    (props.report.attempts ?? 0) >= maxAttempts,
)
const issue = computed(() => {
  const code = props.report?.error
  if (!code || exhausted.value) return ''
  if (code === 'author')
    return t(
      '请断开当前账号，使用原帖作者的 B 站账号扫码。',
      'Disconnect and scan as the original author.',
    )
  if (
    [
      'roundClosed',
      'few',
      'entriesLimit',
      'reactionLimit',
      'expiredDraw',
      'profileSize',
      'timestamp',
      'expired',
      'limited',
      'interrupted',
      'followTime',
      'pageChanged',
    ].includes(code)
  )
    return error(Error(code))
  if (code.startsWith('partial') || code === 'emptySource')
    return t(
      '未能读全互动记录，名单尚未锁定。请检查原帖或稍后重试。',
      'Some records are missing. The list remains open. Check the post or retry later.',
    )
  return t(
    '未能完成读取。请检查 B 站登录状态，稍后重试。',
    'Could not finish reading records. Check your Bilibili sign-in and try later.',
  )
})
</script>
<template>
  <div class="server-task">
    <h2>
      <Server :size="20" />{{
        reviewing || awaitingRank
          ? t('服务器核验关注', 'Server follow checks')
          : t('服务器采集', 'Server collection')
      }}
    </h2>
    <p class="muted">
      {{
        awaitingRank
          ? t(
              '生成排名后，服务器会用原帖作者的登录状态按顺序核验。若届时未登录，可再扫码继续。',
              'After ranking, the server checks follows as the post author. If signed out, scan again to resume.',
            )
          : reviewing
            ? t(
                '由服务器按随机排名核验关注。中断后会从上次的位置继续。',
                'The server checks follows in rank order and resumes where it stopped.',
              )
            : t(
                '服务器读取原帖，按已公开的规则筛选，直接锁定并公示入选记录的 UID、记录 ID 和时间。启动后可关闭网页。',
                'The server reads the post, applies the published rules and locks the list. Eligible UIDs, record IDs and times become public. You can close the page after starting.',
              )
      }}
    </p>
    <div
      v-if="
        (!active && !exhausted) ||
        logged ||
        qr ||
        (scheduled &&
          (report?.authenticated || draw.rules.filters?.followMode) &&
          current < earliest)
      "
      class="account"
    >
      <div class="line spread">
        <b>{{
          logged
            ? session.name + ' · UID ' + session.uid
            : needsLogin
              ? t('请登录原帖作者账号', 'Sign in as the author')
              : t('B 站账号（可选）', 'Bilibili account (optional)')
        }}</b>
        <button
          v-if="logged || qr"
          class="text"
          :disabled="submitting"
          @click="auth('logout')"
        >
          <LogOut :size="16" />{{
            logged ? t('断开登录', 'Disconnect') : t('取消扫码', 'Cancel')
          }}
        </button>
        <button
          v-else
          class="secondary"
          :disabled="submitting"
          @click="auth('login')"
        >
          <QrCode :size="17" />{{ t('扫码登录 B 站', 'Sign in via QR') }}
        </button>
      </div>
      <small v-if="logged"
        >{{ t('本次登录到期时间', 'Sign-in expires') }} ·
        {{ time(session.expires!) }}</small
      >
      <small v-else>{{
        t(
          '扫码后，B 站会显示服务器所在地的登录记录。登录凭据仅在服务器内存中为本活动保留，最长 1 小时，可随时断开。',
          'Scanning signs you in at the server location. Credentials are kept in server memory for this draw only, for up to one hour. Disconnect anytime.',
        )
      }}</small>
      <div v-if="qr" class="qr">
        <QrcodeVue
          :value="qr"
          :size="168"
          :margin="4"
          level="M"
          render-as="svg"
          role="img"
          :aria-label="t('B 站登录二维码', 'Bilibili sign-in QR code')"
        />
        <p role="status">
          {{
            session.state === 'scanned'
              ? t('已扫码，请在 B 站 App 中确认', 'Confirm in the Bilibili app')
              : t('用哔哩哔哩 App 扫码登录', 'Scan with the Bilibili app')
          }}
        </p>
      </div>
      <small v-if="session.state === 'expired'">{{
        t(
          '登录或二维码已过期，请重新扫码。',
          'Sign-in or QR code expired. Scan again.',
        )
      }}</small>
    </div>
    <p
      v-if="
        scheduled &&
        draw.rules.auto &&
        report?.authenticated &&
        (!logged || earliest >= session.expires!)
      "
      class="warning"
    >
      {{
        t(
          '开奖前核验关注需要原帖作者账号。请在采集前一小时内扫码，未登录将暂停采集。',
          'Pre-draw follow checks require the author to sign in within an hour of collection. Otherwise collection pauses.',
        )
      }}
    </p>
    <p v-if="problem || issue" role="alert" class="warning">
      {{ problem || issue }}
    </p>
    <p v-if="exhausted" role="alert" class="warning">
      {{ error(Error('attemptsExhausted')) }}
    </p>
    <p
      role="status"
      v-else-if="!awaitingRank && (active || started)"
      class="line"
    >
      <Clock3 :size="18" />{{
        scheduled && current < earliest
          ? t('已预约采集', 'Scheduled') + ' · ' + time(earliest)
          : reviewing
            ? t('正在按排名核验关注…', 'Checking follows in order…')
            : t('正在采集并锁定名单…', 'Collecting and locking the list…')
      }}
    </p>
    <template
      v-else-if="
        !awaitingRank && (!draw.rules.auto || report?.state === 'failed')
      "
    >
      <p v-if="!logged && !needsLogin && !qr" class="muted">
        {{
          t(
            '未登录时以访客身份读取公开记录。',
            'Signed out, the server reads publicly visible records as a guest.',
          )
        }}
      </p>
      <p v-if="!reviewing && draw.rules.filters?.followMode" class="muted">
        {{
          t(
            '生成排名后需要原帖作者登录。登录过期时，请回到此页扫码继续核验。',
            'The author must be signed in for follow checks after ranking. Return here to sign in if necessary.',
          )
        }}
      </p>
      <p
        v-if="logged && !reviewing && earliest >= session.expires!"
        class="warning"
      >
        {{
          t(
            '预约时间晚于本次登录有效期。请在临近采集时登录。',
            'Sign-in will expire first. Return closer to collection time.',
          )
        }}
      </p>
      <p v-if="!reviewing" class="muted">
        {{ profileNotice(reactionsOnly(draw.rules.filters)) }}
      </p>
      <button
        class="primary"
        :disabled="
          submitting ||
          !!qr ||
          (needsLogin && !logged) ||
          (logged && !reviewing && earliest >= session.expires!)
        "
        @click="start"
      >
        {{
          reviewing
            ? t('继续核验关注', 'Resume checks')
            : current < earliest
              ? t('预约采集并锁定', 'Schedule collection and lock')
              : t('开始采集并锁定名单', 'Collect and lock list')
        }}
      </button>
    </template>
  </div>
</template>
<style scoped>
.server-task {
  display: grid;
  gap: 16px;
  font-size: 14px;
  overflow-wrap: anywhere;
  grid-template-columns: minmax(0, 1fr);
}
.server-task h2 {
  margin: 0;
}
.account {
  border-radius: 14px;
  background: var(--minor);
  padding: 14px;
  display: grid;
  gap: 10px;
}
.account b {
  min-width: 0;
}
.qr {
  text-align: center;
}
.qr svg {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
}
.server-task .primary {
  justify-self: start;
  white-space: normal;
  max-width: 100%;
}
</style>
