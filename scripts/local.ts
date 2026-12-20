import { selectComments } from '../core/filters.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import {
  freezeWithStamp,
  register,
  resolveDraw,
  downloadBeacon,
  validate,
  check,
  now,
  atRound,
} from '../core/protocol.ts'
const [command, input, output, records] = process.argv.slice(2)
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
if (!['register', 'freeze', 'draw'].includes(command) || !input || !output)
  throw Error(
    'pnpm local register|freeze|draw <input.json> <new-output.json> [entries.json]',
  )
const data = read(input)
async function run() {
  if (command === 'register') return register(data)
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
  event.result?.ranking ?? [],
)
console.log(
  'Publish and independently archive each stage. Local files alone cannot prove uniqueness or publication time.',
)
