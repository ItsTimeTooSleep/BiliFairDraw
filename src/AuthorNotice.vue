<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import {
  BadgeCheck,
  ExternalLink,
  Copy,
  Check,
  LoaderCircle,
  Link,
} from 'lucide-vue-next'
import { type Event as Draw, sourceOf } from '../core/protocol'
import { drawURL } from '../core/notices'
import { type Publication } from '../core/collection'
import { origin, request } from './client'
import { copy, error, t, time } from './ui'
import PaperDialog from './PaperDialog.vue'

const props = defineProps<{
  event: Draw
  owner: string | null
  publication?: Publication
  source: string
}>()
const dialog = ref<InstanceType<typeof PaperDialog>>()
const suggested = ref(''),
  separate = ref(false),
  checking = ref(false),
  copied = ref(false),
  message = ref(''),
  found = ref<Publication>()
const title = computed(() => t('验证原作者公示', 'Verify author announcement'))
const proof = computed(() => {
  const p = found.value ?? props.publication
  if (
    !p ||
    p.rulesHash !== props.event.rulesHash ||
    !/^https:\/\/(?:www\.bilibili\.com\/video\/BV[\da-zA-Z]{10}|t\.bilibili\.com\/[1-9]\d{0,19})(?:#reply\d+)?$/.test(
      p.url,
    )
  )
    return
  return p
})
let timer: number | undefined
watch(
  () => props.event.rulesHash,
  () => {
    found.value = undefined
    message.value = ''
    copied.value = false
    clearTimeout(timer)
  },
)
watch(separate, () => {
  message.value = ''
  clearTimeout(timer)
})
function open() {
  message.value = ''
  if (!checking.value) copied.value = false
  dialog.value?.open()
}
async function verify() {
  clearTimeout(timer)
  if (checking.value || !props.owner || proof.value) return
  const { id, rulesHash } = props.event
  const announcement = separate.value ? sourceOf(suggested.value) : undefined
  if (announcement !== undefined && !/^[1-9]\d{0,19}$/.test(announcement)) {
    message.value = t(
      '请粘贴原作者发布的公告动态链接。',
      'Paste the link to the author’s announcement post.',
    )
    return
  }
  checking.value = true
  message.value = ''
  try {
    const result = await request<{ publication?: Publication }>(
      'events/' + id + '/publication',
      { rulesHash, announcement },
      props.owner,
    )
    if (props.event.rulesHash !== rulesHash) return
    if (result.publication) found.value = result.publication
    else
      message.value = t(
        '还没找到完整链接。请检查发布账号和链接，稍后再试。',
        'Link not found. Check the posting account and the full link, then try again.',
      )
  } catch (e) {
    message.value = error(e)
  } finally {
    checking.value = false
  }
}
function schedule() {
  clearTimeout(timer)
  if (!separate.value && !proof.value && props.owner)
    timer = window.setTimeout(() => void verify(), 30000)
}
async function prepare() {
  copied.value = await copy(drawURL(props.event, origin))
  message.value = copied.value
    ? ''
    : t(
        '复制失败，请从「分享活动」手动复制完整链接。',
        'Copy the full link manually from Share draw.',
      )
  if (copied.value) schedule()
}
defineExpose({ schedule })
onUnmounted(() => clearTimeout(timer))
</script>
<template>
  <a
    v-if="proof"
    class="text author-proof"
    :href="proof.url"
    target="_blank"
    rel="noopener noreferrer"
    :title="
      'UID ' +
      proof.author +
      ' · ' +
      t('查见于', 'Observed') +
      ' ' +
      time(proof.observed)
    "
  >
    <BadgeCheck />{{ t('原作者已公示', 'Shared by author')
    }}<ExternalLink class="jump" />
  </a>
  <button
    v-else-if="owner"
    class="text author-trigger"
    aria-haspopup="dialog"
    @click="open"
  >
    <BadgeCheck />{{ t('验证公示', 'Verify post') }}
  </button>
  <small v-else class="unconfirmed">{{
    t('尚未核实原作者公示', 'Author announcement unverified')
  }}</small>
  <PaperDialog
    v-if="owner"
    ref="dialog"
    class="author-dialog"
    :aria-label="title"
  >
    <div class="intro-row">
      <svg class="doodle" viewBox="-51 -57 102 104" aria-hidden="true">
        <use href="#chick" transform="rotate(-8) scale(.68)" />
        <use href="#spark" transform="translate(34 -34) scale(.47)" />
      </svg>
      <h2>{{ proof ? t('原作者已公示', 'Shared by author') : title }}</h2>
    </div>
    <div v-if="proof" role="status">
      <p>
        {{
          t(
            '已在原作者发布的内容中找到本场活动链接。',
            'We found this draw’s link in the author’s post.',
          )
        }}
      </p>
      <p>UID {{ proof.author }} · {{ time(proof.observed) }}</p>
      <a
        class="primary confirm"
        :href="proof.url"
        target="_blank"
        rel="noopener noreferrer"
        >{{ t('查看原文', 'View announcement') }}<ExternalLink
      /></a>
    </div>
    <form v-else @submit.prevent="verify">
      <p>
        {{
          t(
            '让观众确认这场抽奖由原作者公示。跳过验证也能正常开奖。',
            'Show viewers that the author shared this draw. This step is optional.',
          )
        }}
      </p>
      <div
        class="destination"
        role="group"
        :aria-label="t('公示位置', 'Where you shared it')"
      >
        <button
          type="button"
          :aria-pressed="!separate"
          :disabled="checking"
          @click="separate = false"
        >
          {{ t('在原帖公示', 'Original post') }}
        </button>
        <button
          type="button"
          :aria-pressed="separate"
          :disabled="checking"
          @click="separate = true"
        >
          {{ t('另发动态', 'New post') }}
        </button>
      </div>
      <p class="guide">
        {{
          separate
            ? t(
                '用原作者账号发一条动态，将完整的活动链接单独放一行。',
                'Use the author’s account to share the full link on its own line in a new post.',
              )
            : t(
                props.event.rules.source.startsWith('BV')
                  ? '用原作者账号把活动链接发在视频评论区或简介里，链接单独占一行。'
                  : '用原作者账号把活动链接发在动态评论区或正文里，链接单独占一行。',
                'Use the author’s account to put the full link on its own line in a comment or the original post.',
              )
        }}
      </p>
      <div class="copy-row">
        <button type="button" class="secondary" @click="prepare">
          <Check v-if="copied" /><Copy v-else />{{
            copied
              ? t('已复制链接', 'Link copied')
              : t('复制公示链接', 'Copy draw link')
          }}
        </button>
        <a
          v-if="!separate"
          class="text"
          :href="source"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('打开原帖', 'Open post') }}<ExternalLink
        /></a>
      </div>
      <label v-if="separate"
        >{{ t('公告动态链接', 'Announcement URL')
        }}<span class="input"
          ><Link /><input
            v-model="suggested"
            :aria-label="t('公告动态链接', 'Announcement URL')"
            placeholder="https://t.bilibili.com/…"
            :disabled="checking"
            autocomplete="off" /></span
      ></label>
      <p v-else-if="!message" class="hint">
        {{
          copied
            ? t(
                '30 秒后会自动核对一次，也可以立即验证。',
                'We’ll check once in 30 seconds. You can also check now.',
              )
            : t(
                '会检查置顶评论和最近 3 页一级评论，评论较多时建议置顶。',
                'We check pinned comments and three pages of recent top-level comments.',
              )
        }}
      </p>
      <p v-if="message" role="alert">{{ message }}</p>
      <button type="submit" class="primary confirm" :disabled="checking">
        <LoaderCircle v-if="checking" class="spin" /><BadgeCheck v-else />{{
          checking ? t('正在核对…', 'Checking…') : t('验证公示', 'Verify post')
        }}
      </button>
    </form>
  </PaperDialog>
</template>
<style scoped>
.author-trigger,
.author-proof {
  min-height: 44px;
}
.author-proof {
  color: var(--ok);
}
.author-proof .jump {
  width: 14px;
}
.unconfirmed {
  font-size: 12px;
  color: var(--muted);
  font-weight: 400;
}
.author-dialog {
  width: min(92vw, 460px);
}
.intro-row,
.copy-row,
.destination {
  display: flex;
  align-items: center;
}
.intro-row {
  gap: 10px;
  padding-right: 32px;
}
.intro-row svg {
  width: 50px;
  height: 50px;
  flex: none;
}
.intro-row h2 {
  font-size: 20px;
  line-height: 1.3;
  margin: 0;
  overflow-wrap: anywhere;
}
p {
  margin: 10px 0 0;
}
.destination {
  padding: 4px;
  background: var(--minor);
  border: 1px solid var(--border);
  border-radius: 14px;
  margin: 18px 0 14px;
}
.destination button {
  flex: 1;
  min-height: 38px;
  color: var(--muted);
  font-weight: 600;
  font-size: 14px;
  border-radius: 10px;
  padding: 4px;
}
.destination [aria-pressed='true'] {
  color: var(--a);
  background: var(--paper);
  box-shadow: 0 1px 4px #392b2a26;
}
.guide,
label {
  color: var(--ink);
  font-size: 14px;
  line-height: 1.7;
}
label {
  display: block;
  font-weight: 600;
}
input {
  font-weight: 400;
}
.copy-row {
  flex-wrap: wrap;
  gap: 8px 17px;
  margin: 14px 0;
}
.copy-row a {
  min-height: 36px;
}
.hint {
  font-size: 12px;
}
.confirm {
  width: 100%;
  margin-top: 20px;
}
[role='alert'] {
  color: var(--warn);
  font-weight: 550;
}
@media (prefers-reduced-motion: no-preference) {
  .spin {
    animation: rotate 1s linear infinite;
  }
}
@keyframes rotate {
  to {
    transform: rotate(360deg);
  }
}
</style>
