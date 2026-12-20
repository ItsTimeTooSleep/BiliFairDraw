<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ShieldCheck,
  PencilLine,
  Eye,
} from 'lucide-vue-next'
import GuideArt from './GuideArt.vue'
import { guideLink, stages } from './guideSteps'
import { chapters } from './guideCopy'
import { verifierUrl } from './client'
import { t } from './ui'

const route = useRoute()
const guest = computed(() => route.query.role === 'guest')
const step = computed(() => {
  const value = Number(route.query.step)
  return Number.isInteger(value) && value >= 1 && value <= stages.value.length
    ? value
    : 1
})
const current = computed(() => chapters.value[step.value - 1])
const instructions = computed(() =>
  guest.value ? current.value.guest : current.value.host,
)
const sheet = ref<HTMLElement>()
const backwards = ref(false)
watch(step, async (n, old) => {
  backwards.value = n < old
  const paging = sheet.value?.contains(document.activeElement)
  await nextTick()
  if (paging) {
    sheet.value?.focus({ preventScroll: true })
    if ((sheet.value?.getBoundingClientRect().top ?? 0) < 0)
      sheet.value?.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }
})
</script>
<template>
  <section class="guide">
    <h1>
      {{ t('一场', 'A guide to ')
      }}<span
        >{{ t('公平抽奖', 'fair draws')
        }}<svg
          aria-hidden="true"
          viewBox="0 0 240 18"
          preserveAspectRatio="none"
        >
          <path
            fill="#ffcd55"
            d="M1 9Q134 -4 238 6l-5 2 6 4Q115 9 3 18l4-6Z"
          /></svg></span
      >{{ t('，怎么做？', '') }}
    </h1>
    <div
      class="roles"
      :class="{ guest }"
      role="group"
      :aria-label="t('选择你的身份', 'Choose your role')"
    >
      <RouterLink
        v-for="(label, i) in [
          t('我是 UP 主', 'I’m hosting'),
          t('我是参与者', 'I’m entering'),
        ]"
        :key="i"
        replace
        :to="guideLink(step, !!i)"
        :aria-current="guest === !!i ? 'true' : undefined"
      >
        <svg class="doodle" aria-hidden="true" viewBox="0 0 100 100">
          <use
            v-if="!i"
            href="#chick"
            transform="translate(50 58)"
            stroke-width="6"
          />
          <use
            v-else
            href="#bunny"
            transform="translate(50 68) scale(.36)"
            stroke-width="15"
          /></svg
        >{{ label }}
      </RouterLink>
    </div>
    <div class="book">
      <ol class="index" :aria-label="t('抽奖步骤', 'Draw steps')">
        <li v-for="([title], i) in stages" :key="i">
          <RouterLink
            replace
            :to="guideLink(i + 1, guest)"
            :aria-current="step === i + 1 ? 'step' : undefined"
          >
            <b>{{ i + 1 }}</b><span>{{ title }}</span>
          </RouterLink>
        </li>
      </ol>
      <article
        ref="sheet"
        tabindex="-1"
        aria-labelledby="topic"
        class="sheet"
        :class="{ backwards }"
      >
        <div class="lesson play" :key="step" aria-live="polite">
          <div class="heading">
            <div>
              <div class="eyeline">
                {{ t('第 ' + step + ' 步', 'Step ' + step) }}<i />{{
                  stages[step - 1][0]
                }}
              </div>
              <h2 id="topic">{{ instructions[0] }}</h2>
            </div>
            <GuideArt :step="step" />
          </div>
          <div class="instructions" :key="String(guest)">
            <strong
              ><Eye v-if="guest" /><PencilLine v-else />{{
                guest
                  ? t('独立见证', 'Independent checks')
                  : t('推荐操作', 'Recommended actions')
              }}</strong
            >
            <ul>
              <li v-for="(item, i) in instructions.slice(1)" :key="i">
                {{ item }}
              </li>
            </ul>
            <a v-if="step === 6" class="text" :href="verifierUrl" download
              ><Download />{{
                t('下载离线验证器', 'Download offline verifier')
              }}</a
            >
          </div>
          <aside>
            <strong
              ><ShieldCheck />{{
                t('系统保障', 'What the system checks')
              }}</strong
            >
            <p>{{ current.system }}</p>
          </aside>
        </div>
        <div class="turn">
          <RouterLink
            v-if="step > 1"
            class="text"
            replace
            :to="guideLink(step - 1, guest)"
            ><ArrowLeft />{{ t('上一步', 'Back') }}</RouterLink
          >
          <span v-else>01 / 0{{ stages.length }}</span>
          <RouterLink
            v-if="step < stages.length"
            class="secondary"
            replace
            :to="guideLink(step + 1, guest)"
            >{{ t('下一步', 'Next') }}<ArrowRight
          /></RouterLink>
          <RouterLink v-else class="primary" :to="guest ? '/draws' : '/create'"
            >{{
              guest
                ? t('查找活动', 'Find a draw')
                : t('发起抽奖', 'Create a draw')
            }}<ArrowRight
          /></RouterLink>
        </div>
      </article>
    </div>
  </section>
</template>
<style scoped>
.guide {
  max-width: 1000px;
  margin: clamp(32px, 4vw, 58px) auto 80px;
}
h1 {
  text-align: center;
  font-size: clamp(26px, 3.6vw, 48px);
  line-height: 1.32;
  text-wrap: balance;
}
h1 span {
  display: inline-block;
  position: relative;
  color: var(--headline);
}
h1 svg {
  position: absolute;
  bottom: -0.15em;
  left: 0;
  width: 100%;
  height: 0.3em;
  animation: mark 0.5s 0.2s ease-out backwards;
  transform-origin: left;
}
@keyframes mark {
  from {
    transform: scaleX(0);
  }
}
.roles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  position: relative;
  width: fit-content;
  margin: 30px auto 40px;
  background: var(--wash);
  border-radius: 40px;
  padding: 5px;
  isolation: isolate;
}
.roles:before {
  content: '';
  position: absolute;
  inset: 5px 50% 5px 5px;
  background: var(--paper);
  border-radius: 30px;
  box-shadow: 0 2px 4px #512c201f;
  border: 1px solid var(--edge);
  z-index: -1;
  transition: transform 0.38s cubic-bezier(0.2, 0.84, 0.26, 1.08);
}
.roles.guest:before {
  transform: translateX(100%);
}
.roles a {
  padding: 4px 24px;
  border-radius: 30px;
  font-size: 16px;
  font-weight: 650;
  color: var(--muted);
  min-height: 44px;
}
.roles a[aria-current] {
  color: var(--a);
}
.roles svg {
  width: 33px;
  transition: transform 0.32s;
}
.roles a:is(:hover, [aria-current]) svg {
  transform: rotate(-8deg) scale(1.1);
}
.book {
  display: grid;
  grid-template-columns: 21% minmax(0, 1fr);
  gap: 4%;
  align-items: start;
}
.index {
  position: relative;
  list-style: none;
  padding: 0;
  margin: 20px 0;
  display: grid;
  gap: 15px;
}
.index:before {
  content: '';
  position: absolute;
  top: 26px;
  bottom: 26px;
  left: 21px;
  border-left: 2px dashed var(--edge);
}
.index a {
  position: relative;
  justify-content: start;
  gap: 17px;
  min-height: 54px;
  font-size: 18px;
  font-weight: 650;
  color: var(--muted);
  width: 100%;
}
.index b {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 2px solid var(--edge);
  border-radius: 52% 48% 53% 47%;
  background: var(--bg);
  transition:
    background 0.25s,
    transform 0.35s;
}
.index li:nth-child(even) b {
  border-radius: 45% 55% 46% 54%;
}
.index a:is(:hover, [aria-current]) {
  color: var(--a);
}
.index a[aria-current] b {
  background: var(--btn);
  border-color: #482f2b;
  color: #392b2a;
  transform: rotate(-7deg);
  box-shadow: 0 3px #482f2b;
}
.index span {
  position: relative;
}
.index [aria-current] span:after {
  content: '';
  position: absolute;
  inset: auto -3px -5px;
  height: 5px;
  background: #ffcb51;
  border-radius: 60%;
  transform: rotate(-3deg);
  animation: mark 0.3s ease-out;
  transform-origin: left;
}
.sheet {
  position: relative;
  background: var(--paper);
  border: 2px solid var(--line);
  border-radius: 20px 17px 24px 15px;
  padding: 0 clamp(24px, 3vw, 45px) 22px;
  box-shadow: var(--shadow);
  scroll-margin: 18px;
  outline: 0;
}
.sheet:before {
  content: '';
  position: absolute;
  width: 110px;
  height: 29px;
  top: -15px;
  right: 12%;
  background: repeating-linear-gradient(
    -45deg,
    #ffc950a6 0 7px,
    #ffdc87a6 7px 13px
  );
  transform: rotate(5deg);
  clip-path: polygon(
    0 0,
    100% 0,
    97% 25%,
    100% 50%,
    97% 75%,
    100% 100%,
    0 100%,
    3% 75%,
    0 50%,
    3% 25%
  );
}
.lesson {
  animation: turn 0.38s cubic-bezier(0.15, 0.85, 0.23, 1) backwards;
}
.backwards {
  --shift: -18px;
}
@keyframes turn {
  from {
    opacity: 0;
    translate: var(--shift, 18px) 0;
  }
}
.heading {
  display: grid;
  grid-template-columns: 1fr 27%;
  align-items: center;
  gap: 12px;
  padding: 17px 0 8px;
}
.heading .doodle {
  max-width: 177px;
  justify-self: end;
}
.eyeline {
  color: var(--a);
  font-weight: 650;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
}
.eyeline i {
  width: 24px;
  border-bottom: 2px solid var(--brand);
  transform: rotate(-4deg);
}
h2 {
  display: block;
  font-size: clamp(24px, 2.25vw, 32px);
  margin: 9px 0 0;
  line-height: 1.35;
  text-wrap: balance;
}
strong {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--a);
  font-size: 16px;
}
strong svg {
  width: 20px;
  height: 20px;
}
.instructions {
  animation: note 0.3s ease-out;
}
@keyframes note {
  from {
    opacity: 0.2;
    translate: 0 6px;
  }
}
ul {
  list-style: none;
  padding: 0;
  margin: 10px 0 0;
}
ul li {
  position: relative;
  padding-left: 23px;
  margin-top: 8px;
  font-size: 16px;
  line-height: 1.75;
}
ul li:before {
  content: '';
  position: absolute;
  left: 4px;
  top: 0.68em;
  width: 8px;
  height: 8px;
  border-radius: 52% 44% 57% 45%;
  background: var(--brand);
}
aside {
  margin: 22px 0 17px;
  background: var(--story-yellow);
  padding: 15px 20px;
  border-radius: 13px;
}
aside p {
  margin-top: 6px;
  line-height: 1.7;
  color: var(--muted);
}
aside strong {
  color: var(--warn);
}
.turn {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.turn span {
  font-weight: 650;
  letter-spacing: 0.1em;
  color: var(--muted);
}
.sheet .text {
  min-height: 44px;
  font-size: 15px;
}
.turn a {
  padding-block: 8px;
  min-height: 44px;
  font-size: 15px;
}
@media (max-width: 840px) {
  .book {
    display: block;
  }
  .roles {
    margin-bottom: 22px;
  }
  .index {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0;
    margin: 0 0 34px;
  }
  .index a {
    flex-direction: column;
    gap: 7px;
    font-size: 14px;
    text-align: center;
  }
  .index b {
    width: 36px;
    height: 36px;
  }
  .index:before {
    inset: 17px 8.33% auto;
    border: 0;
    border-top: 2px dashed var(--edge);
  }
  .heading {
    grid-template-columns: 1fr 23%;
  }
}
@media (max-width: 570px) {
  .guide {
    margin: 26px auto 55px;
  }
  h1 {
    font-size: clamp(21px, 6.4vw, 30px);
  }
  .roles {
    margin: 22px auto;
    padding: 4px;
    max-width: 100%;
  }
  .roles:before {
    inset: 4px 50% 4px 4px;
  }
  .roles a {
    font-size: 14px;
    padding: 3px 12px;
    gap: 5px;
  }
  .roles svg {
    width: 27px;
  }
  .index {
    margin-inline: -1.5%;
    margin-bottom: 28px;
  }
  .index a {
    font-size: clamp(11px, 3.1vw, 14px);
  }
  .sheet {
    padding: 0 17px 16px;
  }
  .sheet:before {
    height: 21px;
    width: 72px;
    top: -11px;
  }
  .heading {
    grid-template-columns: 1fr 29%;
    padding: 22px 0 17px;
    gap: 4px;
  }
  h2 {
    font-size: 21px;
  }
  .eyeline {
    font-size: 13px;
    gap: 6px;
  }
  .eyeline i {
    width: 15px;
  }
  ul li,
  aside p {
    font-size: 14px;
  }
  ul li {
    padding-left: 18px;
  }
  ul li:before {
    left: 1px;
  }
  aside {
    padding: 13px;
    margin-top: 17px;
  }
  strong {
    font-size: 15px;
  }
  .turn a {
    font-size: 14px;
    padding-inline: 12px;
  }
  .turn .text {
    padding-left: 0;
  }
}
@media (max-width: 360px) {
  .index span {
    max-width: 2.2em;
  }
  :lang(en) .index span {
    max-width: none;
    overflow-wrap: anywhere;
    font-size: 10px;
  }
  .roles a {
    padding-inline: 7px;
  }
}
</style>
