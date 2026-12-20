import { structure, check, type Event, type Entry } from './protocol.ts'
import { selectComments, type Comment } from './filters.ts'
export function compareRecords(draw: Event, records: Comment[]) {
  return compareList(draw, selectComments(records, draw.rules))
}
export function compareList(draw: Event, measured: Entry[]) {
  const snapshot = structure(draw).snapshot
  check(snapshot, 'missing')
  const key = (row: Entry) =>
    draw.rules.filters?.keep === 'all' ? row.id : row.uid
  const official = new Map(snapshot.entries.map((row) => [key(row), row]))

  const absent: Entry[] = [],
    changed: { measured: Entry; published: Entry }[] = []
  for (const row of measured) {
    const known = official.get(key(row))
    if (!known) absent.push(row)
    else if (
      known.uid !== row.uid ||
      known.id !== row.id ||
      known.time !== row.time
    )
      changed.push({ measured: row, published: known })
    official.delete(key(row))
  }
  return {
    absent,
    changed,
    unconfirmed: [...official.values()],
    matched: measured.length - absent.length - changed.length,
  }
}
