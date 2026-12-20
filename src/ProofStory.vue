<script setup lang="ts">
import { vReveal } from './reveal'
import { computed, ref, nextTick } from 'vue'
import { ChevronDown, Download, Plus } from 'lucide-vue-next'
import { verifierUrl } from './client'
import { delaySeconds, quicknet } from '../core/protocol'
import { t } from './ui'
import PaperDialog from './PaperDialog.vue'
import ProofArt from './ProofArt.vue'

const chapters = computed(() => [
  {
    label: t('名单摘要', 'List hash'),
    title: t('给名单留个指纹', 'Fingerprint the list'),
    body: t(
      '参与截止后，系统把排好序的名单变成一串字符。开奖前保存这串字符，开奖后再对照一次，就能发现名单有没有变。',
      'After entries close, SHA-256 turns the ordered list into a fingerprint. Compare it with the hash you saved before the draw to spot changes.',
    ),
    tech: 'SHA-256',
    formula: [
      'listHash = H(entries)',
      `rulesHash = H(["BFD/2", id, chainHash, ${delaySeconds}, rules])`,
    ],
    detail: t(
      '每条公开记录保留 UID、记录 ID 和时间。默认每个 UID 取最早一条有效记录，按 UID 数值升序排列。逐条抽奖时，同一 UID 内再按时间和记录 ID 排序。',
      'Each entry contains a UID, record ID and time. By default only the earliest valid entry per UID counts. Entries are sorted by numeric UID, then by time and record ID when each comment counts.',
    ),
    limit: t(
      '规则摘要还包含活动 ID、quicknet 链哈希和等待秒数。核对规则时，请使用原帖活动链接中留存的规则摘要。',
      'The rules hash also binds the draw ID, quicknet chain hash and delay in seconds. Compare it with the hash in the original draw link.',
    ),
  },
  {
    label: t('时间戳', 'Timestamp'),
    title: t('给名单盖个时间戳', 'Date the fingerprint'),
    body: t(
      '第三方时间戳服务为活动编号、规则摘要和名单摘要一起盖章。核对签名，就能确认这组数据在盖章时已经存在。',
      'FreeTSA timestamps the draw ID and both hashes together. Its signature proves the combined digest already existed when the timestamp was issued.',
    ),
    tech: 'RFC 3161',
    formula: [
      'digest = H(["BFD/2", id, rulesHash, listHash])',
      'at = ceil(genTime)',
    ],
    detail: t(
      '验证器重算摘要，核对 RFC 3161 时间戳中的摘要、证书指纹、证书有效期和签名。签发时间向上取整到秒，必须晚于参与截止时间。',
      'The verifier checks the digest in the RFC 3161 token, the certificate fingerprint, its validity period and the signature. The issue time, rounded up to a whole second, must be after the entry deadline.',
    ),
    limit: t(
      '时间戳无法证明名单何时首次公开，也无法证明只提交过一次。开奖前请留存公示的摘要或名单快照。',
      'The timestamp cannot establish first publication or rule out other submissions. Save the published hash or snapshot before the draw.',
    ),
  },
  {
    label: t('公共随机数', 'Randomness'),
    title: t('开奖轮次，提前定好', 'Fix the beacon round'),
    body: t(
      '系统选定时间戳签发满 10 分钟时或之后的首个 drand 轮次。即使公布延迟，开奖也只能用这一轮的公共随机数。',
      'The protocol picks the first drand quicknet round at least 10 minutes after timestamping. Only that round’s verified randomness counts, even if it arrives late.',
    ),
    tech: 'drand · quicknet',
    formula: [
      `G = ${quicknet.genesis_time}`,
      `round = ceil((at + ${delaySeconds} − G) / ${quicknet.period}) + 1`,
    ],
    detail: t(
      'G 是 quicknet 的起始时间，单位为 Unix 秒。每 3 秒一轮。验证器从已签发的时间戳推导轮次，再用内置的 quicknet 公钥校验该轮的 BLS 签名和随机值。',
      'G is the quicknet genesis time in Unix seconds. Rounds are three seconds apart. The verifier derives the round from the timestamp and uses the pinned quicknet public key to check its BLS signature and randomness.',
    ),
    limit: t(
      '如果轮次不符或签名无效，证明就无法通过验证。更换数据来源时，也只能取回同一轮的数据。',
      'A different round or an invalid signature fails verification. Another relay can only supply the same round.',
    ),
  },
  {
    label: t('本地复算', 'Recompute'),
    title: t('自己算一遍，核对结果', 'Rebuild the ranking'),
    body: t(
      '开奖后打开活动详情，浏览器会用同一份规则、名单和公共随机数自动复算中奖和候补排名。你也可以导出证明，留着离线核对。',
      'Open the draw after it ends. Your browser automatically checks the winners and reserves using the same rules, entries and public randomness. Export the proof to check it offline later.',
    ),
    tech: 'SHA-256',
    formula: [
      'seed = H(["BFD/2", rulesHash, listHash, randomness])',
      'score = H([seed, uid])',
    ],
    detail: t(
      '逐条抽奖时，得分改用 H([seed, uid, id])，这里的 id 是评论 ID。同分时按 UID、评论 ID 数值从小到大排序。依次取出规定数量的中奖者和候补。',
      'When each comment counts, the score is H([seed, uid, id]), where id is the comment ID. Ties use ascending numeric UID and comment ID. The rules set the number of winners and reserves.',
    ),
    limit: t(
      '复算一致只能确认结果符合这份名单和规则。名单有没有漏人、互动条件是否满足，还要对照原帖和互动记录核查。',
      'Matching results establish consistency with the supplied rules and entries. Check the original post and interactions for omissions and eligibility.',
    ),
  },
])

const dialog = ref<InstanceType<typeof PaperDialog>>()
const detailIndex = ref(0)
const detail = computed(() => chapters.value[detailIndex.value])
async function showDetails(index: number) {
  detailIndex.value = index
  await nextTick()
  dialog.value?.open()
}
const story = ref<HTMLElement>()
function goTo(i: number) {
  const scene = story.value?.querySelectorAll('article')[i]
  scene?.focus({ preventScroll: true })
  scene?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth',
  })
}
defineExpose({ goTo })
</script>

<template>
  <section
    ref="story"
    class="story"
    :aria-label="t('验证原理', 'How verification works')"
  >
    <article
      v-for="(chapter, i) in chapters"
      :key="i"
      tabindex="-1"
      :class="['scene', 'scene-' + i]"
      :aria-labelledby="'step-' + i"
    >
      <div v-reveal class="copy">
        <div class="kicker">
          <b>0{{ i + 1 }}</b
          >{{ chapter.label }}
        </div>
        <h2 :id="'step-' + i">{{ chapter.title }}</h2>
        <p>{{ chapter.body }}</p>
        <div class="actions">
          <a
            v-if="i === chapters.length - 1"
            class="primary"
            :href="verifierUrl"
            download
            ><Download />{{
              t('下载离线验证器', 'Download offline verifier')
            }}</a
          >
          <button
            class="details"
            @click="showDetails(i)"
            aria-haspopup="dialog"
          >
            <Plus :size="17" />{{ t('查看技术细节', 'Technical details') }}
          </button>
        </div>
      </div>
      <ProofArt :step="i" />
      <button
        v-if="i + 1 < chapters.length"
        v-reveal
        class="down"
        @click="goTo(i + 1)"
      >
        {{ chapters[i + 1].label }}<ChevronDown :size="18" />
      </button>
    </article>
  </section>
  <PaperDialog
    ref="dialog"
    class="proof-details"
    aria-labelledby="detail-title"
  >
    <h2 id="detail-title">{{ detail.label }} · {{ detail.tech }}</h2>
    <p>{{ detail.detail }}</p>
    <div class="formula">
      <code v-for="line in detail.formula" :key="line">{{ line }}</code>
    </div>
    <p v-if="detailIndex !== 2">
      {{
        t(
          'H 表示先将数据编码为规范 JSON，再对 UTF-8 字节计算 SHA-256。',
          'H applies SHA-256 to the UTF-8 bytes of canonical JSON.',
        )
      }}
    </p>
    <p>{{ detail.limit }}</p>
  </PaperDialog>
</template>
<style scoped>
.copy.play > *,
.down.play {
  animation: unfold 0.76s var(--settle) backwards;
}
.copy.play h2 {
  animation-delay: 0.085s;
}
.copy.play p {
  animation-delay: 0.16s;
}
.copy.play .actions {
  animation-delay: 0.24s;
}
.copy.play .kicker b {
  animation: sticker 0.66s 0.05s var(--spring) backwards;
}
@keyframes sticker {
  from {
    rotate: -22deg;
    scale: 0.75;
  }
}
@keyframes unfold {
  from {
    opacity: 0;
    translate: 0 25px;
  }
}
.down.play svg {
  animation: point 0.74s 0.46s cubic-bezier(0.42, 0, 0.3, 1);
}
@keyframes point {
  55% {
    transform: translateY(4px);
  }
}
@supports (animation-timeline: view()) {
  .scene {
    view-timeline-name: --chapter;
  }
  .copy,
  .scene :deep(.proof-art) {
    animation: drift-through both;
    animation-timeline: --chapter;
  }
  .scene :deep(.proof-art) {
    animation-direction: reverse;
  }
  @keyframes drift-through {
    from {
      translate: 0 5svh;
    }
    46%,
    54% {
      translate: 0 0;
    }
    to {
      translate: 0 -5svh;
    }
  }
}
.scene {
  display: grid;
  position: relative;
  isolation: isolate;
  min-height: 100svh;
  padding: 72px 0 92px;
  grid-template-columns: 51% 43%;
  align-items: center;
  justify-content: space-between;
  outline: 0;
}
.scene::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0 calc(50% - 50cqw);
  background: var(--ground);
  clip-path: polygon(0 1%, 23% 0, 47% 1%, 71% 0, 100% 1%, 100% 100%, 0 100%);
}
.scene-0 {
  --ground: var(--story-pink);
}
.scene-0 .copy,
.scene-3 .copy {
  grid-area: 1 / 2;
}
.scene-1 {
  grid-template-columns: 43% 51%;
}
.scene-2 {
  --ground: var(--story-yellow);
  grid-template-columns: 100%;
  align-content: center;
  text-align: center;
  justify-items: center;
  gap: clamp(12px, 4vh, 50px);
}
.scene-2 .copy {
  max-width: 700px;
}
.scene-2 .kicker,
.scene-2 .actions {
  justify-content: center;
}
.kicker,
.actions {
  display: flex;
  align-items: center;
  gap: 14px;
}
.kicker {
  color: var(--a);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.kicker b {
  display: grid;
  place-content: center;
  border-radius: 55% 45% 48% 52%;
  width: 47px;
  height: 43px;
  background: #ff8580;
  border: 2px solid #482f2b;
  color: #401f1c;
  transform: rotate(-7deg);
  font:
    italic 800 21px/1.1 'Segoe UI',
    sans-serif;
  letter-spacing: -0.03em;
}
.scene-1 b {
  background: #ffda69;
  transform: rotate(6deg);
}
.scene-2 b {
  background: #88deca;
}
h2 {
  display: block;
  font-size: clamp(33px, 3.65vw, 49px);
  font-weight: 850;
  line-height: 1.3;
  letter-spacing: -0.012em;
  margin: 22px 0 18px;
  text-wrap: balance;
}
.copy p {
  color: var(--muted);
  line-height: 1.95;
  font-size: clamp(16px, 1.3vw, 19px);
  text-wrap: balance;
}
.actions {
  flex-wrap: wrap;
  margin-top: 22px;
  gap: 14px 24px;
}
.details {
  min-height: 44px;
  font-size: 15px;
  font-weight: 650;
  color: var(--a);
}
.details svg {
  transition: transform 0.3s;
}
.details:hover svg {
  transform: rotate(90deg);
}
.down {
  position: absolute;
  bottom: 24px;
  justify-self: center;
  min-height: 44px;
  font-size: 14px;
  color: var(--muted);
}
.down:hover {
  transform: translateY(3px);
}
@media (max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px) {
  .scene {
    grid-template-columns: 100%;
    align-content: center;
    justify-items: center;
    gap: 22px;
    padding: 52px 0 78px;
    text-align: center;
  }
  .scene .copy {
    max-width: 580px;
    grid-area: 1 / 1;
  }
  .kicker,
  .actions {
    justify-content: center;
  }
  .actions {
    margin-top: 12px;
  }
  .down {
    bottom: 12px;
  }
  .scene-3 .actions {
    margin-top: 22px;
  }
}
@media (max-width: 570px) {
  .kicker {
    font-size: 14px;
    gap: 10px;
  }
  .kicker b {
    width: 39px;
    height: 36px;
    font-size: 18px;
  }
  h2 {
    font-size: clamp(26px, 7vw, 34px);
    margin: 16px 0 12px;
  }
  .copy p {
    font-size: 15px;
    line-height: 1.82;
  }
  .details {
    font-size: 14px;
  }
  .scene-3 .actions {
    column-gap: 14px;
  }
}
.proof-details h2 {
  padding-right: 40px;
  font-size: clamp(20px, 4vw, 26px);
  margin: 0;
  line-height: 1.35;
  text-wrap: balance;
}
.proof-details p {
  margin-top: 14px;
  font-size: 14px;
}
.proof-details[open] :is(h2, p, .formula) {
  animation: unfold 0.42s 0.045s var(--settle) backwards;
}
.proof-details[open] p {
  animation-delay: 0.09s;
}
.proof-details[open] .formula {
  animation-delay: 0.14s;
}
.proof-details[open] .formula ~ p {
  animation-delay: 0.19s;
}
.formula {
  margin-top: 16px;
  background: var(--wash);
  border-radius: 14px;
  padding: 16px;
  color: var(--a);
}
.formula code + code {
  margin-top: 6px;
}
</style>
