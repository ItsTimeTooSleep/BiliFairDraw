export function followPointer(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  const target = event.currentTarget as HTMLElement
  const { offsetX, offsetY } = event
  // Anchor one highlight across the separate spans in the heading and logo.
  const words = [...target.querySelectorAll<HTMLElement>('.word')]
  const origins = words.map((word) => [
    offsetX - word.offsetLeft,
    offsetY - word.offsetTop,
  ])
  words.forEach((word, i) => {
    const [x, y] = origins[i]
    word.style.setProperty('--spot', x + 'px ' + y + 'px')
  })
}
