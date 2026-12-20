<script setup lang="ts">
import { vReveal } from './reveal'
defineProps<{ step: number }>()
</script>

<template>
  <svg
    v-reveal
    class="proof-art doodle"
    :style="{ '--glint-at': [1.34, 0.8, 1.08, 1.02][step] + 's' }"
    :class="{ beacon: step === 2 }"
    aria-hidden="true"
    :viewBox="step === 2 ? '0 0 840 300' : '0 0 600 500'"
  >
    <g v-if="step === 0">
      <path
        fill="#ffd7c6"
        stroke="none"
        d="M42 293C-9 148 211 59 380 85S631 288 492 398S87 457 42 293"
      />
      <ellipse
        cx="286"
        cy="457"
        rx="214"
        ry="15"
        fill="#eebda5"
        stroke="none"
      />
      <g class="clipboard">
        <g transform="rotate(-8 266 242)">
          <rect x="98" y="48" width="333" height="386" rx="32" fill="#f6a36b" />
          <rect
            x="120"
            y="70"
            width="289"
            height="337"
            rx="14"
            fill="#fffef6"
            stroke-width="4"
          />
          <path
            d="M203 91V65Q203 50 218 50H235C236 8 292 10 293 50H312Q329 50 329 65V91Z"
            fill="#86dcca"
          />
          <circle cx="264" cy="49" r="9" fill="#fffef8" stroke-width="4" />
          <path d="M157 121H264" stroke="#ef7260" stroke-width="12" />
          <g
            v-for="(y, i) in [173, 255, 337]"
            :key="i"
            :transform="'translate(174 ' + y + ')'"
          >
            <circle
              r="31"
              :fill="['#ffd9b8', '#bceadf', '#ffdf7b'][i]"
              stroke="none"
            />
            <use
              v-if="i === 0"
              href="#chick"
              transform="scale(.57)"
              stroke-width="6"
            />
            <use
              v-else-if="i === 1"
              href="#bunny"
              transform="translate(0 9) scale(.19)"
              stroke-width="15"
            />
            <use v-else href="#lucky" transform="scale(.73)" />
            <path d="M52-6h76M52 12h46" stroke="#926f60" stroke-width="8" />
            <path
              d="M-21 41H190"
              stroke="#efd7bf"
              stroke-width="3"
              stroke-dasharray="6 9"
            />
            <path
              class="checkmark"
              :style="{ animationDelay: 0.32 + i * 0.17 + 's' }"
              d="M164-5l12 13 22-27"
              stroke="#218871"
              stroke-width="8"
              pathLength="1"
            />
          </g>
        </g>
      </g>
      <g transform="translate(467 352) rotate(9)">
        <g class="reader">
          <rect
            x="-96"
            y="-101"
            width="192"
            height="212"
            rx="44"
            fill="#e65752"
          />
          <rect
            x="-96"
            y="-108"
            width="192"
            height="210"
            rx="44"
            fill="#ff9280"
          />
          <rect
            x="-82"
            y="-94"
            width="164"
            height="180"
            rx="33"
            fill="#fff9e9"
            stroke-width="4"
          />
          <path
            d="M-64-48V-60Q-64-74-50-74H-38M38-74H50Q64-74 64-60V-48M-64 42V53Q-64 67-50 67H-38M38 67H50Q64 67 64 53V42"
            stroke="#358e82"
            stroke-width="5"
          />
          <defs>
            <g id="ridges" stroke-width="5.6">
              <path
                d="M-35-44C-16-65 23-65 40-39M-48-4Q-47-20-41-30M47-26Q51-16 50 0L54 13"
              />
              <path
                d="M-50 18C-34 4-52-30-16-45C13-57 40-35 40-10Q40 13 49 25"
              />
              <path d="M-42 30Q-29 18-29-10C-28-47 29-48 30-10Q30 23 41 34" />
              <path
                d="M-33 39Q-18 25-19-9Q-18-28 2-28Q18-27 19-10M20 4Q21 27 32 42"
              />
              <path
                d="M-23 46Q-8 29-9-7C-9-23 9-21 9-7Q8 24 21 49M-11 51Q2 27 0-5M2 40L-1 54M7 30L10 52"
              />
            </g>
            <clipPath id="scan-window">
              <rect
                class="scan-mask"
                x="-60"
                y="-66"
                width="120"
                height="128"
              />
            </clipPath>
          </defs>
          <use href="#ridges" stroke="#f5d6bf" />
          <g clip-path="url(#scan-window)">
            <use href="#ridges" stroke="#dc4945" />
          </g>
          <g class="scan-light" opacity="0">
            <path
              d="M-68 0H68"
              stroke="#6adbc0"
              stroke-width="15"
              opacity=".35"
            />
            <path d="M-68 0H68" stroke="#13987e" stroke-width="4" />
          </g>
        </g>
      </g>
      <use href="#spark" x="63" y="110" />
      <g class="glint"><use href="#spark" x="484" y="91" /></g>
      <path
        class="burst"
        d="M470 202l12-30M497 212l24-20M523 230l31-6"
        stroke="#fa7362"
        stroke-width="9"
      />
      <use href="#lucky" transform="translate(94 404) scale(.8)" />
    </g>
    <g v-else-if="step === 1">
      <path
        fill="#ffedbb"
        stroke="none"
        d="M75 339Q13 170 180 100C356 28 562 65 549 283C539 480 116 485 75 339"
      />
      <ellipse
        cx="297"
        cy="433"
        rx="231"
        ry="18"
        fill="#f2d8b4"
        stroke="none"
      />
      <!-- Both the die and the impression share the envelope's centre. -->
      <g transform="translate(300 325) rotate(-4)">
        <g class="envelope">
          <rect
            x="-212"
            y="-107"
            width="424"
            height="214"
            rx="22"
            fill="#ffbf72"
          />
          <path
            d="M-206 99L-20-34Q0-48 20-34L206 99Q200 107 190 107H-190Q-200 107-206 99Z"
            fill="#ffdfa0"
          />
          <path
            d="M-208-96L-20 39Q0 53 20 39L208-96Q202-107 190-107H-190Q-202-107-208-96Z"
            fill="#fff5d6"
          />
          <path
            d="M-178 85H178"
            stroke="#df9961"
            stroke-width="3"
            stroke-dasharray="10 10"
          />
          <g class="imprint" stroke="#cf423d">
            <circle r="70" fill="#fff9df" stroke-width="7" />
            <circle r="59" stroke-width="3" />
            <path
              v-for="i in 12"
              :key="i"
              :transform="'rotate(' + i * 30 + ')'"
              :d="i % 3 ? 'M0-49V-46' : 'M0-50V-42'"
              :stroke-width="i % 3 ? 4 : 6"
            />
            <path d="M-23-15L0 0L26-23" stroke-width="8" />
            <path class="second-hand" d="M0 0V33" stroke-width="3" />
            <circle r="6" fill="#ffda63" stroke-width="4" />
            <path
              d="M-128-16H-83M-148 0H-96M-122 16H-84M128-16H83M148 0H96M122 16H84"
              stroke-width="5"
            />
          </g>
        </g>
        <g class="stamp">
          <path
            d="M-39-61C-12-107-58-108-58-151C-58-210 58-210 58-151C58-108 12-107 39-61Z"
            fill="#ff796d"
          />
          <path
            d="M39-173C61-131 5-123 17-70H32C17-113 74-126 39-173Z"
            fill="#df5049"
            stroke="none"
          />
          <path
            d="M-39-153Q-36-170-16-174"
            stroke="#ffe9d1"
            stroke-width="10"
          />
          <rect
            x="-46"
            y="-80"
            width="92"
            height="22"
            rx="11"
            fill="#ffda66"
            stroke-width="4"
          />
          <path d="M-73-24H73V-3Q0 4-73-3Z" fill="#b93d41" />
          <rect
            x="-87"
            y="-59"
            width="174"
            height="42"
            rx="14"
            fill="#ffad63"
          />
          <path d="M-84-34H84" stroke-width="4" stroke="#be6643" />
          <path d="M-68-47H-17M-6-47H0" stroke="#fff2cc" stroke-width="6" />
          <path d="M-74-6H74" stroke-width="8" />
        </g>
        <g class="burst" stroke="#fa725f" stroke-width="8">
          <path
            d="M-106-69L-126-94M-128-45L-154-54M106-69L126-94M128-45L154-54"
          />
        </g>
      </g>
      <g class="stamp-chick">
        <use
          href="#chick"
          transform="translate(141 191) rotate(-9) scale(1.25)"
          stroke-width="3.5"
        />
      </g>
      <g class="glint"><use href="#spark" x="502" y="118" /></g>
      <use href="#spark" transform="translate(57 317) scale(.8)" />
    </g>
    <g v-else-if="step === 2">
      <defs>
        <clipPath id="reel"><circle r="58" /></clipPath>
      </defs>
      <path
        class="trail"
        d="M22 185C72 268 163 93 267 151S469 313 572 173S754 56 818 126"
        stroke="#d59164"
        stroke-width="4"
        stroke-dasharray="8 12"
      />
      <ellipse
        cx="420"
        cy="249"
        rx="307"
        ry="16"
        fill="#f4d4a1"
        stroke="none"
      />
      <g class="perch">
        <use
          href="#chick"
          transform="translate(439 62) rotate(5) scale(1.3)"
          stroke-width="4"
        />
      </g>
      <g
        v-for="(digit, i) in '8257'"
        :key="i"
        :transform="
          'translate(' +
          (180 + 160 * i) +
          ' ' +
          [154, 172, 148, 166][i] +
          ') rotate(' +
          [-9, 6, -5, 9][i] +
          ')'
        "
      >
        <g class="number" :style="{ '--beat': i * 0.12 + 's' }">
          <circle
            r="84"
            :fill="['#ff8176', '#8adcca', '#ffce51', '#ff9f94'][i]"
          />
          <circle r="61" fill="#fffcf1" stroke-width="4" />
          <path d="M-54-48q10-12 29-18" stroke="white" stroke-width="8" />
          <g clip-path="url(#reel)">
            <g class="reel">
              <text
                v-for="n in [2, 1, 0]"
                :key="n"
                :y="33 - n * 120"
                text-anchor="middle"
                font-size="100"
                font-weight="900"
                fill="#492d27"
                stroke-width="2"
              >
                {{ (Number(digit) + n * 3) % 10 }}
              </text>
            </g>
          </g>
        </g>
      </g>
      <use href="#spark" x="69" y="74" />
      <g class="glint"><use href="#spark" x="786" y="213" /></g>
      <use href="#lucky" transform="translate(630 36) scale(.75)" />
      <path
        d="M256 63l-8-26M280 64l14-21M542 64l10-24"
        stroke="#fa7266"
        stroke-width="8"
      />
    </g>
    <g v-else>
      <path
        fill="#ffe0cb"
        stroke="none"
        d="M36 317Q2 145 253 72C423 15 576 146 551 316S65 480 36 317"
      />
      <ellipse
        cx="293"
        cy="440"
        rx="242"
        ry="18"
        fill="#f3d1ad"
        stroke="none"
      />
      <g class="peek">
        <use
          href="#bunny"
          transform="translate(394 125) rotate(10) scale(.74)"
          stroke-width="6"
        />
      </g>
      <rect x="69" y="157" width="400" height="253" rx="24" fill="#ff8f7b" />
      <rect
        x="89"
        y="178"
        width="360"
        height="211"
        rx="12"
        fill="#fffef5"
        stroke-width="4"
      />
      <path d="M33 408H503Q501 439 468 439H69Q35 439 33 408Z" fill="#ffb58b" />
      <path d="M217 410H314L303 421H230Z" fill="#ffefe1" stroke-width="3" />
      <use
        href="#chick"
        transform="translate(177 283) scale(1.25)"
        stroke-width="4"
      />
      <use href="#lucky" transform="translate(178 217) scale(.64)" />
      <path
        v-for="(line, i) in [
          'M142 345h72',
          'M273 228h117',
          'M273 266h87',
          'M273 304h105',
          'M273 342h77',
        ]"
        :key="line"
        :d="line"
        class="data-line"
        pathLength="1"
        :style="{ animationDelay: 0.3 + i * 0.1 + 's' }"
        stroke="#c49174"
        stroke-width="12"
      />
      <path
        d="M324 168C314 128 374 128 364 168Q343 196 324 168M419 169C409 129 466 131 458 169Q436 193 419 169"
        fill="#fffdf6"
      />
      <g transform="translate(457 355)">
        <g class="seal">
          <circle r="88" fill="#82dbbc" />
          <circle
            r="74"
            stroke="#fffdf6"
            stroke-dasharray="4 10"
            stroke-width="4"
          />
          <path
            class="checkmark"
            d="M-40-4L-10 27L41-30"
            pathLength="1"
            stroke-width="16"
          />
        </g>
      </g>
      <use href="#spark" x="58" y="244" />
      <g class="glint"><use href="#spark" x="252" y="83" /></g>
      <path
        d="M131 126l-23-18M155 116l-8-31M178 115l10-22"
        stroke="#ff7c71"
        stroke-width="9"
      />
    </g>
  </svg>
</template>
<style scoped>
.proof-art {
  justify-self: center;
}
.beacon {
  width: min(86%, 840px);
}
.proof-art.play > g {
  transform-box: fill-box;
  transform-origin: center;
  animation: float-in 0.85s var(--settle) backwards;
}
@keyframes float-in {
  from {
    opacity: 0;
    transform: translateY(32px) scale(0.96);
  }
}
.play .clipboard {
  transform-origin: 266px 430px;
  animation: clipboard 0.88s var(--spring) backwards;
}
@keyframes clipboard {
  from {
    transform: rotate(11deg);
  }
}
.play .checkmark,
.play .data-line {
  animation: tick 0.36s var(--settle) backwards;
}
@keyframes tick {
  from {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
  }
  to {
    stroke-dasharray: 1;
    stroke-dashoffset: 0;
  }
}
.play .reader {
  animation: dock 0.78s 0.28s var(--settle) backwards;
}
@keyframes dock {
  from {
    transform: translate(38px, 46px) rotate(9deg);
    opacity: 0;
  }
}
.play .scan-mask {
  animation: scan 1s 0.8s cubic-bezier(0.48, 0, 0.18, 1) backwards;
}
.play .scan-light {
  animation: light 1s 0.8s cubic-bezier(0.48, 0, 0.18, 1) both;
}
@keyframes scan {
  from {
    transform: translateY(-128px);
  }
}
@keyframes light {
  from {
    transform: translateY(-66px);
  }
  5%,
  90% {
    opacity: 1;
  }
  to {
    transform: translateY(62px);
  }
}
.play .burst {
  transform-box: fill-box;
  transform-origin: center;
  animation: burst 0.4s 1.39s var(--spring) backwards;
}
@keyframes burst {
  from {
    opacity: 0;
    transform: scale(0.76);
  }
}
.stamp {
  transform: translate(24px, -120px) rotate(8deg);
}
.play .stamp {
  animation: press 1.61s var(--settle) backwards;
}
@keyframes press {
  0% {
    transform: translate(44px, -140px) rotate(15deg);
  }
  32% {
    transform: translate(0, -128px) rotate(0);
    animation-timing-function: cubic-bezier(0.55, 0.03, 0.88, 0.46);
  }
  49%,
  56% {
    transform: translate(0, 5px) scaleY(0.97);
  }
  77% {
    transform: translate(8px, -130px) rotate(4deg);
  }
}
.play .envelope {
  animation: compress 0.29s 0.76s var(--settle);
}
@keyframes compress {
  35% {
    transform: translateY(5px) scale(1.01, 0.98);
  }
}
.play .imprint {
  animation: ink 0.12s 0.91s backwards;
}
.play .second-hand {
  animation: tick-clock 0.48s 1.05s steps(2) backwards;
}
@keyframes tick-clock {
  from {
    transform: rotate(-12deg);
  }
}
@keyframes ink {
  from {
    opacity: 0;
  }
}
.play .stamp ~ .burst {
  animation-delay: 0.82s;
}
.play .stamp-chick {
  animation: chirp 0.62s 0.79s var(--settle);
}
.play .perch {
  animation: chirp 0.72s 0.36s var(--settle) backwards;
}
@keyframes chirp {
  34% {
    transform: translateY(-26px);
  }
  73% {
    transform: translateY(3px);
  }
}
.play .trail {
  animation: thread 1.36s 0.1s var(--settle) backwards;
}
@keyframes thread {
  from {
    stroke-dashoffset: 160;
    opacity: 0;
  }
}
.play .number {
  animation: land 0.7s var(--beat) var(--spring) backwards;
}
@keyframes land {
  from {
    opacity: 0;
    transform: translateY(-32px) rotate(-12deg);
  }
}
.play .reel {
  animation: reel 0.88s calc(var(--beat) + 0.35s) var(--spring) backwards;
}
@keyframes reel {
  from {
    transform: translateY(240px);
  }
}
.play .peek {
  animation: peek 0.95s 0.16s var(--spring) backwards;
}
@keyframes peek {
  from {
    transform: translate(-18px, 130px);
  }
}
.play .seal {
  animation: accept 0.52s 0.86s var(--spring) backwards;
}
@keyframes accept {
  from {
    transform: translate(0, 22px) rotate(-15deg) scale(0.85);
    opacity: 0;
  }
}
.play .seal .checkmark {
  animation-delay: 1.14s;
}
@supports (animation-timeline: view()) {
  .proof-art > g > use[href='#spark'],
  .proof-art > g > use[href='#lucky'] {
    animation: drift both;
    animation-timeline: --chapter;
    transform-box: fill-box;
    transform-origin: center;
  }
  .proof-art > g > use[href='#lucky'] {
    animation-direction: reverse;
  }
  @keyframes drift {
    from {
      translate: 0 32px;
      rotate: -24deg;
    }
    50% {
      translate: 0 0;
      rotate: 0deg;
    }
    to {
      translate: 0 -32px;
      rotate: 24deg;
    }
  }
}
@media (max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px) {
  .proof-art {
    width: min(100%, 54svh, 535px);
  }
  .beacon {
    width: 100%;
  }
}
@media (max-width: 570px) {
  .beacon {
    width: 106%;
  }
}
</style>
