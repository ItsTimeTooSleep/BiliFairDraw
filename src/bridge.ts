import { ref } from 'vue'
import { extension, offline } from './client'
import { capture } from './capture'
import { selectComments } from '../core/filters.ts'
import { type Entry, type Event as Draw, normalize } from '../core/protocol.ts'

export const connected = ref(extension)
const post = (data: object) =>
  window.postMessage({ channel: 'bfd-request-1', ...data }, location.origin)
if (!offline && !extension) {
  window.addEventListener('message', (ev) => {
    if (
      ev.source === window &&
      ev.origin === location.origin &&
      ev.data?.channel === 'bfd-response-1' &&
      ev.data.ready
    )
      connected.value = true
  })
  post({ type: 'ping' })
  window.addEventListener('pageshow', () => post({ type: 'ping' }))
}
export async function collect(
  draw: Draw,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  if (extension) {
    const rows = await capture(
      draw.rules.source,
      signal,
      progress,
      draw.rules.filters,
      draw.rules.cutoff,
    )
    return { count: rows.length, entries: selectComments(rows, draw.rules) }
  }
  if (!connected.value) throw Error('bridge')
  return new Promise<{ count: number; entries: Entry[] }>((resolve, reject) => {
    const id = crypto.randomUUID(),
      entries: Entry[] = []
    let timer = 0
    function timeout() {
      clearTimeout(timer)
      timer = window.setTimeout(() => fail('bridge'), 25000)
    }
    function cleanup() {
      clearTimeout(timer)
      window.removeEventListener('message', receive)
      signal.removeEventListener('abort', cancel)
    }
    function fail(reason: string) {
      cleanup()
      post({ type: 'cancel', id })
      reject(Error(reason))
    }
    function cancel() {
      fail('cancel')
    }
    function receive(ev: MessageEvent) {
      const msg = ev.data
      if (
        ev.source !== window ||
        ev.origin !== location.origin ||
        msg?.channel !== 'bfd-response-1' ||
        msg.id !== id
      )
        return
      timeout()
      if (msg.error) return fail(msg.error)
      if (Number.isSafeInteger(msg.progress)) progress(msg.progress)
      if (Array.isArray(msg.chunk)) {
        if (entries.length + msg.chunk.length > 100000) return fail('records')
        entries.push(...msg.chunk)
      }
      if (msg.done) {
        cleanup()
        try {
          const clean = normalize(
            entries,
            draw.rules.cutoff,
            draw.rules.filters,
          )
          if (
            clean.length !== msg.total ||
            !Number.isSafeInteger(msg.count) ||
            msg.count < msg.total
          )
            throw Error('partial')
          resolve({ entries: clean, count: msg.count })
        } catch {
          fail('partial')
        }
      }
    }
    signal.addEventListener('abort', cancel, { once: true })
    window.addEventListener('message', receive)
    timeout()
    const { rules, registered, rulesHash, id: drawId } = draw
    post({
      type: 'collect',
      id,
      draw: { rules, registered, rulesHash, id: drawId },
    })
  })
}
