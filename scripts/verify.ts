import { readFileSync } from 'node:fs'
import { verify, prizeRanges } from '../core/protocol.ts'
const [proof, pin] = process.argv.slice(2)
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
try {
  const e = await verify(read(proof), pin ? read(pin) : undefined)
  const awards = prizeRanges(e.rules).map(({ name, start, end }, i) => {
    const winners = e.result!.ranking.slice(start - 1, end)
    return { prize: name || 'Prize ' + (i + 1), winners }
  })
  console.log(
    'Verified ' + e.version + ' · quicknet',
    e.round,
    '\nRules',
    e.rulesHash,
    '\nSnapshot',
    e.snapshot!.hash,
    '\nWinners',
    awards,
    '\nReserves',
    e.result!.ranking.slice(e.rules.count),
  )
  console.log(
    pin ? 'Matches supplied snapshot.' : 'No earlier snapshot supplied.',
    'Publication time, uniqueness and participation coverage require independent evidence.',
  )
} catch (error) {
  console.error('Verification failed.', error)
  process.exitCode = 1
}
