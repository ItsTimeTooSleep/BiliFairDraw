import {
  drawPresets,
  timingOf,
  validTiming,
  type DrawMode,
  type Rules,
} from '../core/protocol'
import { t, time } from './ui'

export type Duration = { minutes: string; seconds: string }
export function preset(mode: DrawMode): Duration {
  const seconds = drawPresets[mode]
  return {
    minutes: String(Math.floor(seconds / 60)),
    seconds: String(seconds % 60),
  }
}
export function totalSeconds({ minutes, seconds }: Duration) {
  if (
    !/^\d{1,4}$/.test(minutes) ||
    !/^\d{1,2}$/.test(seconds) ||
    +seconds >= 60
  )
    return NaN
  return +minutes * 60 + +seconds
}
export const modeLabel = (mode: DrawMode) =>
  mode === 'quick'
    ? t('快速开奖', 'Quick draw')
    : t('公示后开奖', 'Notice period')

export function durationLabel(seconds: number) {
  if (!Number.isInteger(seconds) || seconds <= 0) return '—'
  return [
    Math.floor(seconds / 3600) &&
      Math.floor(seconds / 3600) + t(' 小时', ' hr'),
    Math.floor(seconds / 60) % 60 &&
      (Math.floor(seconds / 60) % 60) + t(' 分钟', ' min'),
    seconds % 60 && (seconds % 60) + t(' 秒', ' sec'),
  ]
    .filter(Boolean)
    .join(' ')
}
export function timingLabel(rules: Pick<Rules, 'timing' | 'drawAt'>) {
  if (rules.drawAt !== undefined)
    return t('定时开奖', 'Fixed draw') + ' · ' + time(rules.drawAt)
  const { mode, seconds } = timingOf(rules)
  return (
    modeLabel(mode) +
    ' · ' +
    (validTiming({ mode, seconds }) ? durationLabel(seconds) : '—')
  )
}
export const waitLabel = (rules: Rules) =>
  durationLabel(timingOf(rules).seconds)
