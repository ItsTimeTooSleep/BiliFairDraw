import { selectComments } from '../core/filters.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import {
  freezeWithStamp,
  registerDraw,
  drawPresets,
  resolveDraw,
  downloadBeacon,
  validate,
  check,
  now,
  atRound,
  verify,
  recordFollow,
} from '../core/protocol.ts'
const [command, input, output, records] = process.argv.slice(2)
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
if (
  !['register', 'freeze', 'draw', 'check'].includes(command) ||
  !input ||
  !output
)
  throw Error(
    'pnpm local register|freeze|draw|check <input.json> <new-output.json> [entries-or-decision.json]',
  )
const data = read(input)
async function run() {
  if (command !== 'draw' && (data.collection || data.rules?.collection))
    throw Error(
      'Server collection and follow checks must run on the draw service.',
    )
  if (command === 'register')
    return registerDraw({
      timing: { mode: 'quick', seconds: drawPresets.quick },
      ...data,
    })
  if (command === 'check') {
    const draw = await verify(data)
    const { uid, following, late } = read(records)
    return recordFollow(draw, {
      uid,
      following,
      ...(late !== undefined ? { late } : {}),
      at: now(),
    })
  }
  const e = await validate(data)
  check(!data.result)
  if (command === 'freeze')
    return freezeWithStamp(e, selectComments(read(records), e.rules))
  check(
    e.snapshot && atRound(e.round) <= now(),
    'The predetermined round is not ready.',
  )
  return resolveDraw(e, await downloadBeacon(e.round))
}
const event = await run()
writeFileSync(output, JSON.stringify(event, null, 2), { flag: 'wx' })
console.log(
  event.id,
  event.rulesHash,
  event.snapshot?.hash ?? '',
  event.result?.review?.next
    ? { pending: event.result.review.next }
    : (event.result?.ranking ?? []),
)
console.log(
  'Publish and independently archive each stage. Local files alone cannot prove uniqueness or publication time.',
)
