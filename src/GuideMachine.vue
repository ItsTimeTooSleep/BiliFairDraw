<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, useId } from 'vue'
import {
  bowl,
  colors,
  duration,
  initial,
  offsets,
  orbit,
  pegRadius,
  simulate,
} from './guideMachine'

const machine = ref<SVGGElement>()
const clip = useId()
const balls = shallowRef(initial)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let observer: IntersectionObserver | undefined
let tracks: Animation[] = []

function pose({ x, y, angle }: (typeof initial)[number]) {
  return `translate(${x.toFixed(3)}px,${y.toFixed(3)}px) rotate(${angle.toFixed(2)}deg)`
}

function stop() {
  observer?.disconnect()
  tracks.forEach((track) => track.cancel())
  tracks = []
}

function play() {
  observer?.disconnect()
  const root = machine.value
  if (!root || motion.matches || tracks.length) return
  const delay = root.closest('.trail') ? 570 : 120
  const samples = simulate(balls.value)
  const timing = { duration, delay, fill: 'backwards' as const }
  tracks = [...root.querySelectorAll('.mini-ball')].map((el, i) =>
    el.animate(
      samples.map((s) => ({ transform: pose(s.balls[i]) })),
      timing,
    ),
  )
  // The visible pegs, crank and grip use the same shaft samples as the solver.
  const rotation = samples.map((s) => ({
    transform: 'rotate(' + s.angle + 'deg)',
  }))
  for (const el of root.querySelectorAll('.rotor, .arm'))
    tracks.push(el.animate(rotation, timing))
  tracks.push(
    root.querySelector('.grip')!.animate(
      samples.map((s) => ({ transform: 'rotate(' + -s.angle + 'deg)' })),
      timing,
    ),
  )
  balls.value = samples.at(-1)!.balls
}
onMounted(() => {
  motion.addEventListener('change', stop)
  if (motion.matches || !('IntersectionObserver' in window)) return
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.intersectionRatio >= 0.4)) play()
    },
    { threshold: 0.4 },
  )
  observer.observe(machine.value!)
})
onUnmounted(() => {
  motion.removeEventListener('change', stop)
  stop()
})
</script>
<template>
  <g ref="machine" class="mini-machine">
    <path
      d="M62 143q5-12 17-12h70q12 0 17 12l10 23q4 11-9 11H60q-12-1-8-12Z"
      fill="#ff8374"
    />
    <path d="M70 162l4-10" stroke="#ffdad2" stroke-width="6" />
    <use
      href="#lucky"
      transform="translate(114 159) scale(.43)"
      stroke-width="8"
    />
    <g transform="translate(113 79)">
      <circle :r="bowl + 2.5" fill="#fffefa" />
      <path
        d="M-59 13Q0 52 61 -6A61 61 0 0 1 -59 13"
        stroke="none"
        fill="#d1f2eb"
      />
      <defs
        ><clipPath :id="clip"><circle :r="bowl + 1" /></clipPath
      ></defs>
      <g :clip-path="'url(#' + clip + ')'"
        ><g class="rotor">
          <g
            v-for="angle in offsets"
            :key="angle"
            :transform="'rotate(' + angle + ')'"
          >
            <circle
              :cx="orbit"
              :r="pegRadius - 1.6"
              fill="#ffbb71"
              stroke-width="3.2"
            />
          </g> </g
      ></g>
      <g
        v-for="(ball, i) in balls"
        :key="i"
        class="mini-ball"
        :style="{ transform: pose(ball) }"
        stroke-width="3.6"
      >
        <circle r="15" fill="#fff4dd" />
        <path d="M-15 0a15 15 0 0 1 30 0Q0 6-15 0Z" :fill="colors[i]" />
        <path d="M-8-6l4-3" stroke="white" stroke-width="3" />
      </g>
      <circle :r="bowl + 2.5" />
      <path d="M-52-20q4-13 18-23" stroke="white" stroke-width="5" />
    </g>
    <path d="M178 79h20" stroke-width="9" />
    <g transform="translate(198 79) scale(.42 1)">
      <g class="arm">
        <path d="M0 0v32" stroke-width="13" />
        <g transform="translate(0 32)">
          <g class="grip"
            ><circle r="11" transform="scale(2.381 1)" fill="#8de2cb"
          /></g>
        </g>
      </g>
    </g>
    <use href="#spark" transform="translate(181 29) scale(.7)" />
  </g>
</template>
