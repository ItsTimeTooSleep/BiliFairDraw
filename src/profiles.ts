import { request } from './client'
import { pageSize, type Profile } from '../core/filters.ts'
import { profilesFor } from '../core/profiles.ts'
import type { Entry } from '../core/protocol.ts'

export async function loadProfiles(id: string, entries: Entry[]) {
  const profiles = new Map<string, Profile>()
  for (let i = 0; i < entries.length; i += pageSize) {
    const page = entries.slice(i, i + pageSize)
    const { profiles: rows } = await request<{ profiles: Profile[] }>(
      'events/' + id + '/profiles',
      { ids: page.map((row) => row.id) },
    )
    for (const p of profilesFor(page, rows)) profiles.set(p.id, p)
  }
  return profiles
}
