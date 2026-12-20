import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseMinute, endOfDay } from '../src/localMinute.ts'

test('24:00 denotes the next local midnight on normal and short or long days', () => {
  const zone = process.env.TZ
  try {
    for (const timeZone of ['Asia/Shanghai', 'America/New_York', 'UTC']) {
      process.env.TZ = timeZone
      for (const [day, next] of [
        ['2026-12-31', '2027-01-01'],
        ['2028-02-29', '2028-03-01'],
        ['2026-03-08', '2026-03-09'],
        ['2026-11-01', '2026-11-02'],
      ]) {
        const start = parseMinute(day + 'T00:00')
        assert.equal(endOfDay(start), day + 'T24:00')
        assert.equal(endOfDay(start, 1), next + 'T24:00')
        assert.equal(
          parseMinute(day + 'T24:00'),
          Date.parse(next + 'T00:00') / 1000,
        )
      }
    }
  } finally {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  }
})
test('invalid dates and times never silently roll over', () => {
  for (const value of [
    '2026-02-29T24:00',
    '2026-04-31T24:00',
    '2026-04-01T24:01',
    '2026-01-01T25:00',
    '2026-01-01T23:60',
  ])
    assert.ok(Number.isNaN(parseMinute(value)), value)
})
