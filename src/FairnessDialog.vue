<script setup lang="ts">
import { ref } from 'vue'
import { Download, CircleCheck, Search } from 'lucide-vue-next'
import { offline, verifierUrl } from './client'
import PaperDialog from './PaperDialog.vue'
import { en, t } from './ui'

const panel = ref<InstanceType<typeof PaperDialog>>()
defineExpose({ open: () => panel.value?.open() })
</script>

<template>
  <PaperDialog ref="panel" class="fairness" aria-labelledby="fairness-title">
    <h2 id="fairness-title">{{ t('公平性说明', 'Fairness guide') }}</h2>
    <div class="heading">
      <strong v-if="en">Check who should have won</strong>
      <strong v-else>谁该中奖，<span>你也能算出来</span></strong>
      <svg viewBox="0 0 135 108" class="doodle" aria-hidden="true">
        <use href="#spark" transform="translate(15 35) scale(.56)" />
        <use href="#spark" transform="translate(113 21) scale(.38)" />
        <use href="#chick" transform="translate(68 43) rotate(8) scale(.9)" />
        <use href="#stub" transform="translate(70 76) rotate(-8) scale(.76)" />
      </svg>
    </div>
    <p class="summary">
      {{
        t(
          '开奖后打开活动详情，浏览器就会自动复算结果。想离线核对，可以点击「导出开奖证明」，再用离线验证器打开文件。',
          'Your browser checks the result automatically when you open a completed draw. To check it offline, select “Export draw proof” and open the file in the offline verifier.',
        )
      }}
    </p>
    <div class="columns">
      <section class="verified">
        <h3>
          <CircleCheck :size="20" />{{
            t('可以验证什么', 'What you can verify')
          }}
        </h3>
        <dl>
          <dt>{{ t('规则和名单有没有变', 'Changes to rules or entries') }}</dt>
          <dd>
            {{
              t(
                '用原帖链接核对规则。确认名单前只能公开追加奖项或推迟确认，参与截止时间不变。确认后可用保存的快照核对奖项和名单。',
                'Check the original link. Until the list is locked, hosts can publicly add prizes or delay confirmation. Entry deadlines stay fixed. Compare a saved snapshot to check prizes and entries.',
              )
            }}
          </dd>
          <dt>{{ t('随机数是否来自指定轮次', 'The source of randomness') }}</dt>
          <dd>
            {{
              t(
                '活动用第三方时间戳记录规则和名单摘要。验证器按签发时间和规则中的等待时长确定首个 drand 轮次，并核对公开随机数和签名。',
                'A signed timestamp binds the rules and list hashes. The verifier checks the first drand round at or after the timestamp plus the agreed wait, and verifies its signature. A different round fails.',
              )
            }}
          </dd>
          <dt>
            {{ t('中奖者和候补顺序是否正确', 'Winners and reserves in order') }}
          </dt>
          <dd>
            {{
              t(
                '按同一份规则、名单和随机数重新排名，结果应完全一致。默认每个 UID 一次机会，逐条抽奖则每条有效评论一次。',
                'The same rules, entries and randomness must reproduce the exact ranking. Each UID counts once by default. In per-comment draws, each eligible comment counts.',
              )
            }}
          </dd>
        </dl>
      </section>
      <section class="evidence">
        <h3>
          <Search :size="20" />{{
            t('还需要哪些证据', 'What needs other evidence')
          }}
        </h3>
        <dl>
          <dt>
            {{ t('名单是否完整、条件是否满足', 'Coverage and eligibility') }}
          </dt>
          <dd>
            {{
              t(
                '复算只覆盖名单里的人。漏掉的评论、点赞或关注状态，以及多个账号是否属于同一人，都无法仅靠证明判断。请对照原帖和互动记录。',
                'A proof covers the submitted list. Check the post and interactions for missing comments, likes or follows. A UID alone cannot establish one account per person.',
              )
            }}
          </dd>
          <dt>
            {{ t('是否只提交过这一份名单', 'Other versions of the list') }}
          </dt>
          <dd>
            {{
              t(
                '时间戳能证明这份摘要当时已存在，不能证明它何时首次公开、是否唯一，或所有人看到的记录都一样。',
                'A timestamp proves the digest existed then. It cannot show when it was published, whether other lists existed or if everyone saw the same history.',
              )
            }}
          </dd>
          <dt>
            {{ t('谁在办活动、奖品是否兑现', 'Host identity and delivery') }}
          </dt>
          <dd>
            {{
              t(
                '请认准原帖作者和活动网址。验证通过说明结果符合这份证明，无法担保主办方身份、规则是否合理或奖品是否发放。',
                'Check the original author and web address. A matching result cannot vouch for the host, the fairness of the entry requirements or prize delivery.',
              )
            }}
          </dd>
        </dl>
      </section>
    </div>
    <div class="next-step">
      <p>
        {{
          t(
            '主办方可以在开奖前置顶名单摘要和轮次，方便大家留存。参与者可以先查自己的 UID，保存快照，开奖后再核对。',
            'Hosts can pin the list hash and round before the draw. Participants can look up their UID, save a snapshot and compare it with the final proof.',
          )
        }}
      </p>
      <a v-if="!offline" class="primary" :href="verifierUrl" download>
        <Download />{{ t('下载离线验证器', 'Download offline verifier') }}
      </a>
    </div>
  </PaperDialog>
</template>
<style scoped>
.fairness {
  --dialog-padding: clamp(18px, 3vw, 32px);
  width: min(94%, 828px);
}
.heading {
  position: relative;
  padding-right: 146px;
}
.fairness h2 {
  font-size: 14px;
  color: var(--a);
  letter-spacing: 0.06em;
}
.heading strong span {
  display: inline-block;
}
.heading strong {
  display: block;
  font-size: clamp(24px, 3.1vw, 34px);
  line-height: 1.24;
  letter-spacing: -0.02em;
  margin-top: 6px;
  text-wrap: balance;
}
.heading svg {
  position: absolute;
  width: 110px;
  right: 26px;
  bottom: -5px;
}
.fairness p,
dd {
  font-size: 14px;
  line-height: 1.7;
  color: var(--muted);
  margin: 0;
}
.fairness .summary {
  text-wrap: pretty;
  margin: 14px 0 22px;
  font-size: 15px;
  max-width: 48em;
}
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(18px, 3vw, 32px);
}
.columns section + section {
  border-left: 2px dashed var(--border);
  padding-left: clamp(18px, 3vw, 32px);
}
.columns h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
}
.verified h3 {
  color: var(--ok);
}
.columns h3 svg {
  color: inherit;
}
.evidence h3 {
  color: var(--a);
}
dl {
  margin: 0;
}
dt {
  margin: 14px 0 3px;
  line-height: 1.45;
  font-size: 15px;
  font-weight: 750;
}
.next-step {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-top: 22px;
  padding: 16px 18px;
  border-radius: 16px;
  background: var(--minor);
}
.next-step .primary {
  flex: none;
}
.fairness[open] .columns section,
.fairness[open] .next-step {
  animation: lift 0.48s 0.06s var(--settle) backwards;
}
.fairness[open] .evidence {
  animation-delay: 0.12s;
}
.fairness[open] .next-step {
  animation-delay: 0.17s;
}
.fairness[open] .heading svg {
  animation: ticket 0.58s 0.13s var(--spring) backwards;
}
@keyframes lift {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
@keyframes ticket {
  from {
    opacity: 0;
    transform: translateY(8px) rotate(-8deg);
  }
}
@media (max-width: 720px), (max-height: 810px) {
  .fairness h2 {
    position: sticky;
    z-index: 1;
    top: calc(-1 * var(--dialog-padding));
    padding: 16px var(--dialog-padding) 12px;
    margin: calc(-1 * var(--dialog-padding)) calc(-1 * var(--dialog-padding)) 0;
    background: var(--paper);
  }
  .heading,
  .heading strong {
    margin-top: 0;
    padding-right: 0;
  }
  .heading svg {
    display: none;
  }
}
@media (max-width: 720px) {
  .columns {
    grid-template-columns: 1fr;
  }
  .columns section + section {
    border: 0;
    border-top: 2px dashed var(--border);
    padding: 18px 0 0;
  }
  .next-step {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
}
</style>
