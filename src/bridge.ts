import { ref } from 'vue'
import { extension, offline } from './client'
import { capture, reviewFollowers, type SaveFollow } from './capture'
import {
  previewProfilesFor,
  type PreviewProfile as Preview,
} from '../core/profiles.ts'
import { selectComments } from '../core/filters.ts'
import { type Entry, type Event as Draw, normalize } from '../core/protocol.ts'

export const connected = ref(extension)
let supportsReview = extension
let supportsFollowTime = extension
const post = (data: object) =>
  window.postMessage({ channel: 'bfd-request-1', ...data }, location.origin)
if (!offline && !extension) {
  window.addEventListener('message', (ev) => {
    if (
      ev.source === window &&
      ev.origin === location.origin &&
      ev.data?.channel === 'bfd-response-1' &&
      ev.data.ready
    ) {
      connected.value = true
      supportsReview = ev.data.followReview === true
      supportsFollowTime = ev.data.followTime === true
    }
  })
  post({ type: 'ping' })
  window.addEventListener('pageshow', () => post({ type: 'ping' }))
}
export async function collect(
  draw: Draw,
  signal: AbortSignal,
  progress: (n: number) => void,
  save?: SaveFollow,
  profilesRequested = false,
) {
  if (extension) {
    if (save) {
      await reviewFollowers(draw, signal, save, progress)
      return { count: 0, entries: [], profiles: [] }
    }
    const rows = await capture(
      draw.rules.source,
      signal,
      progress,
      draw.rules.filters,
      draw.rules.cutoff,
    )
    const entries = selectComments(rows, draw.rules)
    return {
      count: rows.length,
      entries,
      profiles: profilesRequested
        ? previewProfilesFor(
            entries,
            rows,
            draw.rules.filters?.scope === 'none',
          )
        : [],
    }
  }
  if (!connected.value) throw Error('bridge')
  if (draw.rules.filters?.followMode === 'afterWithTime' && !supportsFollowTime)
    throw Error('updateExtension')
  if (draw.rules.filters?.followMode && !supportsReview)
    throw Error('updateExtension')
  return new Promise<{ count: number; entries: Entry[]; profiles: Preview[] }>(
    (resolve, reject) => {
      const id = crypto.randomUUID(),
        profiles: Preview[] = [],
        entries: Entry[] = []
      let timer = 0
      function timeout() {
        clearTimeout(timer)
        timer = window.setTimeout(() => fail('bridge'), save ? 40000 : 25000)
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
      let saving = false
      async function receive(ev: MessageEvent) {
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
        if (save) {
          if (saving) return fail('transfer')
          if (msg.done) {
            if (!msg.review) return fail('bridge')
            cleanup()
            resolve({ count: 0, entries: [], profiles: [] })
          } else if (msg.candidate) {
            saving = true
            try {
              const { uid, following, late } = msg.candidate
              const item = await save(uid, following, late)
              if (!signal.aborted) {
                timeout()
                post({ type: 'saved', id, item })
              }
            } catch (err) {
              fail(err instanceof Error ? err.message : 'transfer')
            } finally {
              saving = false
            }
          }
          return
        }
        if (Array.isArray(msg.chunk)) {
          if (entries.length + msg.chunk.length > 100000) return fail('records')
          entries.push(...msg.chunk)
          if (profilesRequested && Array.isArray(msg.profiles)) {
            if (msg.profiles.length > msg.chunk.length) return fail('transfer')
            profiles.push(...msg.profiles)
          }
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
              throw Error('transfer')
            resolve({
              entries: clean,
              count: msg.count,
              profiles: previewProfilesFor(
                clean,
                profiles,
                draw.rules.filters?.scope === 'none',
              ),
            })
          } catch {
            fail('transfer')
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
        review: !!save,
        draw: save
          ? draw
          : {
              rules,
              registered,
              rulesHash,
              id: drawId,
              profiles: profilesRequested,
            },
      })
    },
  )
}
