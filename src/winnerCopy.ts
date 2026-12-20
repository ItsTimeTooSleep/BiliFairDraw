import type { Entry } from '../core/protocol.ts'
import type { Profile } from '../core/filters.ts'

// Keep one row per winning entry, including repeat wins. Never silently drop
// an unnamed winner or substitute a UID for an actual mention.
export function winnerCopy(
  winners: Entry[],
  profiles: ReadonlyMap<string, Profile>,
) {
  if (!winners.length) return
  const rows: string[] = []
  const mentions: string[] = []
  for (const { id, uid } of winners) {
    const profile = profiles.get(id)
    if (!profile?.name || profile.uid !== uid) return
    rows.push(profile.name + ' ' + uid)
    mentions.push('@' + profile.name)
  }
  return {
    names: rows.join('\n'),
    mentionsWithUID: rows.map((row) => '@' + row).join('\n'),
    mentions: mentions.join(' '),
  }
}
