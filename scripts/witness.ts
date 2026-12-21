import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { resolve } from 'node:path'
import {
  audit,
  hash,
  validate,
  now,
  atRound,
  verify,
  ruleHistory,
  checkEvidence,
  reviewResult,
  type LogRow,
  type Event,
} from '../core/protocol.ts'
const [url, folder] = process.argv.slice(2)
if (!folder)
  throw Error('Usage: pnpm witness <origin> <independent archive directory>')
mkdirSync(folder, { recursive: true })
const log = resolve(folder, 'log.json')
const old: LogRow[] = existsSync(log)
  ? JSON.parse(readFileSync(log, 'utf8'))
  : []
async function get(path: string) {
  const r = await fetch(new URL('/api/' + path, url), {
    signal: AbortSignal.timeout(20000),
  })
  if (!r.ok) throw Error('Unavailable')
  return r.json()
}
const rows: LogRow[] = []
for (;;) {
  const page: LogRow[] = await get(
    rows.length ? 'log?after=' + rows.length : 'log',
  )
  if (!Array.isArray(page) || (page.length && page[0].seq !== rows.length + 1))
    throw Error('Inconsistent log page')
  rows.push(...page)
  if (page.length !== 500) break
}
audit(old)
audit(rows, old)
for (const id of new Set(rows.map((r) => r.id))) {
  if (!/^[0-9a-f]{64}$/.test(id)) throw Error('Invalid ID')
  const e: Event = await get('events/' + id)
  const base = await validate(e)
  if (e.id !== id) throw Error('Wrong activity')
  if (e.result) await verify(e)
  const states: (Event | ReturnType<typeof checkEvidence>)[] = [
    ...ruleHistory(e),
    ...(base.cancellation ? [base] : []),
    ...(base.snapshot ? [base] : []),
  ]
  const review = e.result?.review
  if (e.result && review) {
    states.push({
      ...base,
      result: {
        beacon: e.result.beacon,
        ...reviewResult(e.rules, e.round, review.order, []),
      },
    })
    // The last check commits the complete draw. Intermediate checks are deltas.
    const count = review.checks.length - (review.next ? 0 : 1)
    for (let i = 0; i < count; i++) states.push(checkEvidence(e, i))
  }
  if (e.result && !review?.next) states.push(e)
  const history = rows.filter((r) => r.id === id)
  const kinds = ['registered', ...(e.rules.changes ?? []).map(() => 'amended')]
  if (base.cancellation) kinds.push('cancelled')
  if (base.snapshot) kinds.push('frozen')
  if (review) {
    kinds.push('ranked')
    for (let i = 0; i < review.checks.length - (review.next ? 0 : 1); i++)
      kinds.push('checked')
  }
  if (e.result && !review?.next) kinds.push('drawn')
  if (
    history.length !== states.length ||
    states.some(
      (s, i) => kinds[i] !== history[i].kind || hash(s) !== history[i].digest,
    )
  )
    throw Error('Inconsistent state, repeat to rule out a concurrent update')
  for (const [i, state] of states.entries()) {
    const kind = history[i].kind
    const file = resolve(
      folder,
      id +
        '-' +
        kind +
        (kind === 'amended' || kind === 'checked' ? '-' + i : '') +
        '.json',
    )
    if (existsSync(file)) {
      if (hash(JSON.parse(readFileSync(file, 'utf8'))) !== hash(state))
        throw Error('Conflicting evidence')
    } else {
      writeFileSync(file, JSON.stringify(state), { flag: 'wx' })
      const meta = {
        head: history[i].head,
        observedAt: now(),
        roundTime: state.round ? atRound(state.round) : null,
      }
      writeFileSync(file + '.observation', JSON.stringify(meta), { flag: 'wx' })
      console.log(file, meta)
    }
  }
}
writeFileSync(log + '.new', JSON.stringify(rows))
renameSync(log + '.new', log)
console.log('Consistent log', rows.length, rows.at(-1)?.head)
