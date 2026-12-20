import { defaults } from '../core/filters.ts'
import { register, stampData, hash } from '../core/protocol.ts'
export const cutoff = 1775001600
export const rules = {
  source: '91919191919',
  title: '冬日观众回馈',
  prize: '帆布包',
  count: 1,
  reserves: 0,
  cutoff,
  filters: {
    ...defaults,
    scope: 'all' as const,
    keyword: '抽奖',
    level: 3,
    vip: true,
    like: true,
    repost: true,
    follow: true,
    exclude: ['70', '71'],
  },
}
export const entries = [0, 20].map((i) => ({
  uid: String(10 + i),
  id: String(123456789012345678n + BigInt(i)),
  time: 1700000000 + i,
}))
export const data = stampData(register(rules, cutoff - 3600), hash(entries))
