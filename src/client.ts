import { challenge } from './challenge'
import type { Comment } from '../core/filters.ts'
import { validationCodes } from '../core/apiErrors.ts'
import { check, normalize, type Entry } from '../core/protocol.ts'
export const extension = location.protocol === 'chrome-extension:'
export const offline = import.meta.env.MODE === 'offline'
export const origin = extension
  ? (await (await fetch('./cloud.json')).json()).origin
  : location.origin
export const verifierUrl = origin + '/downloads/BiliFairDraw-Verifier.zip'
export async function request<T>(
  path: string,
  body?: unknown,
  key?: string,
  invite?: string,
): Promise<T> {
  if (offline) throw Error('offline')
  const action = body
    ? path === 'events'
      ? 'create'
      : path.endsWith('/collect')
        ? 'collect'
        : ''
    : ''
  const token = action ? await challenge(origin, action) : ''
  const device = action
    ? (localStorage.bfdDevice ||= crypto.randomUUID().replaceAll('-', ''))
    : ''
  const res = await fetch(origin + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { 'X-Turnstile': token } : {}),
      ...(device ? { 'X-BFD-Device': device } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { Authorization: 'Bearer ' + key } : {}),
      ...(invite ? { 'X-Invite': invite } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok && res.status !== 400) {
    const code = (await res.json().catch(() => null))?.error
    if (
      [
        'entriesLimit',
        'reactionLimit',
        'attemptsExhausted',
        'collectQuota',
        'challenge',
        'capacity',
        'throttled',
        'quota',
        'expiredDraw',
        'publicationUnavailable',
      ].includes(code)
    )
      throw Error(code)
    if (res.status === 429) throw Error('throttled')
  }
  if (res.status === 413 && path.endsWith('/freeze')) throw Error('profileSize')
  const creating = path === 'events' && !!body
  if (res.status === 400) {
    const code = (await res.json().catch(() => null))?.error
    if (code === 'scheduleWindow') throw Error(code)
    if (code !== 'invalid' && validationCodes.has(code)) throw Error(code)
    if (!creating) throw Error('invalid')
    const local = ['127.0.0.1', 'localhost'].includes(new URL(origin).hostname)
    throw Error(local ? 'localCreateRejected' : 'createRejected')
  }
  if (!res.ok)
    throw Error(
      (
        {
          503: path.endsWith('/freeze') ? 'timestamp' : 'network',
          403: creating ? 'invite' : 'forbidden',
          409: creating ? 'duplicate' : 'locked',
          404: 'missing',
        } as Record<number, string>
      )[res.status] || 'network',
    )
  return res.json()
}
export function exportFile(name: string, x: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' }),
  )
  link.download = name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export function parseRecords(text: string): Comment[] {
  const clean = text.trim().replace(/^\uFEFF/, '')
  const rows = clean.startsWith('[')
    ? JSON.parse(clean)
    : clean
        .split(/\r?\n/)
        .filter((v, i) => v.trim() && (i !== 0 || v.trim() !== 'uid,id,time'))
        .map((line) => {
          const parts = line.split(',').map((s) => s.trim())
          check(parts.length === 3, 'records')
          return { uid: parts[0], id: parts[1], time: Number(parts[2]) }
        })
  normalize(rows, Number.MAX_SAFE_INTEGER)
  return rows
}
