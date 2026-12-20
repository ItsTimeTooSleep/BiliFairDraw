<script setup lang="ts">
defineProps<{ step: number }>()
</script>
<template>
  <svg class="doodle guide-art" aria-hidden="true" viewBox="0 0 240 200">
    <ellipse
      cx="122"
      cy="179"
      rx="77"
      ry="8"
      fill="#e09059"
      opacity=".26"
      stroke="none"
    />
    <g v-if="step === 1">
      <use
        href="#chick"
        transform="translate(77 141) scale(1.17)"
        stroke-width="4"
      />
      <g class="action">
        <g transform="rotate(-18 136 94)">
          <path d="M91 104l3 45q1 9 12 6l12-3-7-47" fill="#78d9c4" />
          <path d="M81 81q-18 0-18 17t18 17h26V81Z" fill="#ffb947" />
          <path d="M104 80q31-3 70-34v100q-38-28-70-30Z" fill="#fffef5" />
          <path
            d="M110 103q29 2 52 14l5 19-59-23Z"
            fill="#ffddac"
            stroke="none"
          />
          <rect x="82" y="76" width="28" height="44" rx="7" fill="#ff7b70" />
          <ellipse cx="174" cy="96" rx="20" ry="51" fill="#ff8273" />
          <ellipse
            cx="178"
            cy="96"
            rx="8"
            ry="32"
            fill="#963e39"
            stroke="none"
          />
        </g>
        <path
          d="M197 48l9-13M205 64l19-6M207 81l15 5"
          stroke="#ef6557"
          stroke-width="7"
        />
      </g>
      <use href="#spark" transform="translate(49 58) scale(.63)" />
    </g>
    <g v-else-if="step === 2">
      <g transform="rotate(-9 105 105)">
        <rect x="46" y="31" width="124" height="143" rx="15" fill="#8cdeca" />
        <rect
          x="57"
          y="43"
          width="102"
          height="118"
          rx="8"
          fill="#fffef7"
          stroke-width="3"
        />
        <path d="M82 53V35q0-6 13-5q10-24 24 0q14-1 14 6v17Z" fill="#ffcf51" />
        <path
          d="M72 78l6 6 12-14M72 105l6 6 12-14M72 132l6 6 12-14"
          stroke="#328777"
          stroke-width="6"
        />
        <path
          d="M103 78h39M103 105h31M103 132h18"
          stroke="#946959"
          stroke-width="6"
        />
      </g>
      <g class="action pencil">
        <path d="M129 142l6-31 52-68q13-13 25 6l-55 76Z" fill="#ffcc57" />
        <path d="M179 54l22 15 12-17q6-13-15-16-6 0-19 18Z" fill="#ff8176" />
        <path d="M129 142l6-31 22 14Z" fill="#ffecd6" />
        <path d="M129 142l3-12 8 5Z" fill="#482f2b" />
      </g>
      <use href="#spark" transform="translate(34 107) scale(.55)" />
    </g>
    <g v-else-if="step === 3">
      <use href="#stub" transform="translate(74 97) rotate(-35) scale(.9)" />
      <!-- The captive leg stays inside the body when the short leg clears it. -->
      <g class="shackle">
        <path
          d="M92 120V72C92 12 182 12 182 72V90H161V72C161 40 113 40 113 72V120Z"
          fill="#a5dfd8"
        />
        <path d="M103 64q3-16 20-24" stroke="white" stroke-width="6" />
      </g>
      <rect x="70" y="85" width="131" height="88" rx="20" fill="#ff8176" />
      <path d="M84 107q1-8 11-8h25" stroke="#ffd4c3" stroke-width="7" />
      <path
        d="M128 131a14 14 0 1 1 16 0l3 17h-22Z"
        fill="#fff3ca"
        stroke-width="4"
      />
      <use href="#spark" transform="translate(199 59) scale(.68)" />
    </g>
    <g v-else-if="step === 4">
      <use
        href="#bunny"
        transform="translate(105 120) scale(.57)"
        stroke-width="8"
      />
      <g class="action lens">
        <path d="M169 136l39 30q8 7-3 15-5 3-12-2l-36-33Z" fill="#ff866e" />
        <circle cx="148" cy="114" r="43" fill="#8bdfcf" />
        <circle cx="148" cy="114" r="33" stroke-width="3" fill="#fffef6" />
        <path d="M135 105v8" stroke-width="9" />
        <path d="M123 124l8 3" stroke="#ffaea2" stroke-width="7" />
        <path d="M151 90q16 2 20 19" stroke="#9adace" stroke-width="6" />
      </g>
      <use href="#spark" transform="translate(45 74) scale(.57)" />
    </g>
    <g v-else-if="step === 5">
      <circle cx="113" cy="91" r="68" fill="#fffefa" />
      <g class="action capsules">
        <g
          v-for="([x, y, angle, color], i) of [
            [78, 110, 22, '#ff8074'],
            [147, 107, -17, '#ffcc50'],
            [112, 79, -25, '#89ddca'],
            [114, 132, 15, '#ffb5aa'],
          ]"
          :key="i"
          :transform="'translate(' + x + ' ' + y + ') rotate(' + angle + ')'"
          stroke-width="4"
        >
          <circle r="21" fill="#fff2d9" />
          <path d="M-21 0a21 21 0 0 1 42 0Z" :fill="String(color)" />
        </g>
      </g>
      <path
        d="M62 142q6-10 16-10h73q10 0 14 9l9 24q3 11-10 11H63q-14-1-10-12Z"
        fill="#ff8374"
      />
      <circle cx="114" cy="154" r="13" fill="#ffda62" stroke-width="4" />
      <path d="M106 159l15-10M77 39q-14 8-18 24" stroke-width="6" />
      <path d="M181 90h18v29" stroke-width="9" />
      <circle cx="199" cy="122" r="11" fill="#8de2cb" />
      <use href="#spark" transform="translate(185 38) scale(.7)" />
    </g>
    <g v-else>
      <g class="action">
        <path
          d="M74 72H39q-2 45 48 48M165 72h36q1 44-47 48"
          stroke-width="12"
        />
        <path d="M74 72H39q-2 45 48 48M165 72h36q1 44-47 48" stroke="#ffca50" />
        <use href="#chick" transform="translate(119 46) scale(.88)" />
        <path
          d="M67 67h106q-3 59-42 67v19h-23v-19Q71 125 67 67Z"
          fill="#ffd354"
        />
        <rect x="61" y="61" width="117" height="14" rx="7" fill="#ffed96" />
        <rect x="80" y="151" width="80" height="24" rx="8" fill="#ff8271" />
        <use href="#lucky" transform="translate(120 103) scale(.65)" />
      </g>
      <path
        d="M45 43l-9-12M197 47l11-12M189 137l14 4M55 140l-10 9"
        stroke="#ef6557"
        stroke-width="7"
      />
    </g>
    <g class="flash">
      <use
        href="#spark"
        :transform="
          [
            'translate(185 149)',
            'translate(195 144)',
            'translate(42 152)',
            'translate(192 53)',
            'translate(31 130)',
            'translate(53 122)',
          ][step - 1] + ' scale(.68)'
        "
      />
    </g>
  </svg>
</template>
<style scoped>
.action,
.flash {
  transform-box: fill-box;
  transform-origin: center;
}
@media (prefers-reduced-motion: no-preference) {
  .action {
    animation-duration: 0.74s;
    animation-delay: 0.06s;
    animation-timing-function: ease-out;
  }
  :is(.lesson, a:hover, a:focus-visible) .action {
    animation-name: jostle;
  }
  :is(.lesson, a:hover, a:focus-visible) .pencil {
    animation-name: write;
  }
  .play .shackle {
    animation: lock 0.68s calc(0.24s + var(--i, 0) * 0.12s) backwards;
  }
  :is(.lesson, a:hover, a:focus-visible) .lens {
    animation-name: inspect;
  }
  :is(.lesson, a:hover, a:focus-visible) .capsules {
    animation-name: tumble;
  }
  .lesson .flash,
  a:is(:hover, :focus-visible) .flash {
    animation: shine 0.52s 0.35s ease-out backwards;
  }
  @keyframes write {
    23% {
      transform: translate(-34px, -19px) rotate(-8deg);
    }
    43% {
      transform: translate(-23px, -9px);
    }
    69% {
      transform: translate(-6px, -29px) rotate(5deg);
    }
  }
  @keyframes lock {
    from,
    46% {
      transform: translateY(-24px);
      animation-timing-function: cubic-bezier(0.56, 0, 0.9, 0.5);
    }
    82%,
    to {
      transform: translateY(0);
    }
  }
  @keyframes inspect {
    30% {
      transform: translate(-18px, 6px) rotate(6deg);
    }
    68% {
      transform: translate(8px, -5px) rotate(-6deg);
    }
  }
  @keyframes tumble {
    32% {
      transform: translateY(-18px) rotate(-32deg);
    }
    68% {
      transform: translateY(-10px) rotate(18deg);
    }
    87% {
      transform: translateY(2px) rotate(-3deg);
    }
  }
  @keyframes jostle {
    28% {
      transform: translateY(-8px) rotate(-7deg);
    }
    65% {
      transform: translateY(1px) rotate(4deg);
    }
  }
  @keyframes shine {
    from {
      transform: scale(0.1) rotate(-35deg);
    }
    70% {
      transform: scale(1.3) rotate(10deg);
    }
  }
}
</style>
