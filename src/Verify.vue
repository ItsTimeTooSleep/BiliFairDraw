<script setup lang="ts">
import { shallowRef, ref } from 'vue'
import {
  FileCheck2,
  Upload,
  ShieldCheck,
  Play,
  FileJson,
  ArrowRight,
  Download,
} from 'lucide-vue-next'
import {
  verify,
  checkPrior,
  hash,
  validate,
  check,
  type Event as Draw,
} from '../core/protocol.ts'
import { example } from '../core/example.ts'
import { t, time, error, busy } from './ui'
import { reasonLabel } from './cancellation'
import Result from './Result.vue'
import ChangeHistory from './ChangeHistory.vue'
import { timingLabel } from './drawTiming'
import PrizeSummary from './PrizeSummary.vue'
import NoticeCheck from './NoticeCheck.vue'
const event = shallowRef<Draw>(),
  snapshot = shallowRef<Draw>(),
  prior = shallowRef<Draw>(),
  pin = ref(''),
  failed = ref(false),
  demo = ref(false),
  message = ref(''),
  drag = ref(false)
let input: Draw | undefined
async function read(f: File) {
  check(f.size < 40000000)
  return JSON.parse(await f.text())
}
async function load(f?: File, sample = false) {
  if (busy.value) return
  busy.value = true
  event.value = undefined
  snapshot.value = undefined
  failed.value = false
  message.value = ''
  demo.value = sample
  input = undefined
  try {
    if (sample) {
      prior.value = undefined
      pin.value = ''
    }
    input = sample ? await example() : await read(f!)
    await run()
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
async function run() {
  event.value = undefined
  snapshot.value = undefined
  failed.value = false
  message.value = ''
  if (!input) return
  try {
    if (!input.result) {
      const original = await validate(input)
      if (original.cancellation) {
        check(!prior.value, 'changed')
        snapshot.value = original
        return
      }
      check(original.snapshot || original.rules.drawAt)
      if (prior.value) {
        check(!prior.value.result, 'changed')
        checkPrior(original, prior.value)
      }
      snapshot.value = original
      message.value = !original.snapshot
        ? t(
            '已核对预定时间、轮次和规则哈希。名单尚未锁定。',
            'Scheduled time, round and rules hash checked. The list is not yet locked.',
          )
        : t(
            '快照核对通过。请导入开奖证明以复算中奖结果。',
            'Snapshot hash matches. Load a signed proof to verify the result.',
          )
      return
    }
    event.value = await verify(input, prior.value)
  } catch (e: any) {
    failed.value = true
    if (['changed', 'unavailable'].includes(e.message)) message.value = error(e)
  }
}
function drop(e: DragEvent) {
  drag.value = false
  const file = e.dataTransfer?.files[0]
  if (file) load(file)
}
async function choose(e: Event, early = false) {
  const el = e.target as HTMLInputElement,
    f = el.files?.[0]
  el.value = ''
  if (!f || busy.value) return
  if (!early) return load(f)
  busy.value = true
  try {
    const earlier = await read(f)
    if (earlier.result) await verify(earlier)
    else await validate(earlier)
    check(
      (earlier.snapshot && (!earlier.result || earlier.result.review)) ||
        (earlier.rules.drawAt && !earlier.cancellation && !earlier.result),
    )
    prior.value = earlier
    pin.value = f.name
    await run()
  } catch {
    prior.value = undefined
    pin.value = ''
    event.value = undefined
    snapshot.value = undefined
    failed.value = true
    message.value = t(
      '请提供定时开奖规则、冻结快照或先前保存的关注核验证明。',
      'Choose fixed draw rules, a frozen snapshot or an earlier follow check proof.',
    )
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="layout">
    <section class="panel body">
      <h2>
        <span class="symbol"><FileCheck2 /></span
        >{{ t('验证开奖证明', 'Verify a proof') }}
      </h2>
      <label
        class="drop upload"
        :class="{ drag }"
        @dragover.prevent="drag = true"
        @dragleave.prevent="drag = false"
        @drop.prevent="drop"
      >
        <Upload :size="30" /><b>{{
          t('选择或拖入证明文件', 'Choose or drop a proof file')
        }}</b
        ><small>BiliFairDraw · JSON</small
        ><input
          type="file"
          accept=".json"
          @change="choose($event)"
          :disabled="busy"
      /></label>
      <div class="line spread">
        <label class="text upload"
          ><FileJson />{{
            pin ||
            t(
              '对照定时开奖规则、早期快照或核验记录（可选）',
              'Compare fixed draw rules, a snapshot or earlier checks (optional)',
            )
          }}<input
            type="file"
            accept=".json"
            @change="choose($event, true)"
            :disabled="busy" /></label
        ><button
          v-if="pin"
          class="text"
          @click="
            () => {
              pin = ''
              prior = undefined
              run()
            }
          "
        >
          {{ t('移除', 'Clear') }}</button
        ><button class="text" :disabled="busy" @click="load(undefined, true)">
          <Play />{{ t('体验示例', 'Try example') }}
        </button>
      </div>
      <p v-if="busy">{{ t('正在复算…', 'Verifying…') }}</p>
      <p v-if="failed || message" :class="failed ? 'warning' : 'success'">
        {{
          message ||
          t(
            '验证未通过。请检查文件格式、名单、随机轮次及排名是否与原始记录一致。',
            'Verification failed. Check file format, participant list, round and ranking.',
          )
        }}
      </p>
      <p v-if="snapshot?.snapshot" class="muted">
        {{ t('FreeTSA 时间戳已验证', 'FreeTSA timestamp verified') }} · drand
        quicknet #{{ snapshot.round }} · {{ timingLabel(snapshot.rules) }}
      </p>
      <template v-if="snapshot">
        <div v-if="snapshot.cancellation" class="warning">
          <b>{{ snapshot.rules.title }} · {{ t('已取消', 'Cancelled') }}</b>
          <p>
            {{ time(snapshot.cancellation.at) }} ·
            {{ reasonLabel(snapshot.cancellation.reason) }}
          </p>
          <p>{{ snapshot.cancellation.detail }}</p>
          <p>
            {{
              t(
                '已核对规则和记录格式。取消原因和时间由主办方和服务提供，请与公开日志核对。',
                'Rules and record format checked. Compare the reported reason and time with the public log.',
              )
            }}
          </p>
          <code>{{ hash(snapshot) }}</code>
        </div>
        <p v-if="!snapshot.snapshot && snapshot.rules.drawAt" class="muted">
          {{ timingLabel(snapshot.rules) }} · drand quicknet #{{
            snapshot.round
          }}
        </p>
        <PrizeSummary :rules="snapshot.rules" />
        <ChangeHistory :event="snapshot" />
        <NoticeCheck v-if="!snapshot.cancellation" :event="snapshot" />
      </template>
      <template v-if="event"
        ><p v-if="demo" class="tag">
          {{
            t(
              '演示 · 虚构名单、真实时间戳与公共随机数',
              'Demo · Synthetic entries with a real timestamp and beacon',
            )
          }}
        </p>
        <Result
          :event="event"
          :pinned="!!prior"
          :pinned-rules="!!prior && !prior.snapshot"
        >
          <template #notice><NoticeCheck :event="event" /></template>
        </Result>
      </template>
    </section>
    <aside class="panel body">
      <h2><ShieldCheck />{{ t('验证范围', 'Verification scope') }}</h2>
      <h3>{{ t('01　规则和名单', '01　Rules and list') }}</h3>
      <p class="muted">
        {{
          t(
            '重算规则和名单哈希，可与原帖、置顶评论或开奖前的快照核对。',
            'Check hashes against the original post, pinned comment or a pre-draw snapshot.',
          )
        }}
      </p>
      <h3>{{ t('02　公共随机数', '02　Randomness') }}</h3>
      <p class="muted">
        {{
          t(
            '先验证 FreeTSA 时间戳，再核对开奖轮次与 quicknet 签名。',
            'Verify the FreeTSA timestamp first. Then check the round and quicknet signature.',
          )
        }}
      </p>
      <h3>{{ t('03　中奖与候补', '03　Final ranking') }}</h3>
      <p class="muted">
        {{
          t(
            '按规则复算排名与递补顺序。关注状态需独立核实。',
            'Replay ranking and substitutions. Check follow status independently.',
          )
        }}
      </p>
    </aside>
  </div>
</template>
