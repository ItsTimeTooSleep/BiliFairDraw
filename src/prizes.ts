import { prizeGroups, type Rules, type Prize } from '../core/protocol'
import { t } from './ui'

export function drawCount(r: Pick<Rules, 'count' | 'filters'>) {
  if (r.filters?.keep === 'all')
    return t(`抽取 ${r.count} 条`, `${r.count} winning entries`)
  return t(
    `抽取 ${r.count} 人`,
    r.count === 1 ? '1 winner' : `${r.count} winners`,
  )
}

export function prizeTitle(p: Prize, index: number) {
  return p.name || t(`奖项 ${index + 1}`, `Prize ${index + 1}`)
}

export function prizeSummary(r: Rules, { showWinners = false } = {}) {
  const groups = prizeGroups(r)
  if (groups.length > 1)
    return (
      t(`${groups.length} 个奖项`, `${groups.length} prizes`) +
      ' · ' +
      drawCount(r)
    )
  if (!r.prize) return drawCount(r)
  return showWinners
    ? r.prize + ' · ' + drawCount(r)
    : r.prize + ' × ' + r.count
}
