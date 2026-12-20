<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { capsules, prizeColor } from './capsules'
import { vReveal } from './reveal'

const machine = ref<SVGSVGElement>()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let tracks: Animation[] = []
function stop() {
  for (const track of tracks) track.cancel()
  tracks = []
}
function mix() {
  stop()
  if (reduced.matches) return
  machine.value
    ?.querySelectorAll<SVGGElement>('.capsule')
    .forEach((ball, i) => {
      tracks.push(ball.animate(capsules[i].frames, 2400))
    })
}
reduced.addEventListener('change', stop)
onUnmounted(() => {
  reduced.removeEventListener('change', stop)
  stop()
})
</script>
<template>
  <div v-reveal.once class="machine">
    <svg ref="machine" viewBox="0 0 660 550" class="doodle" aria-hidden="true">
      <defs>
        <clipPath id="globe"><circle cx="253" cy="235" r="155" /></clipPath>
        <clipPath id="chute">
          <path
            class="gate"
            d="M277 396A37 37 0 0 1 351 396H475V650H260V396Z"
          />
        </clipPath>
        <g id="capsule" stroke-width="4">
          <circle r="32" fill="currentColor" />
          <path
            d="M-30 0Q1 15 30 0A30 30 0 0 1-30 0"
            fill="#fff5d8"
            fill-opacity=".45"
            stroke="none"
          />
          <path d="M-32 0Q0 15 32 0" stroke-width="3" />
          <path d="M-19-10Q-16-17-9-19" stroke="#fff" stroke-width="6" />
          <circle cx="-2" cy="-21" r="2.5" fill="#fff" stroke="none" />
        </g>
      </defs>
      <path
        fill="#ffdec7"
        stroke="none"
        d="M82 378C-22 220 167 163 280 113C413 54 568 57 586 191C599 286 686 351 596 438C511 521 159 497 82 378"
      />
      <ellipse
        fill="#f4cca1"
        stroke="none"
        cx="343"
        cy="477"
        rx="263"
        ry="21"
      />
      <g stroke-width="4">
        <path
          class="flight-path"
          d="M44 324Q-1 309 18 282C40 257 58 300 33 301C9 302 19 257 68 219"
          stroke-dasharray="6 10"
          stroke="#be8263"
        />
        <g class="flying-ticket">
          <use
            href="#stub"
            transform="translate(70 180) rotate(-32) scale(.79)"
          />
        </g>
        <use href="#spark" transform="translate(115 71) rotate(-12)" />
        <use href="#spark" transform="translate(406 85) scale(.77)" />
        <use
          href="#spark"
          transform="translate(612 272) rotate(12) scale(.82)"
        />
        <g class="glint">
          <use href="#spark" transform="translate(56 386) scale(.8)" />
        </g>
        <path
          d="M126 113l8 5M137 103l7 10M396 141l12-6M404 154l17-3M603 208l13-10M609 221l18-2"
        />
        <path
          d="M23 107Q4 89 18 76Q30 68 33 85Q40 111 57 85Q61 78 48 65M584 87q23-38 34-19q4 14-10 13q-9 0-3-19l10-17"
          stroke="#f8736d"
          stroke-width="7"
        />
        <path
          d="M366 47l14-16 9 9-15 16ZM60 433l13 11-9 9-13-10Z"
          fill="#79d5c6"
          stroke-width="3"
        />
        <path
          d="M165 41l10 13M545 51l-2 12M635 332l-11 8M45 242l-6-8"
          stroke="#fc9663"
          stroke-width="9"
        />
      </g>
      <path d="M109 453L148 312H355L387 453Z" fill="#d94449" />
      <circle cx="253" cy="235" r="155" fill="#fffef5" />
      <g clip-path="url(#globe)">
        <path
          d="M378 119C424 292 294 353 76 285L104 388H424L421 162Z"
          fill="#beece6"
          stroke="none"
        />
        <g
          v-for="({ color, frames }, i) in capsules"
          :key="i"
          class="capsule"
          :style="{ color, transform: String(frames.at(-1)?.transform) }"
        >
          <use href="#capsule" />
        </g>
      </g>
      <circle cx="253" cy="235" r="155" />
      <path
        d="M125 216Q131 167 178 139M124 238v10"
        stroke="#fff"
        stroke-width="14"
      />
      <path
        d="M132 191Q144 160 170 146M327 149q24 12 33 33"
        stroke="#e9cdbc"
        stroke-width="4"
      />
      <use
        href="#lucky"
        transform="translate(267 151) rotate(-14) scale(.68)"
      />
      <path d="M166 103Q168 70 199 66H306Q336 65 342 103" fill="#ff736a" />
      <rect x="154" y="94" width="197" height="28" rx="14" fill="#ff9d86" />
      <path d="M170 104h54M183 83l7-4" stroke="#fff2ca" stroke-width="6" />
      <g transform="translate(255 39) rotate(7)">
        <g class="peep">
          <use href="#chick" transform="scale(1.05)" stroke-width="4" />
        </g>
      </g>
      <path
        d="M135 327H365L392 461Q393 475 374 475H120Q103 475 106 459Z"
        fill="#ff776e"
      />
      <path
        d="M355 340L370 431Q374 449 359 461H388L366 340Z"
        fill="#ea5352"
        stroke="none"
      />
      <rect x="121" y="313" width="259" height="30" rx="15" fill="#ff9982" />
      <rect x="93" y="451" width="312" height="31" rx="13" fill="#f75f57" />
      <path
        d="M137 324h51M111 462h40M131 399l8-34"
        stroke="#ffdfbe"
        stroke-width="7"
      />
      <circle cx="204" cy="397" r="42" fill="#ffda65" />
      <g class="knob" @animationstart.self="mix" @animationcancel="stop">
        <rect
          x="190"
          y="363"
          width="28"
          height="65"
          rx="12"
          transform="rotate(35 204 395)"
          fill="#fff7d7"
        />
      </g>
      <path
        d="M269 432V396A45 45 0 0 1 359 396V432Q359 440 351 440H277Q269 440 269 432Z"
        fill="#ffce84"
      />
      <path
        d="M278 428V396A36 36 0 0 1 350 396V428Z"
        fill="#633c36"
        stroke-width="4"
      />
      <path
        d="M280 423Q313 408 348 423V433H280Z"
        fill="#341e22"
        stroke="none"
      />
      <rect
        x="272"
        y="428"
        width="84"
        height="12"
        rx="6"
        fill="#ffedb8"
        stroke-width="4"
      />
      <!-- The rabbit holds the matching ticket. -->
      <path d="M554 386C594 346 626 411 570 424" fill="#fffdf6" />
      <path
        d="M444 308Q386 376 425 445C385 477 470 491 482 463H508C528 485 588 478 564 446Q597 370 546 307Z"
        fill="#fffef8"
      />
      <path
        d="M438 307Q416 323 398 392L419 386L429 411L478 329"
        fill="#e95556"
      />
      <path
        d="M435 306Q481 325 552 301L558 333Q508 367 434 338Z"
        fill="#ff7769"
      />
      <g transform="translate(495 248) rotate(8)">
        <g class="watch"><use href="#bunny" /></g>
      </g>
      <g class="hug">
        <use
          href="#stub"
          transform="translate(477 389) rotate(-13) scale(.97)"
        />
        <path
          d="M405 379C394 347 448 349 439 384Q425 410 405 379M553 370C574 331 519 333 514 359Q512 389 553 370"
          fill="#fffef8"
        />
      </g>
      <use
        href="#lucky"
        transform="translate(588 144) rotate(16) scale(.78)"
        stroke-width="5"
      />
      <path
        d="M591 386q23-23 30-6q2 7-12 8q-11 2-6-12l9-16"
        stroke="#f98168"
        stroke-width="6"
      />
      <ellipse
        class="contact"
        cx="390"
        cy="500"
        rx="38"
        ry="7"
        fill="#c98966"
        opacity=".48"
        stroke="none"
      />
      <g clip-path="url(#chute)">
        <g class="roll">
          <g class="bounce">
            <g class="prize" :color="prizeColor"><use href="#capsule" /></g>
          </g>
        </g>
      </g>
      <g transform="translate(100 479) rotate(-18)"><use href="#lucky" /></g>
      <path
        d="M170 509l12-5 6 9-14 6ZM561 497l11 3-5 10-12-4Z"
        fill="#ff8e74"
        stroke-width="3"
      />
    </svg>
  </div>
</template>
<style scoped>
.machine {
  width: 100%;
  display: block;
  justify-self: center;
}
.machine.play .doodle {
  animation: arrive 0.82s var(--settle) backwards;
}
.play .flight-path {
  animation: flight 1.14s 0.28s var(--settle) backwards;
}
.play .flying-ticket {
  transform-origin: 70px 180px;
  animation: ticket 1s 0.28s var(--settle) backwards;
}
@keyframes flight {
  from {
    opacity: 0;
    stroke-dashoffset: 144;
  }
}
@keyframes ticket {
  from {
    opacity: 0;
    transform: translate(-32px, 102px) rotate(-46deg) scale(0.42);
  }
  68% {
    opacity: 1;
    transform: translate(1px, -5px) rotate(5deg);
  }
}
@keyframes arrive {
  from {
    transform: translateY(34px) rotate(2deg) scale(0.95);
    opacity: 0;
  }
}
.knob {
  transform-origin: 204px 397px;
}
.play .knob {
  animation: crank 1.56s cubic-bezier(0.3, 0, 0.24, 1);
}
@keyframes crank {
  0%,
  24% {
    transform: rotate(0);
  }
  31% {
    transform: rotate(-12deg);
  }
  67% {
    transform: rotate(184deg);
  }
  94% {
    transform: rotate(366deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
.roll {
  transform: translateX(390px);
}
.bounce {
  transform: translateY(468px);
}
.prize {
  transform: rotate(24deg);
}
.play .roll {
  animation: roll 1.13s 1.33s cubic-bezier(0.18, 0.49, 0.36, 1) backwards;
}
/* Clear the lip once the capsule has reached the front of the chute. */
.gate {
  transform: translateY(-80px);
}
.play .gate {
  animation: clear-lip 0.04s 1.56s backwards;
}
@keyframes clear-lip {
  from {
    transform: translateY(0);
  }
}
.play .bounce {
  animation: drop 1.13s 1.33s backwards;
}
.play .prize {
  animation: spin 1.13s 1.33s cubic-bezier(0.18, 0.49, 0.36, 1) backwards;
}
.play .contact {
  animation: shadow 1.13s 1.33s backwards;
  transform-origin: 390px 500px;
}
@keyframes roll {
  0%,
  21% {
    transform: translateX(314px);
  }
  100% {
    transform: translateX(390px);
  }
}
@keyframes drop {
  0% {
    transform: translateY(323px);
    animation-timing-function: cubic-bezier(0.42, 0, 0.86, 0.48);
  }
  21% {
    transform: translateY(396px);
    animation-timing-function: cubic-bezier(0.2, 0.69, 0.58, 1);
  }
  28% {
    transform: translateY(390px);
    animation-timing-function: cubic-bezier(0.42, 0, 0.86, 0.48);
  }
  51%,
  74%,
  86%,
  100% {
    transform: translateY(468px);
    animation-timing-function: cubic-bezier(0.17, 0.61, 0.47, 1);
  }
  62% {
    transform: translateY(446px);
    animation-timing-function: cubic-bezier(0.44, 0, 0.81, 0.42);
  }
  80% {
    transform: translateY(463px);
    animation-timing-function: cubic-bezier(0.44, 0, 0.81, 0.42);
  }
}
@keyframes spin {
  0%,
  21% {
    transform: rotate(-112deg);
  }
}
@keyframes shadow {
  0%,
  30% {
    opacity: 0;
    transform: translateX(-70px) scale(0.4);
  }
  51% {
    opacity: 0.6;
    transform: translateX(-21px) scale(1);
  }
  62% {
    opacity: 0.3;
    transform: translateX(-11px) scale(0.68);
  }
  74% {
    opacity: 0.55;
    transform: translateX(-4px) scale(1);
  }
}
.play .peep {
  animation: hop 0.66s 0.35s 2;
}
.play .watch {
  transform-origin: 0 64px;
  animation: watch 2.5s var(--settle);
}
.play .hug {
  animation: hug 1.14s 1.42s var(--settle);
}
@keyframes hop {
  18% {
    transform: translateY(3px) scale(1.04, 0.94);
  }
  50% {
    transform: translateY(-18px) rotate(-9deg);
  }
  87% {
    transform: translateY(2px) scale(1.03, 0.98);
  }
}
@keyframes watch {
  16% {
    transform: rotate(-5deg);
  }
  57%,
  79% {
    transform: translate(-5px, 6px) rotate(-14deg);
  }
}
@keyframes hug {
  43% {
    transform: translateY(-10px);
  }
}
@media (max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px) {
  .machine {
    width: min(100%, 58svh, 545px);
  }
}
@media (max-width: 570px) {
  .machine {
    width: min(98%, 45svh);
  }
}
</style>
