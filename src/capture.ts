import {
  capture as read,
  reviewFollowers as review,
  type SaveFollow,
} from '../core/interactions.ts'
import type { Filters } from '../core/filters.ts'
import type { Event as Draw } from '../core/protocol.ts'
export {
  captureError,
  followReport,
  type SaveFollow,
} from '../core/interactions.ts'

// Only the extension uses the browser's Bilibili login. It never reads or
// forwards credentials to Cloud.
const browserRequest: typeof fetch = (url, init) =>
  fetch(url, { ...init, credentials: 'include' })

export function capture(
  source: string,
  signal: AbortSignal,
  progress: (n: number) => void,
  filters?: Filters,
  cutoff?: number,
) {
  return read(source, signal, progress, filters, cutoff, browserRequest)
}
export function reviewFollowers(
  draw: Draw,
  signal: AbortSignal,
  save: SaveFollow,
  progress: (n: number) => void,
) {
  return review(draw, signal, save, progress, browserRequest)
}
