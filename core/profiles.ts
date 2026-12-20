import { profileOf, type Profile } from './filters.ts'
import type { Entry } from './protocol.ts'

export function profilesFor(
  entries: Entry[],
  rows: Profile[],
  reactions = false,
) {
  const source = new Map(rows.map((row) => [row.id, row]))
  const profiles: Profile[] = []
  for (const entry of entries) {
    const row = source.get(entry.id)
    if (!row || row.uid !== entry.uid) continue
    const profile = profileOf(row, reactions)
    if (
      profile.name ||
      profile.avatar ||
      profile.text ||
      profile.level !== undefined
    )
      profiles.push(profile)
  }
  return profiles
}
