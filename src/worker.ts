/// <reference types="chrome" />
import { capture, captureError, reviewFollowers } from './capture.ts'
import { previewProfilesFor } from '../core/profiles.ts'
import { selectComments } from '../core/filters.ts'
import { register, verify, type FollowCheck } from '../core/protocol.ts'

declare const CLOUD: string
declare const ALLOWED: string[]
chrome.action.onClicked.addListener(() =>
  chrome.tabs.create({ url: CLOUD + '/draws' }),
)
chrome.runtime.onConnect.addListener((port) => {
  const sender = port.sender
  if (
    port.name !== 'bfd-collect-v1' ||
    sender?.id !== chrome.runtime.id ||
    sender.frameId !== 0 ||
    !sender.url ||
    !ALLOWED.includes(new URL(sender.url).origin)
  ) {
    port.disconnect()
    return
  }
  const controller = new AbortController()
  port.onDisconnect.addListener(() => controller.abort())
  let started = false
  let acknowledge: ((item: FollowCheck) => void) | undefined
  port.onMessage.addListener(async (request) => {
    if (acknowledge && request.saved) {
      acknowledge(request.saved)
      return
    }
    if (started) return
    started = true
    function send(message: unknown) {
      if (!controller.signal.aborted) port.postMessage(message)
    }
    try {
      if (request.review) {
        // Only check the next candidate of a verified draw. No arbitrary UID
        // or host credential is accepted from the website.
        const draw = await verify(request.review)
        await reviewFollowers(
          draw,
          controller.signal,
          (uid, following, late) =>
            new Promise((resolve, reject) => {
              const close = () => {
                acknowledge = undefined
                clearTimeout(timer)
                controller.signal.removeEventListener('abort', cancel)
              }
              const cancel = () => {
                close()
                reject(Error('bridge'))
              }
              const timer = setTimeout(cancel, 25000)
              acknowledge = (item) => {
                close()
                resolve(item)
              }
              controller.signal.addEventListener('abort', cancel, {
                once: true,
              })
              send({ candidate: { uid, following, late } })
            }),
          (n) => send({ progress: n }),
        )
        send({ done: true, review: true })
        return
      }
      const event = register(request.rules, request.registered)
      if (event.id !== request.id || event.rulesHash !== request.rulesHash)
        throw Error('mismatch')
      const rows = await capture(
        event.rules.source,
        controller.signal,
        (n) => send({ progress: n }),
        event.rules.filters,
        event.rules.cutoff,
      )
      const entries = selectComments(rows, event.rules)
      const profiles = new Map(
        (request.profiles
          ? previewProfilesFor(
              entries,
              rows,
              event.rules.filters?.scope === 'none',
            )
          : []
        ).map((row) => [row.id, row]),
      )
      for (let offset = 0; offset < entries.length; offset += 250) {
        const chunk = entries.slice(offset, offset + 250)
        send({
          chunk,
          profiles: chunk.flatMap((entry) => profiles.get(entry.id) ?? []),
        })
      }
      send({ done: true, count: rows.length, total: entries.length })
    } catch (e) {
      send({ error: captureError(e) })
    }
  })
})
