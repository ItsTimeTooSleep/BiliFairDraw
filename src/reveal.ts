import type { ObjectDirective } from 'vue'

// Reset only after a complete exit, so small scroll reversals never restart a scene.
let observer: IntersectionObserver | undefined
const once = new WeakSet<Element>()
export const vReveal: ObjectDirective<Element> = {
  mounted(el, { modifiers }) {
    if (!('IntersectionObserver' in window)) {
      el.classList.add('play')
      return
    }
    observer ??= new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio, isIntersecting } of entries) {
          if (intersectionRatio >= 0.16) {
            target.classList.add('play')
            if (once.has(target)) observer?.unobserve(target)
          } else if (!isIntersecting && !once.has(target))
            target.classList.remove('play')
        }
      },
      { threshold: [0, 0.16] },
    )
    if (modifiers.once) once.add(el)
    el.classList.add('reveal')
    observer.observe(el)
  },
  unmounted(el) {
    observer?.unobserve(el)
  },
}
