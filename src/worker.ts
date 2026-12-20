/// <reference types="chrome" />
import { capture } from './capture.ts'
import { selectComments } from '../core/filters.ts'
import { register } from '../core/protocol.ts'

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
  port.onMessage.addListener(async (request) => {
    if (started) return
    started = true
    function send(message: unknown) {
      if (!controller.signal.aborted) port.postMessage(message)
    }
    try {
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
      for (let offset = 0; offset < entries.length; offset += 1000)
        send({ chunk: entries.slice(offset, offset + 1000) })
      send({ done: true, count: rows.length, total: entries.length })
    } catch (e) {
      send({
        error:
          e instanceof Error &&
          [
            'metadata',
            'author',
            'emptySource',
            'partial',
            'mismatch',
            'records',
          ].includes(e.message)
            ? e.message
            : 'capture',
      })
    }
  })
})
