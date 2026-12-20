<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import GuideArt from './GuideArt.vue'
import { guideLink, stages } from './guideSteps'
import { t } from './ui'
import { vReveal } from './reveal'
</script>
<template>
  <section class="trail" aria-labelledby="trail-title">
    <h2 id="trail-title">
      {{ t('一场公平抽奖，怎么做？', 'How do you run a fair draw?') }}
    </h2>
    <ol v-reveal.once>
      <li
        v-for="([title, caption], i) in stages"
        :key="i"
        :style="{ '--i': i }"
      >
        <RouterLink :to="guideLink(i + 1)" draggable="false">
          <span class="sketch">
            <svg
              v-if="i < stages.length - 1"
              viewBox="0 0 100 48"
              class="thread"
              aria-hidden="true"
              preserveAspectRatio="none"
            >
              <path d="M2 34Q50 -15 96 30" stroke-dasharray="5 7" />
              <path d="M82 31l15 1-2-14" />
            </svg>
            <GuideArt :step="i + 1" />
          </span>
          <b>{{ title }}</b>
          <span>{{ caption }}</span>
        </RouterLink>
      </li>
    </ol>
    <RouterLink to="/guide" class="secondary"
      >{{ t('查看完整操作指南', 'Read the full guide') }}<ArrowRight
    /></RouterLink>
  </section>
</template>
<style scoped>
.trail {
  padding: clamp(56px, 7vw, 104px) 0;
  text-align: center;
  border-bottom: 1px solid var(--border);
}
h2 {
  display: block;
  font-size: clamp(24px, 3vw, 42px);
  text-wrap: balance;
}
ol {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  list-style: none;
  padding: 0;
  margin: 40px 0 44px;
}
li a {
  display: flex;
  flex-direction: column;
  gap: 5px;
  border-radius: 14px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.65;
  padding: 0 7px 8px;
  text-wrap: balance;
}
b {
  color: var(--ink);
  font-size: clamp(17px, 1.4vw, 21px);
}
a:is(:hover, :focus-visible) b {
  color: var(--a);
}
.sketch {
  display: block;
  position: relative;
  width: 100%;
}
.guide-art {
  margin: auto;
  width: min(80%, 143px);
  transition: transform 0.36s var(--spring);
}
a:is(:hover, :focus-visible) .guide-art {
  transform: translateY(-6px) rotate(-4deg) scale(1.07);
}
.thread {
  position: absolute;
  left: 88%;
  top: 21%;
  width: 32%;
  height: 32%;
  fill: none;
  stroke: var(--brand);
  stroke-width: 3.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.thread path {
  vector-effect: non-scaling-stroke;
  stroke-width: 2.2;
}
li:nth-child(even) .thread {
  transform: scaleY(-1);
  top: 41%;
}
.play .sketch {
  animation: arrive 0.55s calc(0.12s * var(--i)) var(--spring) backwards;
}
.play .thread {
  animation: trace 0.35s calc(0.12s * var(--i) + 0.23s) ease-out backwards;
}
@keyframes trace {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.84);
  }
}
@media (max-width: 940px) {
  ol {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    row-gap: 22px;
  }
  li:nth-child(3) .thread {
    display: none;
  }
}
@media (max-width: 560px) {
  ol {
    grid-template-columns: 1fr 1fr;
    margin: 26px 0;
    row-gap: 15px;
  }
  .guide-art {
    max-width: 116px;
  }
  li:nth-child(3) .thread {
    display: block;
  }
  li:nth-child(even) .thread {
    display: none;
  }
  li a {
    font-size: 13px;
    padding-inline: 4px;
  }
}
</style>
