import {
  normalize,
  now,
  ruleHistory,
  type Entry,
  type Event as Draw,
} from '../core/protocol.ts'
import { reactionsOnly } from '../core/filters.ts'
import { previewProfilesFor, type PreviewProfile } from '../core/profiles.ts'

export interface ParticipantDraft {
  method: 'extension' | 'import'
  started: number
  count: number
  entries: Entry[]
  profiles: PreviewProfile[]
}

// Large lists with comment text can exceed the web storage quota.
const retention = 7 * 86400
function transaction<T>(run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('BiliFairDraw', 1)
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('participants')
      store.createIndex('started', 'started')
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('participants', 'readwrite')
        const store = tx.objectStore('participants')
        const request = run(store)
        tx.oncomplete = () => resolve(request.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export function saveDraft(event: Draw, draft: ParticipantDraft) {
  return transaction((store) =>
    store.put({ ...draft, rulesHash: event.rulesHash }, event.id),
  )
}

export function removeDraft(id: string) {
  return transaction((store) => store.delete(id))
}

export async function readDraft(
  event: Draw,
): Promise<ParticipantDraft | undefined> {
  const saved = await transaction((store) => {
    const stale = store
      .index('started')
      .getAllKeys(IDBKeyRange.upperBound(now() - retention))
    stale.onsuccess = () => {
      for (const key of stale.result) store.delete(key)
    }
    return store.get(event.id)
  })
  if (
    !saved ||
    !Number.isSafeInteger(saved.started) ||
    saved.started <= now() - retention ||
    saved.started > now() ||
    !Number.isSafeInteger(saved.count) ||
    !['extension', 'import'].includes(saved.method) ||
    !Array.isArray(saved.profiles) ||
    !ruleHistory(event).some((version) => version.rulesHash === saved.rulesHash)
  )
    return
  const { cutoff, filters } = event.rules
  const entries = normalize(saved.entries, cutoff, filters)
  if (entries.length !== saved.entries.length || entries.length > saved.count)
    return
  return {
    method: saved.method,
    started: saved.started,
    count: saved.count,
    entries,
    profiles: previewProfilesFor(
      entries,
      saved.profiles,
      reactionsOnly(filters),
    ),
  }
}
