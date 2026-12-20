import { project, validateFilters, type Filters } from './filters.ts'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import type { requestStamp } from './timestamp.ts'

export const quicknet = {
  hash: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  public_key:
    '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  schemeID: 'bls-unchained-g1-rfc9380',
  period: 3,
  genesis_time: 1692803367,
  metadata: { beaconID: 'quicknet' },
  groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
}
export interface Prize {
  name: string
  count: number
}
export type Amendment = { reason: string } & (
  { after: number; bonus?: never } | { bonus: Prize; after?: never }
)
export const maxChanges = 32
export interface Rules {
  filters?: Filters
  source: string
  title: string
  prize: string
  extraPrizes?: Prize[]
  changes?: (Amendment & { at: number })[]
  count: number
  reserves: number
  cutoff: number
}
// Only creation requests can use "now". Stored rules always contain Unix seconds.
export type CreateRules = Omit<Rules, 'prize' | 'cutoff'> & {
  prize?: string
  cutoff: number | 'now'
}
export function registerDraw(input: CreateRules, registered = now()) {
  check(input.changes === undefined)
  const { prize = '', cutoff } = input
  return register(
    { ...input, prize, cutoff: cutoff === 'now' ? registered : cutoff },
    registered,
  )
}
export interface Entry {
  uid: string
  id: string
  time: number
}
export interface Beacon {
  round: number
  signature: string
  randomness: string
}
export interface Event {
  version: 'BFD/2'
  id: string
  rules: Rules
  rulesHash: string
  round: number
  registered: number
  snapshot?: { entries: Entry[]; hash: string; at: number; timestamp: string }
  result?: { beacon: Beacon; ranking: string[] }
}
export const now = () => Math.floor(Date.now() / 1000)
export function check(ok: unknown, message = 'invalid'): asserts ok {
  if (!ok) throw Error(message)
}
export function canonical(x: any): string {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']'
  if (x !== null && typeof x === 'object')
    return (
      '{' +
      Object.keys(x)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(x[k]))
        .join(',') +
      '}'
    )
  check(
    typeof x === 'string' || typeof x === 'boolean' || Number.isSafeInteger(x),
  )
  return JSON.stringify(x)
}
export const hash = (x: any) =>
  bytesToHex(sha256(new TextEncoder().encode(canonical(x))))
export const delaySeconds = 600
export const roundFor = (at: number) =>
  Math.ceil((at + delaySeconds - quicknet.genesis_time) / quicknet.period) + 1
export const atRound = (r: number) =>
  quicknet.genesis_time + (r - 1) * quicknet.period
export function sourceOf(input: string) {
  const m = input
    .trim()
    .match(
      /^(?:(?:https?:\/\/)?(?:(?:www\.)?bilibili\.com\/(?:opus|video|dynamic)\/|t\.bilibili\.com\/))?([1-9]\d{0,19}|BV[a-zA-Z0-9]{10})\/?(?:[?#].*)?$/,
    )
  return m?.[1] || ''
}
function validText(s: string, limit: number, optional = false) {
  check(
    typeof s === 'string' &&
      s.trim() === s &&
      (optional || s.length > 0) &&
      s.length <= limit &&
      !/[\u0000-\u001f\u202a-\u202e]/.test(s),
  )
}
function validatePrize(p: Prize) {
  check(
    p &&
      Object.keys(p).sort().join() === 'count,name' &&
      Number.isSafeInteger(p.count) &&
      p.count > 0 &&
      p.count <= 1000,
  )
  validText(p.name, 80, true)
}
// count always includes every winner. Additions never shift earlier prize ranges.
export function prizeGroups(r: Rules): Prize[] {
  const rest = [
    ...(r.extraPrizes ?? []),
    ...(r.changes ?? []).flatMap((c) => (c.bonus ? [c.bonus] : [])),
  ]
  return [
    { name: r.prize, count: r.count - rest.reduce((n, p) => n + p.count, 0) },
    ...rest,
  ]
}
export function prizeRanges(r: Rules) {
  let end = 0
  return prizeGroups(r).map((p) => {
    const start = end + 1
    end += p.count
    return { ...p, start, end }
  })
}
export function confirmAfter(r: Rules) {
  return r.changes?.findLast((c) => c.after !== undefined)?.after ?? 0
}
function validateChanges(r: Rules, registered: number) {
  if (r.extraPrizes !== undefined) {
    check(
      Array.isArray(r.extraPrizes) &&
        r.extraPrizes.length > 0 &&
        r.extraPrizes.length < r.count,
    )
    r.extraPrizes.forEach(validatePrize)
  }
  if (r.changes !== undefined) {
    check(
      Array.isArray(r.changes) &&
        r.changes.length > 0 &&
        r.changes.length <= maxChanges,
    )
    let last = registered,
      after = r.cutoff
    for (const c of r.changes) {
      check(
        c && Number.isSafeInteger(c.at) && c.at >= last && c.at < 4102444800,
      )
      last = c.at
      validText(c.reason, 160)
      const keys = Object.keys(c).sort().join()
      if (c.after !== undefined) {
        check(
          keys === 'after,at,reason' &&
            Number.isSafeInteger(c.after) &&
            c.after > Math.max(after, last) &&
            c.after < 4102444800,
          'delay',
        )
        after = c.after
      } else {
        check(keys === 'at,bonus,reason')
        validatePrize(c.bonus)
      }
    }
  }
  check(prizeGroups(r)[0].count >= 1)
}
export function register(r: Rules, registered = now()): Event {
  const keys = ['count', 'cutoff', 'prize', 'reserves', 'source', 'title']
  if (r.extraPrizes !== undefined) keys.push('extraPrizes')
  if (r.changes !== undefined) keys.push('changes')
  if (r.filters !== undefined) keys.push('filters')
  check(Object.keys(r).sort().join() === keys.sort().join())
  check(
    typeof r.source === 'string' && r.source && sourceOf(r.source) === r.source,
    'source',
  )
  validText(r.title, 80)
  validText(r.prize, 80, true)
  check(
    [registered, r.count, r.reserves, r.cutoff].every(Number.isSafeInteger) &&
      r.count >= 1 &&
      r.reserves >= 0 &&
      r.count + r.reserves <= 1000,
  )
  check(
    registered >= quicknet.genesis_time &&
      registered < 4102444800 &&
      r.cutoff > 0 &&
      r.cutoff < 4102444800,
    'time',
  )
  validateChanges(r, registered)
  if (r.filters !== undefined) validateFilters(r.filters, r.cutoff, r.source)
  const version = 'BFD/2'
  const id = hash([version, r.source])
  return {
    version,
    id,
    rules: r,
    registered,
    round: 0,
    rulesHash: hash([version, id, quicknet.hash, delaySeconds, r]),
  }
}
export function amend(event: Event, input: Amendment, at = now()): Event {
  check(event.version === 'BFD/2' && !event.snapshot && !event.result, 'locked')
  check(input && typeof input === 'object' && !('at' in input))
  const r = event.rules
  return register(
    {
      ...r,
      count: r.count + (input.bonus?.count ?? 0),
      changes: [...(r.changes ?? []), { ...input, at }],
    },
    event.registered,
  )
}
// Rebuild each public commitment from a validated document, including the
// original registration. No server-supplied list of trusted hashes is needed.
export function ruleHistory(event: Event): Event[] {
  const { changes = [], ...original } = event.rules
  original.count -= changes.reduce((n, c) => n + (c.bonus?.count ?? 0), 0)
  const versions = [register(original, event.registered)]
  for (const { at, ...input } of changes)
    versions.push(amend(versions.at(-1)!, input, at))
  return versions
}
const compare = (a: string, b: string) =>
  a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)
export const normalize = project
function prepareList(event: Event, entries: Entry[], at: number) {
  const r = event.rules
  check(
    !event.snapshot &&
      Number.isSafeInteger(at) &&
      at >= event.registered &&
      at >= (r.changes?.at(-1)?.at ?? 0) &&
      at >= confirmAfter(r) &&
      at > r.cutoff,
    'window',
  )
  const list = normalize(entries, r.cutoff, r.filters)
  check(list.length >= r.count + r.reserves, 'few')
  return { entries: list, hash: hash(list) }
}
export function stampData(event: Event, listHash: string) {
  return new TextEncoder().encode(
    canonical(['BFD/2', event.id, event.rulesHash, listHash]),
  )
}
export function freeze(
  event: Event,
  entries: Entry[],
  at: number,
  timestamp: string,
): Event {
  const list = prepareList(event, entries, at)
  check(
    typeof timestamp === 'string' &&
      timestamp.length > 0 &&
      timestamp.length <= 32768,
    'timestamp',
  )
  return {
    ...event,
    round: roundFor(at),
    snapshot: { ...list, at, timestamp },
  }
}
export async function freezeWithStamp(
  event: Event,
  entries: Entry[],
  clock = now,
  issue?: typeof requestStamp,
) {
  const started = clock()
  const list = prepareList(event, entries, started)
  const data = stampData(event, list.hash)
  try {
    const { requestStamp, stampTime } = await import('./timestamp.ts')
    const timestamp = await (issue ?? requestStamp)(data)
    const at = await stampTime(data, timestamp)
    check(
      at >= event.registered &&
        at > event.rules.cutoff &&
        at >= started - 30 &&
        at <= clock() + 30,
      'timestamp',
    )
    return freeze(event, list.entries, at, timestamp)
  } catch {
    throw Error('timestamp')
  }
}

// For comparing or exporting an already verified event, without network or signature checks.
export function structure(e: Event) {
  const registered = register(e.rules, e.registered)
  const base = e.snapshot
    ? freeze(
        registered,
        e.snapshot.entries,
        e.snapshot.at,
        e.snapshot.timestamp,
      )
    : registered
  const { result, ...rest } = e
  check(canonical(rest) === canonical(base), 'commitment')
  return base
}
export async function validate(e: Event) {
  const base = structure(e)
  const s = base.snapshot
  if (s) {
    const { stampTime } = await import('./timestamp.ts')
    const at = await stampTime(stampData(base, s.hash), s.timestamp)
    check(at === s.at, 'timestamp')
  }
  return base
}
export async function authenticate(b: Beacon, round: number) {
  check(
    b.round === round &&
      Number.isSafeInteger(round) &&
      round > 0 &&
      typeof b.signature === 'string' &&
      typeof b.randomness === 'string' &&
      /^[a-f0-9]{96}$/.test(b.signature) &&
      /^[a-f0-9]{64}$/.test(b.randomness),
    'beacon',
  )
  const get = async () => b
  // Feed an offline packet to the official verifier, with locally pinned chain metadata.
  const { fetchBeacon } = await import('drand-client')
  await fetchBeacon(
    {
      options: { disableBeaconVerification: false, noCache: true },
      get,
      latest: get,
      chain: () => ({ baseUrl: '', info: async () => quicknet }),
    },
    round,
  )
}
export async function resolveDraw(e: Event, beacon: Beacon): Promise<Event> {
  const event = await validate(e),
    s = event.snapshot
  check(s, 'missing')
  await authenticate(beacon, event.round)
  const seed = hash([event.version, event.rulesHash, s.hash, beacon.randomness])
  const ranking = s.entries
    .map(({ uid, id }) => ({
      uid,
      id,
      score: hash(
        event.rules.filters?.keep === 'all' ? [seed, uid, id] : [seed, uid],
      ),
    }))
    .sort(
      (a, b) =>
        compare(a.score, b.score) ||
        compare(a.uid, b.uid) ||
        compare(a.id, b.id),
    )
    .slice(0, event.rules.count + event.rules.reserves)
    .map((x) => x.uid)
  return {
    ...event,
    result: {
      beacon: {
        round: beacon.round,
        signature: beacon.signature,
        randomness: beacon.randomness,
      },
      ranking,
    },
  }
}
export async function verify(e: Event, prior?: Event) {
  const base = structure(e)
  if (prior) {
    const pinned = structure(prior)
    check(pinned.snapshot && canonical(base) === canonical(pinned), 'changed')
  }
  check(e.result, 'missing')
  const expected = await resolveDraw(base, e.result.beacon)
  check(canonical(expected) === canonical(e), 'ranking')
  return expected
}
export async function downloadBeacon(round: number) {
  for (const host of ['api.drand.sh', 'api2.drand.sh']) {
    try {
      const res = await fetch(
        'https://' + host + '/' + quicknet.hash + '/public/' + round,
        { signal: AbortSignal.timeout(8500) },
      )
      if (!res.ok) continue
      const b: Beacon = await res.json()
      await authenticate(b, round)
      return b
    } catch {
      /* A different relay may provide the same signed round. */
    }
  }
  throw Error('unavailable')
}
export interface LogRow {
  seq: number
  prev: string
  id: string
  kind: 'registered' | 'amended' | 'frozen' | 'drawn'
  at: number
  digest: string
  head: string
}
export function append(last: LogRow | undefined, e: Event, at: number): LogRow {
  const data = {
    seq: (last?.seq ?? 0) + 1,
    prev: last?.head ?? '0'.repeat(64),
    id: e.id,
    kind: e.result
      ? ('drawn' as const)
      : e.snapshot
        ? ('frozen' as const)
        : e.rules.changes?.length
          ? ('amended' as const)
          : ('registered' as const),
    at,
    digest: hash(e),
  }
  return { ...data, head: hash(data) }
}
export function audit(rows: LogRow[], old: LogRow[] = []) {
  check(rows.length >= old.length, 'rollback')
  const seen = new Map<string, string>()
  rows.forEach(({ head, ...row }, i) => {
    check(
      row.seq === i + 1 &&
        row.prev === (rows[i - 1]?.head ?? '0'.repeat(64)) &&
        head === hash(row) &&
        (!old[i] || old[i].head === head),
      'fork',
    )
    const state = seen.get(row.id)
    check(
      !state
        ? row.kind === 'registered'
        : state === 'registered' || state === 'amended'
          ? row.kind === 'amended' || row.kind === 'frozen'
          : state === 'frozen' && row.kind === 'drawn',
      'duplicate',
    )
    seen.set(row.id, row.kind)
  })
}
