import { request } from './client'
import { pageSize, type Profile } from '../core/filters.ts'
import { profilesFor } from '../core/profiles.ts'
import type { Entry } from '../core/protocol.ts'
import { t } from './ui'

export function profileNotice(reactionsOnly: boolean) {
  return reactionsOnly
    ? t(
        '名单确认后，自动公开入选用户的昵称和头像，保留 30 天。这些资料不写入开奖证明。',
        'Available names and avatars are public for 30 days from list confirmation. They are excluded from the draw proof.',
      )
    : t(
        '名单确认后，自动公开入选用户的昵称、头像、等级和评论原文，保留 30 天。这些资料不写入开奖证明。',
        'Available names, avatars, levels and original comments are public for 30 days from list confirmation. They are excluded from the draw proof.',
      )
}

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
