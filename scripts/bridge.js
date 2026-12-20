// Runs only on the configured first-party site. No grant for frames or arbitrary requests.
if (ALLOWED.includes(location.origin) && window === top) {
  const reply = (data) =>
    window.postMessage({ channel: 'bfd-response-1', ...data }, location.origin)
  let active, gesture
  window.addEventListener(
    'click',
    (ev) => {
      if (ev.isTrusted && ev.target instanceof Element) {
        const button = ev.target.closest('button[data-bfd-source]')
        gesture = button
          ? {
              source: button.dataset.bfdSource,
              review: button.hasAttribute('data-bfd-review'),
              at: performance.now(),
            }
          : undefined
      }
    },
    true,
  )
  function stop() {
    const port = active?.port
    active = undefined
    port?.disconnect()
  }
  window.addEventListener('pagehide', stop)
  window.addEventListener('message', (event) => {
    const data = event.data
    if (
      event.source !== window ||
      event.origin !== location.origin ||
      data?.channel !== 'bfd-request-1'
    )
      return
    if (data.type === 'ping') {
      if (chrome.runtime?.id)
        reply({ ready: true, followReview: true, followTime: true })
      return
    }
    if (data.type === 'cancel' && active?.id === data.id) {
      stop()
      return
    }
    if (data.type === 'saved' && active?.id === data.id && active.review) {
      active.port.postMessage({ saved: data.item })
      return
    }
    if (
      data.type !== 'collect' ||
      !gesture ||
      gesture.review !== (data.review === true) ||
      performance.now() - gesture.at > 1200 ||
      data.draw?.rules?.source !== gesture.source
    )
      return
    gesture = undefined
    const id = data.id
    if (active) {
      reply({ id, error: 'occupied' })
      return
    }
    try {
      const port = chrome.runtime.connect({ name: 'bfd-collect-v1' })
      active = { id, port, review: data.review === true }
      port.onDisconnect.addListener(() => {
        if (active?.port === port) {
          active = undefined
          reply({ id, error: 'bridge' })
        }
      })
      port.onMessage.addListener((message) => {
        if (active?.port !== port) return
        reply({ ...message, id })
        if (message.done || message.error) stop()
      })
      port.postMessage(active.review ? { review: data.draw } : data.draw)
    } catch {
      stop()
      reply({ id, error: 'bridge' })
    }
  })
  reply({ ready: true, followReview: true, followTime: true })
}
