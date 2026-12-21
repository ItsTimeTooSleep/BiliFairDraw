import { profileOf, type Profile } from './filters.ts'
import type { Entry } from './protocol.ts'

export type PreviewProfile = Profile & { vip?: boolean }

export function hasPublicFields(profile: Profile) {
  return !!(
    profile.name ||
    profile.avatar ||
    profile.text ||
    profile.level !== undefined
  )
}

export function profilesFor(
  entries: Entry[],
  rows: Profile[],
  reactions = false,
): Profile[] {
  return projectProfiles(entries, rows, reactions, false)
}

export function previewProfilesFor(
  entries: Entry[],
  rows: PreviewProfile[],
  reactions = false,
) {
  return projectProfiles(entries, rows, reactions, true)
}

function projectProfiles(
  entries: Entry[],
  rows: PreviewProfile[],
  reactions: boolean,
  preview: boolean,
) {
  const source = new Map(rows.map((row) => [row.id, row]))
  const profiles: PreviewProfile[] = []
  for (const entry of entries) {
    const row = source.get(entry.id)
    if (!row || row.uid !== entry.uid) continue
    const profile: PreviewProfile = profileOf(row, reactions)
    if (preview && !reactions && typeof row.vip === 'boolean')
      profile.vip = row.vip
    if (hasPublicFields(profile) || profile.vip !== undefined)
      profiles.push(profile)
  }
  return profiles
}
