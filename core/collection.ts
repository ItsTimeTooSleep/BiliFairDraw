import type { Event } from './protocol.ts'

export const maxAttempts = 5
export type Incident = { at: number; detail: string }
export function drawVersion(e: Event) {
  // Fixed draws already have a round at registration. Signal the lock separately.
  if (e.rules.drawAt && !e.snapshot && !e.cancellation)
    return e.rulesHash + '.scheduled'
  return [
    e.rulesHash,
    e.round,
    !!e.result,
    e.result?.review?.checks.length ?? 0,
    ...(e.cancellation ? ['cancelled'] : []),
  ].join('.')
}
export type Publication = {
  author: string
  url: string
  observed: number
  rulesHash: string
  kind: string
}
export type CollectionState =
  | 'scheduled'
  | 'running'
  | 'failed'
  | 'frozen'
  | 'reviewing'
  | 'complete'
  | 'cancelled'
export type CollectionReport = {
  method: 'server' | 'extension' | 'import'
  state: CollectionState
  started?: number
  collected?: number
  raw?: number
  authenticated?: boolean
  error?: string
  attempts?: number
}
export type BiliSession = {
  state: 'waiting' | 'scanned' | 'connected' | 'expired' | 'off'
  expires?: number
  name?: string
  uid?: string
  url?: string
}
