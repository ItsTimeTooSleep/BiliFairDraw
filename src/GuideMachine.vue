<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { duration, initial, radius, transform, turn } from './guideMachine'

const machine = ref<SVGGElement>()
const balls = shallowRef(initial)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let tracks: Animation[] = []
let observer: IntersectionObserver | undefined
let target: Element | null = null

function stop() {
  tracks.forEach((track) => track.cancel())
  tracks = []
}
function mix(delay = 0) {
  const root = machine.value
  if (!root || reduced.matches || tracks.some((a) => a.playState === 'running'))
    return
  const { frames, end } = turn(balls.value)
  const timing = { duration, delay, fill: 'backwards' as const }
  tracks = [...root.querySelectorAll('.mini-ball')].map((el, i) =>
    el.animate(frames[i], timing),
  )
  // The handle and counter-rotating grip share a foreshortened circular path.
  for (const [selector, angle] of [
    ['.arm', 360],
    ['.grip', -360],
  ] as const) {
    tracks.push(
      root
        .querySelector(selector)!
        .animate(
          [
            { transform: 'rotate(0deg)' },
            { transform: 'rotate(' + angle + 'deg)' },
          ],
          { duration: 1250, delay, easing: 'cubic-bezier(.38,0,.62,1)' },
        ),
    )
  }
  // Keep the new pile when the animations finish, including on the next hover.
  balls.value = end
}
function replay() {
  mix()
}
onMounted(() => {
  const root = machine.value!
  target = root.closest('a') ?? root
  target.addEventListener('pointerenter', replay)
  target.addEventListener('focus', replay)
  reduced.addEventListener('change', stop)
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.intersectionRatio >= 0.4)) {
        observer?.disconnect()
        mix(root.closest('a') ? 600 : 140)
      }
    },
    { threshold: 0.4 },
  )
  observer.observe(root)
})
onUnmounted(() => {
  observer?.disconnect()
  target?.removeEventListener('pointerenter', replay)
  target?.removeEventListener('focus', replay)
  reduced.removeEventListener('change', stop)
  stop()
})
</script>
<template>
  <g ref="machine" class="mini-machine">
    <circle cx="113" cy="91" r="68" fill="#fffefa" />
    <path
      d="M49 100Q110 140 177 87Q179 125 148 143H76Q54 122 49 100"
      stroke="none"
      fill="#d1f2eb"
    />
    <g
      v-for="(ball, i) in balls"
      :key="i"
      class="mini-ball"
      :style="{ transform: transform(ball) }"
      stroke-width="3.6"
    >
      <circle :r="radius" fill="#fff4dd" />
      <path d="M-15 0a15 15 0 0 1 30 0Q0 6-15 0Z" :fill="ball.color" />
      <path d="M-8-6l4-3" stroke="white" stroke-width="3" />
    </g>
    <path
      d="M62 142q6-10 16-10h73q10 0 14 9l9 24q3 11-10 11H63q-14-1-10-12Z"
      fill="#ff8374"
    />
    <circle cx="114" cy="154" r="13" fill="#ffda62" stroke-width="4" />
    <path d="M106 159l15-10M77 39q-14 8-18 24" stroke-width="6" />
    <path d="M181 90h21" stroke-width="9" />
    <g transform="translate(202 90) scale(.42 1)">
      <g class="arm">
        <path d="M0 0v32" stroke-width="13" />
        <g transform="translate(0 32)">
          <g class="grip"
            ><circle r="11" transform="scale(2.381 1)" fill="#8de2cb"
          /></g>
        </g>
      </g>
    </g>
    <use href="#spark" transform="translate(181 32) scale(.7)" />
  </g>
</template>
