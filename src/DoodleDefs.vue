<template>
  <!-- Shared ink drawings. Each use inherits the stroke from its scene. -->
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <defs>
      <path
        id="spark"
        d="M-1-23Q4-5 18-2Q4 3 2 22Q-2 5-18 1Q-4-5-1-23Z"
        fill="#ffda59"
      />
      <path
        id="lucky"
        d="M-6-19Q0-34 7-18L11-10L22-8Q35-6 23 5L17 11L18 22Q18 32 5 25L-2 21L-13 26Q-25 30-21 15L-19 8L-27-1Q-34-11-20-11L-10-11Z"
        fill="#ffda59"
      />
      <g id="chick">
        <path d="M-8-28Q-24-47-2-37Q6-53 9-30" fill="#ffd750" />
        <path
          d="M-39 2C-37-19-24-32-3-32C21-33 34-18 37 0C54 5 47 20 33 18C19 35-27 34-37 19Q-57 15-39 2Z"
          fill="#ffdc56"
        />
        <path
          d="M-30 19Q9 32 34 11Q30 25 3 26Q-17 27-30 19"
          fill="#ffbb47"
          stroke="none"
        />
        <path d="M-19-3v3M9-4v3" stroke-width="6" />
        <path
          d="M-11 6Q-5-1 2 5Q-4 13-11 6Z"
          fill="#ff8856"
          stroke-width="2.5"
        />
        <path d="M-29 7l5-1M17 5h5" stroke="#ff926f" stroke-width="6" />
      </g>
      <g id="bunny">
        <path
          d="M-63-58C-95-107-102-172-73-179C-45-185-28-124-20-78L11-80C11-142 37-196 63-184C92-171 68-99 54-65C83-51 103-21 103 11C104 60 58 79-5 78C-76 78-112 54-109 8Q-106-34-63-58Z"
          fill="#fffef8"
        />
        <path
          d="M-65-82Q-101-170-71-159Q-58-151-42-88Q-46-78-65-82M29-95Q39-177 58-163Q71-151 44-90Z"
          fill="#ffb7ac"
          stroke="none"
        />
        <path
          d="M-100 31Q-53 89 93 33Q76 75-8 74Q-82 73-100 31"
          fill="#ffe6ce"
          stroke="none"
        />
        <ellipse
          cx="-69"
          cy="28"
          rx="18"
          ry="11"
          fill="#ffafa2"
          stroke="none"
        />
        <ellipse cx="46" cy="26" rx="18" ry="11" fill="#ffafa2" stroke="none" />
        <path d="M-52 4v7M27 1v7" stroke-width="11" />
        <path d="M-22 16Q-14 26-9 15Q-2 25 5 14" stroke-width="4" />
        <path
          d="M-74 26l-3 6M-65 25l-3 6M45 22l-3 7M54 22l-3 7"
          stroke="#f47c72"
          stroke-width="3"
        />
      </g>
      <g id="stub">
        <path
          d="M-62-32H60Q66-32 66-24V-12C49-10 49 11 66 11V25Q66 32 59 32H-60Q-66 32-66 25V11C-51 10-51-10-66-11V-25Q-66-32-62-32Z"
          fill="#ffde71"
        />
        <path d="M-40-30V30M40-30V30" stroke-dasharray="5 7" stroke-width="3" />
        <use href="#lucky" transform="scale(.67)" style="fill: #fff8df" />
        <path
          d="M-24-11l-5-5M24-11l5-5M-25 10l-5 2M25 9l5 2"
          stroke-width="3"
        />
      </g>
    </defs>
  </svg>
</template>

<style>
.doodle {
  display: block;
  width: 100%;
  overflow: visible;
  stroke: #482f2b;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
}
.doodle .glint {
  transform-box: fill-box;
  transform-origin: center;
}
.play .glint {
  animation: twinkle 0.42s var(--glint-at, 1.87s) cubic-bezier(0.3, 0, 0.26, 1);
}
@keyframes twinkle {
  30% {
    transform: scale(0.72) rotate(-12deg);
  }
  68% {
    transform: scale(1.13) rotate(7deg);
  }
}
</style>
