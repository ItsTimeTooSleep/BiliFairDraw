<script setup lang="ts">
import { ref } from 'vue'
import {
  ArrowRight,
  Gift,
  Search,
  ShieldCheck,
  ChevronDown,
  TicketCheck,
} from 'lucide-vue-next'
import ProofStory from './ProofStory.vue'
import GuideTrail from './GuideTrail.vue'
import DrawMachine from './DrawMachine.vue'
import { vReveal } from './reveal'
import { t } from './ui'
import ExtensionHelp from './ExtensionHelp.vue'
const story = ref<InstanceType<typeof ProofStory>>()

function followPointer(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  const heading = event.currentTarget as HTMLElement
  const { offsetX, offsetY } = event
  // Anchor one highlight across the individual animated words in either language.
  const words = [...heading.querySelectorAll<HTMLElement>('.word')]
  const origins = words.map((word) => [
    offsetX - word.offsetLeft,
    offsetY - word.offsetTop,
  ])
  words.forEach((word, i) => {
    const [x, y] = origins[i]
    word.style.setProperty('--spot', x + 'px ' + y + 'px')
  })
}
</script>

<template>
  <div class="landing">
    <section class="hero">
      <div class="lead" v-reveal>
        <div class="eyebrow">
          <TicketCheck :size="21" />{{
            t('开源 · B 站互动抽奖', 'Open source · Bilibili giveaways')
          }}
        </div>
        <h1>
          <span class="intro-line">{{
            t('B 站抽奖，', 'Bilibili draws')
          }}</span>
          <span
            class="promise"
            @pointerenter="followPointer"
            @pointermove="followPointer"
          >
            <span
              v-for="(part, i) in t(
                '人|人|可|验|证',
                'anyone| can| verify',
              ).split('|')"
              :key="part + i"
              class="word"
              :style="{ '--i': i }"
              >{{ part }}</span
            >
            <svg
              class="marker"
              viewBox="0 0 420 30"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <mask
                  id="marker-ink"
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="420"
                  height="30"
                >
                  <path
                    class="ink"
                    pathLength="1"
                    d="M0 21Q208 0 420 11"
                    stroke="white"
                    stroke-width="23"
                    fill="none"
                  />
                </mask>
              </defs>
              <g mask="url(#marker-ink)" fill="#ffcb51">
                <path
                  d="M3 18Q84 7 181 5C240 3 315 2 373 6Q407 8 418 11L415 12L419 14Q365 10 312 12C198 11 107 17 5 26L7 24L1 24Z"
                />
                <path
                  opacity=".64"
                  d="M11 15Q94 5 228 3Q112 7 9 17ZM18 27Q195 10 354 14Q176 14 18 28Z"
                />
              </g>
              <path
                class="return"
                d="M405 13C358 11 190 17 118 25Q94 27 85 30L92 24Q247 7 405 12Z"
                fill="#ffb83b"
              />
            </svg>
            <svg
              class="rays"
              aria-hidden="true"
              viewBox="0 0 52 50"
              fill="none"
              stroke="currentColor"
              stroke-width="6"
              stroke-linecap="round"
            >
              <path d="M6 23 12 5M22 30 40 15M29 44 48 41" />
            </svg>
          </span>
        </h1>
        <p>
          {{
            t(
              '从评论、点赞或转发中抽出幸运观众。开奖后，人人都能在自己的设备上核对中奖名单。',
              'Pick winners from comments, likes or reposts. After the draw, anyone can check the results on their own device.',
            )
          }}
        </p>
        <div class="choices">
          <RouterLink class="primary" to="/create"
            ><Gift />{{ t('发起抽奖', 'Create a draw') }}<ArrowRight
          /></RouterLink>
          <RouterLink class="secondary" to="/draws"
            ><Search />{{ t('查找活动', 'Find a draw') }}</RouterLink
          >
        </div>
      </div>
      <DrawMachine />
      <button v-reveal class="discover" @click="story?.goTo(0)">
        {{ t('抽奖是怎么验证的？', 'How does verification work?')
        }}<ChevronDown :size="21" />
      </button>
    </section>
    <ProofStory ref="story" />
    <GuideTrail />
    <section class="paths">
      <div v-reveal>
        <Gift />
        <div>
          <h2>{{ t('我是主办方', 'For hosts') }}</h2>
          <p>
            {{
              t(
                '设置互动和关注条件，用扩展读取 B 站互动记录，筛选参与名单。',
                'Set the entry rules and use the extension to collect eligible interactions on Bilibili.',
              )
            }}
          </p>
          <ExtensionHelp />
          <RouterLink class="text role-link" to="/guide"
            >{{ t('查看 UP 主指南', 'Host guide') }}<ArrowRight
          /></RouterLink>
        </div>
      </div>
      <div v-reveal>
        <ShieldCheck />
        <div>
          <h2>{{ t('我是参与者', 'For participants') }}</h2>
          <p>
            {{
              t(
                '无需安装扩展。打开活动，用 UID 查找自己的参与记录和中奖结果。',
                'Open a draw and look up your UID to see your entries and results. No extension required.',
              )
            }}
          </p>
          <RouterLink class="text" to="/draws"
            >{{ t('进入活动大厅', 'Browse draws') }}<ArrowRight
          /></RouterLink>
          <RouterLink class="text role-link" to="/guide?role=guest"
            >{{ t('查看参与者指南', 'Participant guide') }}<ArrowRight
          /></RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 45% 55%;
  align-items: center;
  position: relative;
  min-height: calc(100svh - var(--bar-height));
  padding-block: 54px 104px;
}
.landing {
  --settle: cubic-bezier(0.18, 0.84, 0.26, 1);
  --spring: cubic-bezier(0.21, 0.92, 0.3, 1.22);
}
@media (prefers-reduced-motion: no-preference) {
  .landing :deep(.reveal:not(.play):not(:focus-within)) {
    opacity: 0;
  }
}
.lead.play > .eyebrow,
.lead.play .intro-line,
.lead.play .promise,
.lead.play > p,
.lead.play .choices,
.discover.play,
.paths > .play > svg,
.paths > .play h2,
.paths > .play p,
.paths > .play :deep(.text) {
  animation: lift 0.72s var(--settle) backwards;
}
.lead.play .intro-line,
.paths > .play h2 {
  animation-delay: 0.07s;
}
.lead.play .promise,
.paths > .play p {
  animation-delay: 0.14s;
}
.lead.play > p,
.paths > .play :deep(.text) {
  animation-delay: 0.22s;
}
.lead.play .choices {
  animation-delay: 0.31s;
}
.discover.play {
  animation-delay: 0.42s;
}
@keyframes lift {
  from {
    opacity: 0;
    translate: 0 24px;
  }
}
@supports (animation-timeline: view()) {
  .lead,
  .hero :deep(.machine) {
    animation: recede var(--settle) both;
    animation-timeline: view();
    animation-range: exit 0% exit 100%;
  }
  .hero :deep(.machine) {
    --travel: 54px;
  }
  @keyframes recede {
    to {
      translate: 0 var(--travel, -32px);
      opacity: 0.45;
    }
  }
}
.choices .secondary svg,
.paths > div > svg {
  transition: transform 0.46s var(--spring);
}
.choices .secondary:hover svg {
  transform: translate(-2px, -1px) rotate(-14deg) scale(1.1);
}
.paths > div:hover > svg {
  transform: rotate(7deg) translateY(-4px);
}
.choices .primary:hover svg:first-child {
  transform: rotate(-12deg);
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--a);
  font-size: 15px;
  letter-spacing: 0.06em;
  font-weight: 700;
}
.eyebrow svg {
  transform: rotate(-12deg);
  stroke-width: 2.3;
}
h1 {
  font-size: clamp(54px, 6.25vw, 84px);
  font-weight: 800;
  letter-spacing: 0.005em;
  margin: 22px 0 36px;
  line-height: 1.18;
  -webkit-text-stroke: 0.012em;
}
.intro-line {
  display: block;
}
.promise {
  display: inline-block;
  white-space: nowrap;
  position: relative;
  color: var(--headline);
}
.word {
  display: inline-block;
  white-space: pre;
  pointer-events: none;
}
@media (hover: hover) and (forced-colors: none) {
  @supports (background-clip: text) {
    .word {
      --hues: #ffb329, #fa6b32 35%, #ed4250 68%, #cf316a;
      background-image: radial-gradient(
        ellipse 2.6em 1.7em at var(--spot, center),
        var(--hues)
      );
      background-clip: text;
      transition: color 0.34s var(--settle);
    }
    :global(.dark .promise .word) {
      --hues: #ffe478, #ffac65 35%, #ff827b 68%, #ff84ae;
    }
    .promise:hover .word {
      color: transparent;
    }
  }
}
.promise svg {
  position: absolute;
  pointer-events: none;
  margin: 0;
}
.marker {
  width: 101%;
  height: 0.32em;
  bottom: -0.27em;
  left: -0.5%;
  overflow: visible;
}
.rays {
  width: 0.54em;
  right: -0.5em;
  top: -0.19em;
  transform-origin: 0 100%;
}
.ink {
  stroke-dasharray: 1;
}
.play .ink {
  animation: write 0.55s 0.46s var(--settle) backwards;
}
.play .return {
  animation: retrace 0.34s 0.84s var(--settle) backwards;
}
@keyframes write {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes retrace {
  from {
    clip-path: inset(0 0 0 100%);
  }
  to {
    clip-path: inset(0);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .lead.play .word {
    animation: wave 0.54s calc(0.38s + var(--i) * 55ms) var(--settle);
  }
  .lead.play .rays {
    animation: accent 0.63s 0.65s var(--spring) backwards;
  }
  @keyframes wave {
    30% {
      transform: translateY(-0.09em) rotate(-1.4deg);
      color: var(--a);
    }
    65% {
      transform: translateY(0.016em);
    }
  }
  @keyframes accent {
    from {
      opacity: 0;
      transform: scale(0.2) rotate(-16deg);
    }
    62%,
    100% {
      opacity: 1;
      transform: scale(1);
    }
  }
}
:lang(en) h1 {
  letter-spacing: -0.028em;
  -webkit-text-stroke: 0;
  font-size: clamp(36px, 4.6vw, 64px);
  line-height: 1.1;
}
:lang(en) .marker {
  bottom: -0.34em;
}
.lead p {
  max-width: 25em;
  color: var(--muted);
  font-size: clamp(16px, 1.35vw, 19px);
  line-height: 1.9;
  text-wrap: balance;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 34px;
}
.discover {
  position: absolute;
  bottom: 24px;
  justify-self: center;
  flex-direction: column;
  min-height: 48px;
  gap: 4px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}
.discover.play svg {
  animation: nudge 0.88s 1.36s cubic-bezier(0.45, 0, 0.25, 1);
  color: var(--headline);
}
@keyframes nudge {
  50% {
    transform: translateY(5px);
  }
}
.paths {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: clamp(54px, 7vw, 100px) 0;
  gap: 9%;
  border-bottom: 1px solid var(--border);
}
.paths > div {
  display: flex;
  align-items: start;
  gap: 22px;
}
.paths > div > svg {
  color: var(--a);
  background: var(--wash);
  width: 54px;
  height: 54px;
  padding: 13px;
  border-radius: 50%;
  transform: rotate(-8deg);
}
.paths p {
  line-height: 1.8;
  color: var(--muted);
  margin: 8px 0;
}
.paths :deep(.text) {
  min-height: 44px;
  font-size: 15px;
}
.paths .role-link {
  display: flex;
  width: fit-content;
}
@media (max-width: 980px) {
  .choices {
    gap: 10px;
  }
  .choices a {
    font-size: 15px;
    padding-inline: 14px;
  }
  .eyebrow {
    font-size: 13px;
  }
}
@media (max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px) {
  .hero {
    grid-template-columns: 100%;
    justify-items: center;
    align-content: center;
    text-align: center;
    padding-block: 42px 76px;
    gap: 32px;
  }
  .lead p {
    max-width: 26em;
    margin-inline: auto;
  }
  .choices,
  .eyebrow {
    justify-content: center;
  }
  .paths {
    grid-template-columns: 100%;
    gap: 32px;
  }
  .paths > div {
    gap: 14px;
  }
  .discover {
    bottom: 14px;
  }
}
@media (max-width: 570px) {
  .hero {
    padding-block: 28px 68px;
    gap: 24px;
  }
  h1 {
    font-size: clamp(43px, 12.4vw, 60px);
    margin: 12px 0 21px;
    line-height: 1.13;
  }
  :lang(en) h1 {
    font-size: clamp(30px, 9vw, 45px);
  }
  .lead p {
    font-size: 15px;
    line-height: 1.75;
    max-width: 22em;
  }
  .choices {
    margin-top: 20px;
  }
  .choices a {
    padding-inline: 12px;
    font-size: 14px;
    gap: 5px;
  }
  .discover {
    font-size: 13px;
    gap: 0;
  }
  .paths > div > svg {
    width: 43px;
    height: 43px;
    padding: 10px;
  }
}
@media (max-width: 380px) {
  .choices .primary svg:last-child {
    display: none;
  }
}
</style>
