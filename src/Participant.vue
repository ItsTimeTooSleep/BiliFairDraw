<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Copy,
  Crown,
  ExternalLink,
  ChevronDown,
  UserRound,
} from 'lucide-vue-next'
import type { Entry } from '../core/protocol.ts'
import type { PreviewProfile } from '../core/profiles.ts'
import { sourceURL } from './drawLinks'
import { copy, t, time } from './ui'
import InfoTip from './InfoTip.vue'

const props = defineProps<{
  entry: Entry
  profile?: PreviewProfile
  source: string
  comments: boolean
  award?: string
  reserve?: boolean
}>()
const expanded = ref(false)
const excerpt = ref<HTMLElement>()
const truncated = ref(false)
const collapsing = ref(false)
let motion: Animation | undefined
watch(
  [excerpt, () => props.profile?.text],
  ([el], _, cleanup) => {
    if (!el) return
    const observer = new ResizeObserver(() => {
      if (!expanded.value && !collapsing.value)
        truncated.value = el.scrollHeight > el.clientHeight
    })
    observer.observe(el)
    cleanup(() => {
      observer.disconnect()
      motion?.cancel()
      collapsing.value = false
    })
  },
  { flush: 'post' },
)
function toggleComment() {
  const el = excerpt.value
  if (!el || !truncated.value) return
  const from = el.getBoundingClientRect().height
  motion?.cancel()
  expanded.value = !expanded.value
  collapsing.value = false
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // Keep the full text visible until the last frame of the collapse.
  collapsing.value = !expanded.value
  const to = expanded.value
    ? el.scrollHeight + 'px'
    : props.award
      ? '3lh'
      : '1lh'
  motion = el.animate([{ height: from + 'px' }, { height: to }], {
    duration: 240,
    fill: 'both',
    easing: 'cubic-bezier(.22,.75,.25,1)',
  })
  motion.onfinish = () => {
    collapsing.value = false
    motion?.cancel()
  }
}
const failed = ref(false)
watch(
  () => props.profile?.avatar,
  () => (failed.value = false),
)
const space = computed(() => 'https://space.bilibili.com/' + props.entry.uid)
const link = computed(() => sourceURL(props.source) + '#reply' + props.entry.id)
</script>
<template>
  <article class="person" :class="{ 'winner-card': award, reserve }">
    <div v-if="award" class="award">{{ award }}</div>
    <div class="person-body">
      <a
        class="face"
        :href="space"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="t('打开个人空间', 'View profile') + ' · ' + entry.uid"
      >
        <img
          v-if="profile?.avatar && !failed"
          :src="profile.avatar"
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          @error="failed = true"
        />
        <UserRound v-else :size="20" />
      </a>
      <div class="identity">
        <div
          class="who"
          v-if="profile?.name || profile?.level !== undefined || profile?.vip"
        >
          <a
            v-if="profile?.name"
            :href="space"
            target="_blank"
            rel="noopener noreferrer"
            >{{ profile.name }}</a
          >
          <span
            v-if="profile?.level !== undefined || profile?.vip"
            class="badges"
          >
            <span v-if="profile.level !== undefined" class="level"
              >LV{{ profile.level }}</span
            >
            <span v-if="profile.vip" class="vip">
              <Crown :size="12" aria-hidden="true" />{{ t('大会员', 'VIP') }}
            </span>
          </span>
        </div>
        <button
          class="uid"
          :aria-label="t('复制 UID', 'Copy UID') + ' ' + entry.uid"
          @click="copy(entry.uid)"
        >
          UID {{ entry.uid }} <Copy :size="12" />
        </button>
      </div>
      <button
        v-if="award && profile?.name"
        class="mention text"
        @click="copy('@' + profile.name)"
      >
        {{ t('复制 @', 'Copy @') }}
      </button>
      <div v-if="comments" class="comment">
        <InfoTip
          v-if="profile?.text"
          :disabled="!truncated || expanded || collapsing"
        >
          <template #control="{ bindings }">
            <component
              :is="truncated ? 'button' : 'div'"
              class="excerpt"
              v-bind="bindings"
              :aria-expanded="truncated ? expanded : undefined"
              @click="toggleComment"
            >
              <span
                ref="excerpt"
                :class="{ clamped: !expanded && !collapsing }"
                >{{ profile.text }}</span
              >
              <ChevronDown v-if="truncated" :size="15" />
            </component>
          </template>
          <template #default>{{ profile.text }}</template>
        </InfoTip>
        <div class="when">
          <time>{{ time(entry.time) }}</time>
          <a :href="link" target="_blank" rel="noopener noreferrer"
            >{{ t('原评论', 'Comment') }}<ExternalLink :size="12"
          /></a>
          <span>ID {{ entry.id }}</span>
        </div>
      </div>
    </div>
  </article>
</template>
<style scoped>
.person {
  container-type: inline-size;
  overflow-wrap: anywhere;
  padding: 14px 4px;
  font-size: 14px;
}
.person + .person:not(.winner-card) {
  border-top: 1px solid var(--border);
}
.winner-card {
  background: var(--minor);
  border: 1px solid var(--border);
  border-radius: 15px;
  padding: 16px 18px;
  animation: appear 0.32s var(--delay, 0s) backwards;
}
.winner-card.reserve {
  background: var(--paper);
}
.award {
  color: var(--a);
  font-weight: 750;
  margin-bottom: 10px;
}
.reserve .award {
  color: var(--muted);
}
.person-body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px 12px;
}
.face {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--wash);
  color: var(--a);
  overflow: hidden;
}
.winner-card .face {
  width: 48px;
  height: 48px;
}
.face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.who,
.when {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}
.who {
  font-weight: 700;
  font-size: 15px;
}
.winner-card .who {
  font-size: 17px;
}
.who a,
.uid {
  min-width: 0;
  max-width: 100%;
  text-align: left;
  justify-content: flex-start;
}
.badges,
.vip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.level,
.vip {
  font-size: 10px;
  line-height: 1.45;
  padding: 0 4px;
  border-radius: 4px;
  color: var(--a);
  background: var(--wash);
  letter-spacing: 0.02em;
}
.vip {
  gap: 3px;
  color: light-dark(#a82455, #ffbed6);
  background: light-dark(#ffe5ef, #592c40);
  font-size: 11px;
}
.uid {
  font-size: 13px;
  min-height: 24px;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}
.who + .uid,
.when {
  color: var(--muted);
  font-size: 12px;
}
.mention {
  background: var(--wash);
  padding: 7px 10px;
  border-radius: 9px;
}
.comment {
  grid-column: 2/-1;
  min-width: 0;
}
.excerpt {
  font-size: 14px;
  line-height: 1.65;
  text-align: left;
  justify-content: space-between;
  width: 100%;
  padding: 4px 0;
  align-items: baseline;
}
.excerpt:hover:not(:disabled),
.excerpt:active:not(:disabled) {
  transform: none;
}
.excerpt span {
  display: block;
  white-space: pre-wrap;
  min-width: 0;
  overflow: hidden;
}
.excerpt .clamped {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}
.winner-card .excerpt .clamped {
  -webkit-line-clamp: 3;
}
.excerpt svg {
  transition: transform 0.24s ease;
}
.excerpt[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
.when {
  gap: 3px 12px;
}
.when a {
  color: var(--a);
  gap: 3px;
  min-height: 24px;
}
@container (min-width:490px) {
  .person:not(.winner-card) .person-body {
    grid-template-columns: auto minmax(140px, 0.8fr) minmax(0, 1.25fr);
  }
  .person:not(.winner-card) .comment {
    grid-column: 3;
  }
}
@container (max-width:340px) {
  .comment {
    grid-column: 1/-1;
  }
  .person-body {
    column-gap: 8px;
  }
  .winner-card .face {
    width: 36px;
    height: 36px;
  }
  .mention {
    padding: 6px;
    font-size: 12px;
  }
  .winner-card .who {
    font-size: 15px;
  }
}
</style>
