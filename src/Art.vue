<script setup lang="ts">
defineProps<{ kind: string }>()
</script>
<template>
  <svg class="art" viewBox="0 0 360 160" aria-hidden="true">
    <g class="doodle">
      <ellipse
        cx="187"
        cy="139"
        rx="114"
        ry="9"
        fill="var(--edge)"
        opacity=".55"
        stroke="none"
      />
      <path
        d="M20 108 Q46 127 63 96T92 75 M280 101 Q320 72 335 90"
        stroke="var(--brand)"
        stroke-width="3"
        stroke-dasharray="5 10"
      />
      <g class="drift">
        <use href="#spark" transform="translate(55 59) scale(.72)" />
        <use href="#spark" transform="translate(299 50) scale(.95)" />
        <use href="#spark" transform="translate(322 111) scale(.5)" />
        <path d="M72 31l8 6M263 16l-5 9M32 83l-9 -1" stroke="var(--brand)" />
      </g>
      <g v-if="kind === 'create'">
        <use
          href="#bunny"
          transform="translate(215 92) rotate(11) scale(.46)"
          stroke-width="9"
        />
        <g transform="translate(143 95) rotate(-8)" stroke-width="4">
          <rect x="-54" y="-6" width="108" height="51" rx="8" fill="#fa756f" />
          <path
            d="M-3-19 C-63-15 -32-68 -3-19 C15-64 61-30 -3-19Z"
            fill="#ffdf76"
          />
          <rect x="-60" y="-19" width="120" height="23" rx="6" fill="#ff9990" />
          <path d="M-10-19H10V45H-10Z" fill="#ffdf76" />
        </g>
        <use
          href="#chick"
          transform="translate(258 122) rotate(7) scale(.63)"
          stroke-width="6"
        />
      </g>
      <g v-else-if="kind === 'draws'">
        <use
          href="#stub"
          transform="translate(145 73) rotate(-17) scale(1.03)"
        />
        <use
          href="#chick"
          transform="translate(110 122) rotate(-9) scale(.63)"
          stroke-width="6"
        />
        <g transform="translate(225 76) rotate(-8)">
          <path d="M25 29L54 62Q66 65 69 51L37 20Z" fill="#fa756f" />
          <circle r="49" fill="#ff9990" />
          <circle r="38" fill="#fffef8" stroke-width="4" />
          <use
            href="#bunny"
            transform="translate(1 11) scale(.24)"
            stroke-width="12"
          />
        </g>
      </g>
      <g v-else>
        <g transform="translate(149 78) rotate(-10)" stroke-width="4">
          <rect
            x="-51"
            y="-55"
            width="102"
            height="115"
            rx="10"
            fill="#ffdb73"
          />
          <rect
            x="-41"
            y="-44"
            width="82"
            height="93"
            rx="5"
            fill="#fffef8"
            stroke-width="3"
          />
          <rect x="-21" y="-60" width="42" height="23" rx="6" fill="#ff9990" />
          <path d="M-10-17H24M-10 3H24M-10 23H24" />
          <path
            d="M-31-17l4 4 8-9M-31 3l4 4 8-9M-31 23l4 4 8-9"
            stroke="#f46461"
          />
        </g>
        <use
          href="#chick"
          transform="translate(225 57) rotate(8) scale(.72)"
          stroke-width="6"
        />
        <path
          d="M186 73Q209 72 228 59Q245 72 269 73Q268 121 228 139Q187 120 186 73Z"
          fill="#ff8881"
        />
        <path d="M210 96l13 12 22-26" stroke-width="9" stroke="#fffef8" />
      </g>
    </g>
  </svg>
</template>
