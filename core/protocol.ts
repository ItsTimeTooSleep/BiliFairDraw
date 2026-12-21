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
export const drawPresets = { quick: 15, notice: 600 } as const
export type DrawMode = keyof typeof drawPresets
export interface DrawTiming {
  mode: DrawMode
  seconds: number
}
export const minWait = 15
export const maxWait = 86400
export function validTiming(timing: DrawTiming) {
  return (
    !!timing &&
    Object.keys(timing).sort().join() === 'mode,seconds' &&
    (timing.mode === 'quick' || timing.mode === 'notice') &&
    Number.isSafeInteger(timing.seconds) &&
    timing.seconds >= minWait &&
    timing.seconds <= maxWait
  )
}
// The original BFD/2 wire format commits to a ten-minute notice period.
const originalTiming = { mode: 'notice', seconds: 600 } as const
export const timingOf = (r: Pick<Rules, 'timing'>) => r.timing ?? originalTiming
export interface Rules {
  instance?: string
  // Omitted in original BFD/2 host submissions (extension or imported file).
  collection?: 'server'
  // Automatic collection starts without a separate host request.
  auto?: true
  // Absolute quicknet time, mutually exclusive with a relative wait.
  drawAt?: number
  timing?: DrawTiming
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
  check(input.drawAt === undefined || input.timing === undefined, 'drawAt')
  const { prize = '', cutoff, timing, ...rules } = input
  if (timing !== undefined) check(validTiming(timing), 'timing')
  // Keep the original representation for the identical notice preset.
  const original =
    !timing ||
    (timing.mode === originalTiming.mode &&
      timing.seconds === originalTiming.seconds)
  return register(
    {
      ...rules,
      ...(!original ? { timing } : {}),
      prize,
      cutoff: cutoff === 'now' ? registered : cutoff,
    },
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
export interface FollowCheck {
  uid: string
  following: boolean
  // Only a cutoff comparison leaves the author's device.
  late?: boolean
  at: number
}
export const passedFollow = (item: FollowCheck) => item.following && !item.late
export interface FollowReview {
  order: string[]
  checks: FollowCheck[]
  next?: string
}
export const cancellationReasons = [
  'source',
  'prize',
  'entries',
  'rules',
  'other',
] as const
export type Cancellation = {
  reason: (typeof cancellationReasons)[number]
  detail?: string
}
export interface Event {
  version: 'BFD/2'
  id: string
  rules: Rules
  rulesHash: string
  round: number
  registered: number
  cancellation?: Cancellation & { at: number }
  snapshot?: { entries: Entry[]; hash: string; at: number; timestamp: string }
  result?: { beacon: Beacon; ranking: string[]; review?: FollowReview }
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
export const roundFor = (
  at: number,
  seconds: number = originalTiming.seconds,
) => Math.ceil((at + seconds - quicknet.genesis_time) / quicknet.period) + 1
export const atRound = (r: number) =>
  quicknet.genesis_time + (r - 1) * quicknet.period
export function validDrawAt(at: number, cutoff: number, registered: number) {
  return (
    Number.isSafeInteger(at) &&
    at < 4102444800 &&
    at >= Math.max(cutoff, registered) + minWait &&
    atRound(roundFor(at, 0)) === at
  )
}
export function sourceOf(input: string) {
  const m = input
    .trim()
    .match(
      /^(?:(?:https?:\/\/)?(?:(?:www\.)?bilibili\.com\/(?:opus|video|dynamic)\/|t\.bilibili\.com\/))?([1-9]\d{0,19}|BV[a-zA-Z0-9]{10})\/?(?:[?#].*)?$/,
    )
  return m?.[1] || ''
}
function validText(
  s: string,
  limit: number,
  optional = false,
  code = 'invalid',
) {
  check(
    typeof s === 'string' &&
      s.trim() === s &&
      (optional || s.length > 0) &&
      s.length <= limit &&
      !/[\u0000-\u001f\u202a-\u202e]/.test(s),
    code,
  )
}
function validatePrize(p: Prize) {
  check(
    p &&
      Object.keys(p).sort().join() === 'count,name' &&
      Number.isSafeInteger(p.count) &&
      p.count > 0 &&
      p.count <= 1000,
    'prize',
  )
  validText(p.name, 80, true, 'prize')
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
      'prize',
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
  check(prizeGroups(r)[0].count >= 1, 'prize')
}
export function drawId(source: string, instance?: string) {
  return hash(instance ? ['BFD/2', source, instance] : ['BFD/2', source])
}
export function register(r: Rules, registered = now()): Event {
  const keys = ['count', 'cutoff', 'prize', 'reserves', 'source', 'title']
  if (r.instance !== undefined) {
    check(
      typeof r.instance === 'string' && /^[0-9a-f]{32}$/.test(r.instance),
      'invalid',
    )
    keys.push('instance')
  }
  if (r.extraPrizes !== undefined) keys.push('extraPrizes')
  if (r.changes !== undefined) keys.push('changes')
  if (r.filters !== undefined) keys.push('filters')
  if (r.collection !== undefined) {
    check(r.collection === 'server', 'invalid')
    keys.push('collection')
  }
  if (r.timing !== undefined) {
    check(validTiming(r.timing), 'timing')
    keys.push('timing')
  }
  check(
    typeof r.source === 'string' && r.source && sourceOf(r.source) === r.source,
    'source',
  )
  validText(r.title, 80, false, 'title')
  validText(r.prize, 80, true, 'prize')
  check(
    Number.isSafeInteger(r.count) &&
      Number.isSafeInteger(r.reserves) &&
      r.count >= 1 &&
      r.reserves >= 0 &&
      r.count + r.reserves <= 1000,
    'slots',
  )
  check(
    Number.isSafeInteger(registered) &&
      registered >= quicknet.genesis_time &&
      registered < 4102444800,
    'registrationTime',
  )
  check(
    Number.isSafeInteger(r.cutoff) && r.cutoff > 0 && r.cutoff < 4102444800,
    'time',
  )
  if (r.auto !== undefined) {
    check(r.collection === 'server' && r.auto === true)
    keys.push('auto')
  }
  if (r.drawAt !== undefined) {
    check(
      r.auto && !r.timing && validDrawAt(r.drawAt, r.cutoff, registered),
      'drawAt',
    )
    keys.push('drawAt')
  }
  check(Object.keys(r).sort().join() === keys.sort().join())
  validateChanges(r, registered)
  if (r.drawAt)
    check(
      confirmAfter(r) < r.drawAt &&
        (r.changes?.at(-1)?.at ?? registered) < r.drawAt,
      'roundClosed',
    )
  if (r.filters !== undefined) validateFilters(r.filters, r.cutoff, r.source)
  const version = 'BFD/2'
  const id = drawId(r.source, r.instance)
  return {
    version,
    id,
    rules: r,
    registered,
    round: r.drawAt ? roundFor(r.drawAt, 0) : 0,
    rulesHash: hash([
      version,
      id,
      quicknet.hash,
      r.drawAt ? 0 : timingOf(r).seconds,
      r,
    ]),
  }
}
function checkMutable(event: Event) {
  check(
    event.version === 'BFD/2' &&
      !event.snapshot &&
      !event.result &&
      !event.cancellation,
    'locked',
  )
}
export function checkExplanation(text: string) {
  validText(text, 160, false, 'explanation')
  check(/[^\s\p{Cf}]/u.test(text), 'explanation')
}
export function cancelDraw(
  event: Event,
  input: Cancellation,
  at = now(),
): Event {
  checkMutable(event)
  check(
    Number.isSafeInteger(at) &&
      at >= (event.rules.changes?.at(-1)?.at ?? event.registered) &&
      at < 4102444800,
  )
  check(
    input &&
      typeof input === 'object' &&
      cancellationReasons.includes(input.reason),
  )
  check(
    Object.keys(input).sort().join() ===
      (input.detail === undefined ? 'reason' : 'detail,reason'),
  )
  if (input.reason === 'other' || input.detail !== undefined)
    checkExplanation(input.detail!)
  return { ...event, cancellation: { ...input, at } }
}
export function amend(event: Event, input: Amendment, at = now()): Event {
  checkMutable(event)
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
  check(!event.cancellation, 'locked')
  check(
    !event.snapshot &&
      Number.isSafeInteger(at) &&
      at >= event.registered &&
      at >= (r.changes?.at(-1)?.at ?? 0) &&
      at >= confirmAfter(r) &&
      at > r.cutoff,
    'window',
  )
  if (r.drawAt)
    check(at < r.drawAt && event.round === roundFor(r.drawAt, 0), 'roundClosed')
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
    round: event.rules.drawAt
      ? event.round
      : roundFor(at, timingOf(event.rules).seconds),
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
    const frozen = freeze(event, list.entries, at, timestamp)
    // A slow timestamp response must not lock an already published round.
    check(atRound(frozen.round) > clock(), 'timestamp')
    return frozen
  } catch (err) {
    if (event.rules.drawAt && clock() >= event.rules.drawAt)
      throw Error('roundClosed')
    if (err instanceof Error && err.message === 'roundClosed') throw err
    throw Error('timestamp')
  }
}

// For comparing or exporting an already verified event, without network or signature checks.
export function structure(e: Event) {
  const registered = register(e.rules, e.registered)
  if (e.cancellation) {
    const { at, ...input } = e.cancellation
    const cancelled = cancelDraw(registered, input, at)
    check(canonical(e) === canonical(cancelled), 'commitment')
    return cancelled
  }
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
// A UID is queried once. In per-comment mode its decision applies to each
// occurrence, including occurrences after the next distinct UID.
export function reviewResult(
  rules: Rules,
  round: number,
  order: string[],
  checks: FollowCheck[],
) {
  check(rules.filters?.followMode && Array.isArray(checks))
  const timed = rules.filters.followMode === 'afterWithTime'
  const decisions = new Map<string, boolean>()
  const ranking: string[] = []
  const review: FollowReview = { order, checks }
  let at = atRound(round)
  for (const uid of order) {
    if (ranking.length === rules.count + rules.reserves) break
    if (!decisions.has(uid)) {
      if (decisions.size === checks.length) {
        review.next = uid
        break
      }
      const item = checks[decisions.size]
      validateFollow(item, uid, at, timed)
      at = item.at
      decisions.set(uid, passedFollow(item))
    }
    if (decisions.get(uid)) ranking.push(uid)
  }
  check(decisions.size === checks.length, 'invalid')
  return { ranking, review }
}

function validateFollow(
  item: FollowCheck,
  uid: string,
  at: number,
  timed: boolean,
) {
  check(
    item &&
      item.uid === uid &&
      typeof item.following === 'boolean' &&
      Number.isSafeInteger(item.at) &&
      item.at >= at &&
      item.at < 4102444800 &&
      (timed
        ? Object.keys(item).length === 4 &&
          typeof item.late === 'boolean' &&
          (!item.late || item.following)
        : Object.keys(item).length === 3 && !Object.hasOwn(item, 'late')),
    'invalid',
  )
}

// For sequential writes to a verified draw. The cursor owns its mutable arrays.
// Discard it on a failed write. Verification always replays the independent full list.
export function followCursor(event: Event) {
  const result = event.result,
    saved = result?.review
  check(result && saved?.next, 'locked')
  const { order } = saved
  const checks = saved.checks.slice()
  const ranking = result.ranking.slice()
  const decisions = new Map(
    checks.map((item) => [item.uid, passedFollow(item)]),
  )
  const limit = event.rules.count + event.rules.reserves
  let index = order.indexOf(saved.next)
  check(index >= 0, 'locked')
  return (item: FollowCheck): Event => {
    const uid = order[index]
    check(
      uid && ranking.length < limit && uid === item.uid && !decisions.has(uid),
      'locked',
    )
    validateFollow(
      item,
      uid,
      checks.at(-1)?.at ?? atRound(event.round),
      event.rules.filters?.followMode === 'afterWithTime',
    )
    checks.push(item)
    decisions.set(uid, passedFollow(item))
    while (
      index < order.length &&
      ranking.length < limit &&
      decisions.has(order[index])
    ) {
      const current = order[index++]
      if (decisions.get(current)) ranking.push(current)
    }
    const review: FollowReview = { order, checks }
    if (index < order.length && ranking.length < limit)
      review.next = order[index]
    return { ...event, result: { beacon: result.beacon, ranking, review } }
  }
}

// Only call with an already verified draw or a trusted persisted state.
export function recordFollow(e: Event, item: FollowCheck): Event {
  const r = e.result?.review
  check(e.result && r?.next && item.uid === r.next, 'locked')
  const state = reviewResult(e.rules, e.round, r.order, [...r.checks, item])
  return { ...e, result: { beacon: e.result.beacon, ...state } }
}
// Preserve the individual ticket for display, even when one UID wins twice.
function orderedEntries(
  event: Event,
  beacon: Beacon,
  entries = event.snapshot!.entries,
) {
  const s = event.snapshot!
  const seed = hash([event.version, event.rulesHash, s.hash, beacon.randomness])
  return entries
    .map((entry) => ({
      entry,
      score: hash(
        event.rules.filters?.keep === 'all'
          ? [seed, entry.uid, entry.id]
          : [seed, entry.uid],
      ),
    }))
    .sort(
      (a, b) =>
        compare(a.score, b.score) ||
        compare(a.entry.uid, b.entry.uid) ||
        compare(a.entry.id, b.entry.id),
    )
    .map((x) => x.entry)
}

// For a verified result, assign successive wins to each UID's highest-ranked entries.
export function winningEntries(event: Event): Entry[] {
  const { ranking, beacon } = event.result!
  const positions = new Map<string, number[]>()
  ranking.forEach((uid, i) => {
    if (!positions.has(uid)) positions.set(uid, [])
    positions.get(uid)!.push(i)
  })
  const entries =
    event.rules.filters?.keep === 'all'
      ? orderedEntries(
          event,
          beacon,
          event.snapshot!.entries.filter((row) => positions.has(row.uid)),
        )
      : event.snapshot!.entries
  const winners: Entry[] = []
  for (const entry of entries) {
    const index = positions.get(entry.uid)?.shift()
    if (index !== undefined) winners[index] = entry
  }
  return winners
}

export async function resolveDraw(e: Event, beacon: Beacon): Promise<Event> {
  const event = await validate(e),
    s = event.snapshot
  check(s, 'missing')
  await authenticate(beacon, event.round)
  const order = orderedEntries(event, beacon).map((x) => x.uid)
  return {
    ...event,
    result: {
      beacon: {
        round: beacon.round,
        signature: beacon.signature,
        randomness: beacon.randomness,
      },
      ...(event.rules.filters?.followMode
        ? reviewResult(event.rules, event.round, order, [])
        : {
            ranking: order.slice(0, event.rules.count + event.rules.reserves),
          }),
    },
  }
}
// A fixed-round registration pins the original schedule even before a list exists.
export function checkPrior(base: Event, prior: Event) {
  const pinned = structure(prior)
  if (!pinned.snapshot && pinned.rules.drawAt && !prior.result)
    check(
      ruleHistory(base).some((v) => canonical(v) === canonical(pinned)),
      'changed',
    )
  else
    check(pinned.snapshot && canonical(base) === canonical(pinned), 'changed')
}
export async function verify(e: Event, prior?: Event) {
  const base = structure(e)
  if (prior) {
    checkPrior(base, prior)
    if (prior.result) {
      const earlier = await verify(prior)
      const checks = earlier.result!.review?.checks
      if (checks) {
        const current = e.result?.review?.checks
        check(
          Array.isArray(current) &&
            canonical(current.slice(0, checks.length)) === canonical(checks),
          'changed',
        )
      }
    }
  }
  check(e.result, 'missing')
  const expected = await resolveDraw(base, e.result.beacon)
  if (expected.result?.review) {
    check(e.result.review, 'ranking')
    Object.assign(
      expected.result,
      reviewResult(
        base.rules,
        base.round,
        expected.result.review.order,
        e.result.review.checks,
      ),
    )
  }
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
  kind:
    | 'registered'
    | 'amended'
    | 'cancelled'
    | 'frozen'
    | 'ranked'
    | 'checked'
    | 'drawn'
  at: number
  digest: string
  head: string
}
export function checkEvidence(e: Event, index: number) {
  return {
    id: e.id,
    rulesHash: e.rulesHash,
    round: e.round,
    index,
    check: e.result!.review!.checks[index],
  }
}
export function append(last: LogRow | undefined, e: Event, at: number): LogRow {
  const review = e.result?.review
  const data = {
    seq: (last?.seq ?? 0) + 1,
    prev: last?.head ?? '0'.repeat(64),
    id: e.id,
    kind: e.cancellation
      ? ('cancelled' as const)
      : review?.next
        ? review.checks.length
          ? ('checked' as const)
          : ('ranked' as const)
        : e.result
          ? ('drawn' as const)
          : e.snapshot
            ? ('frozen' as const)
            : e.rules.changes?.length
              ? ('amended' as const)
              : ('registered' as const),
    at,
    digest: hash(
      review?.next && review.checks.length
        ? checkEvidence(e, review.checks.length - 1)
        : e,
    ),
  }
  return { ...data, head: hash(data) }
}
// A running audit retains only the previous head and last state per activity.
// Discard this instance if a page fails validation.
export function createLogAudit() {
  let sequence = 0,
    previous = '0'.repeat(64)
  const seen = new Map<string, string>()
  function push({ head, ...row }: LogRow) {
    check(
      row.seq === sequence + 1 && row.prev === previous && head === hash(row),
      'fork',
    )
    const state = seen.get(row.id)
    check(
      !state
        ? row.kind === 'registered'
        : state === 'registered' || state === 'amended'
          ? row.kind === 'amended' ||
            row.kind === 'frozen' ||
            row.kind === 'cancelled'
          : state === 'frozen'
            ? row.kind === 'drawn' || row.kind === 'ranked'
            : (state === 'ranked' || state === 'checked') &&
              (row.kind === 'checked' || row.kind === 'drawn'),
      'duplicate',
    )
    seen.set(row.id, row.kind)
    sequence = row.seq
    previous = head
  }
  return {
    push,
    get sequence() {
      return sequence
    },
    get head() {
      return previous
    },
  }
}

export function audit(rows: LogRow[], old: LogRow[] = []) {
  check(rows.length >= old.length, 'rollback')
  const chain = createLogAudit()
  rows.forEach((row, i) => {
    check(!old[i] || old[i].head === row.head, 'fork')
    chain.push(row)
  })
}
