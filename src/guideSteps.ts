import { computed } from 'vue'
import { t } from './ui'

export const stages = computed(() => [
  [
    t('提前公布', 'Announce'),
    t('写清规则和截止时间', 'Share the rules and deadline'),
  ],
  [t('收集名单', 'Collect'), t('按规则筛选参与记录', 'Apply the entry rules')],
  [t('冻结名单', 'Lock'), t('核对无误再确认', 'Check the list before locking')],
  [
    t('公开见证', 'Witness'),
    t('开奖前保存名单快照', 'Save a snapshot before the draw'),
  ],
  [
    t('自动开奖', 'Draw'),
    t('用公共随机数排名', 'Rank entries with public randomness'),
  ],
  [
    t('公布结果', 'Verify'),
    t('核对中奖与候补顺序', 'Check winners and reserves'),
  ],
])

export function guideLink(step: number, guest = false) {
  return {
    name: 'guide',
    query: { step: String(step), role: guest ? 'guest' : undefined },
  }
}
