import { defaults } from '../core/filters.ts'
import type { Rules } from '../core/protocol.ts'

export const reviewRules: Rules = {
  title: '关注核验示例',
  source: 'BV1eAtYzqEnK',
  cutoff: 1775001600,
  count: 1,
  reserves: 1,
  prize: '',
  filters: { ...defaults, follow: true, followMode: 'after' },
}
export const timedRules: Rules = {
  ...reviewRules,
  filters: { ...defaults, follow: true, followMode: 'afterWithTime' },
  timing: { mode: 'quick', seconds: 15 },
}
export const reviewList = Array.from({ length: 5 }, (_, n) => ({
  uid: String(n + 10),
  id: String(n + 100),
  time: 1700000000 + n,
}))
