<script setup lang="ts">
import { ref, computed } from 'vue'
import { SlidersHorizontal, ChevronDown, RotateCcw } from 'lucide-vue-next'
import {
  defaults,
  reactionsOnly,
  needsReactions,
  type Filters,
} from '../core/filters.ts'
import { t } from './ui'
import ChoiceField from './ChoiceField.vue'
import DateTimeField from './DateTimeField.vue'
import type { FieldErrors } from './formErrors'
defineProps<{ video: boolean; errors: FieldErrors }>()
const start = defineModel<string>('start', { required: true })
const value = defineModel<Filters>({ required: true })
const followMode = computed<'before' | 'after'>({
  get: () => (value.value.followMode ? 'after' : 'before'),
  set(mode) {
    if (mode === 'after') value.value.followMode = 'afterWithTime'
    else delete value.value.followMode
  },
})
function toggleFollow() {
  value.value.follow = !value.value.follow
  followMode.value = value.value.follow ? 'after' : 'before'
}
const open = ref(false)
const commentScope = ref(
  value.value.scope === 'none' ? 'top' : value.value.scope || 'top',
)
function toggleComments() {
  if (reactionsOnly(value.value)) value.value.scope = commentScope.value
  else {
    commentScope.value =
      value.value.scope === 'none' ? 'top' : value.value.scope || 'top'
    value.value.scope = 'none'
  }
}
const selection = computed(() => {
  const f = value.value
  return (
    [
      !reactionsOnly(f) && t('评论', 'Comment'),
      f.like && t('点赞', 'Like'),
      f.repost && t('转发', 'Repost'),
      f.follow && t('关注', 'Follow'),
    ]
      .filter(Boolean)
      .join(' + ') || t('请选择', 'Choose actions')
  )
})
defineExpose({
  expand: () => {
    open.value = true
  },
})
const ids = ref(value.value.exclude.join(', '))
function updateIds(ev: Event) {
  ids.value = (ev.target as HTMLInputElement).value
  value.value.exclude = [
    ...new Set(
      ids.value
        .trim()
        .split(/[,，、\s]+/)
        .filter(Boolean),
    ),
  ]
}
function reset() {
  value.value = structuredClone(defaults)
  ids.value = ''
  start.value = ''
  commentScope.value = 'top'
}
</script>
<template>
  <div class="filters">
    <button
      class="toggle"
      type="button"
      :aria-expanded="open"
      @click="open = !open"
    >
      <SlidersHorizontal :size="19" />{{ t('参与规则', 'Entry rules')
      }}<span>{{ selection }}</span
      ><ChevronDown :size="17" />
    </button>

    <div
      class="fold"
      :class="{ expanded: open, invalid: Object.keys(errors).length }"
      :inert="!open"
    >
      <div>
        <div class="settings">
          <b>{{ t('参与方式', 'Entry actions') }}<em>*</em></b>
          <small>{{
            t('所选条件须同时满足', 'All selected actions are required')
          }}</small>
          <div
            class="actions"
            role="group"
            tabindex="-1"
            :aria-label="t('参与方式', 'Entry actions')"
            :aria-invalid="!!errors.actions"
            :aria-describedby="errors.actions ? 'action-error' : undefined"
          >
            <label class="check"
              ><input
                type="checkbox"
                :checked="!reactionsOnly(value)"
                :disabled="video && !reactionsOnly(value)"
                @change="toggleComments"
              />{{ t('评论', 'Comment') }}</label
            >
            <label class="check"
              ><input
                type="checkbox"
                v-model="value.like"
                :disabled="video && !value.like"
              />{{ t('点赞', 'Like') }}</label
            >
            <label class="check"
              ><input
                type="checkbox"
                v-model="value.repost"
                :disabled="video && !value.repost"
              />{{ t('转发', 'Repost') }}</label
            >
            <label class="check"
              ><input
                type="checkbox"
                :checked="value.follow"
                @change="toggleFollow"
              />{{ t('关注作者', 'Follow author') }}</label
            >
          </div>
          <small v-if="errors.actions" id="action-error" class="field-error">{{
            errors.actions
          }}</small>
          <p v-else-if="video" class="muted">
            {{
              t(
                'BV 视频支持评论和关注。需要点赞或转发时，请使用动态链接。',
                'Videos support comments and following. Use a dynamic post for likes or reposts.',
              )
            }}
          </p>
          <p
            v-else-if="reactionsOnly(value) && !needsReactions(value)"
            class="muted"
          >
            {{
              t(
                '请至少选择评论、点赞或转发中的一项。',
                'Choose at least one of comment, like or repost.',
              )
            }}
          </p>
          <template v-if="value.follow">
            <ChoiceField
              v-model="followMode"
              :label="t('关注核验方式', 'Follow check timing')"
              :options="[
                {
                  value: 'after',
                  label: t('开奖后核验（推荐）', 'After draw (recommended)'),
                },
                { value: 'before', label: t('开奖前核验', 'Before draw') },
              ]"
            />
            <p class="muted">
              {{
                value.followMode
                  ? t(
                      '开奖后按排名核验。未关注、截止后才关注或重新关注的用户会被跳过。公开核验结论和记录时间，不公开具体关注时间。',
                      'Follow by closing and stay followed until checked. New or renewed follows after closing are skipped. Only the decision and check time are public.',
                    )
                  : t(
                      '获取名单时核验所有参与者。粉丝列表不完整时会逐人补查，可能需要较长时间。',
                      'Check everyone at collection. Individual lookups may take longer if the fan list is incomplete.',
                    )
              }}
            </p>
          </template>
          <p v-if="needsReactions(value)" class="muted">
            {{
              t(
                '点赞和转发以读取时为准。名单不完整时需手动导入。',
                'Likes and reposts are checked at collection. Import records if the list is incomplete.',
              )
            }}
          </p>
          <div
            class="fold"
            :class="{ expanded: !reactionsOnly(value) }"
            :inert="reactionsOnly(value)"
          >
            <div>
              <fieldset :disabled="reactionsOnly(value)">
                <h3>{{ t('评论筛选', 'Comment filters') }}</h3>
                <div class="fields">
                  <ChoiceField
                    v-model="value.scope"
                    :label="t('评论范围', 'Comment scope')"
                    :options="[
                      {
                        value: 'top',
                        label: t('仅一级评论', 'Top-level only'),
                      },
                      {
                        value: 'all',
                        label: t('一级评论和楼中楼', 'Comments and replies'),
                      },
                      { value: 'nested', label: t('仅楼中楼', 'Replies only') },
                    ]"
                  />
                  <div>
                    <div class="field-label">
                      {{ t('参与开始时间', 'Entries open') }}
                    </div>
                    <DateTimeField
                      v-model="start"
                      :label="t('参与开始时间', 'Entries open')"
                      :error="errors.start"
                    />
                  </div>
                  <label
                    >{{ t('评论必须包含', 'Required phrase') }}
                    <input
                      v-model="value.keyword"
                      maxlength="60"
                      :placeholder="t('输入关键词', 'Keyword')"
                      :aria-invalid="!!errors.keyword"
                      :aria-describedby="
                        errors.keyword ? 'keyword-error' : undefined
                      "
                    />
                    <small
                      v-if="errors.keyword"
                      id="keyword-error"
                      class="field-error"
                      >{{ errors.keyword }}</small
                    >
                  </label>
                  <label
                    >{{ t('评论不能包含', 'Blocked phrase') }}
                    <input
                      v-model="value.blocked"
                      maxlength="60"
                      :placeholder="t('输入排除词', 'Excluded keyword')"
                      :aria-invalid="!!errors.blocked"
                      :aria-describedby="
                        errors.blocked ? 'blocked-error' : undefined
                      "
                    />
                    <small
                      v-if="errors.blocked"
                      id="blocked-error"
                      class="field-error"
                      >{{ errors.blocked }}</small
                    >
                  </label>
                  <small class="hint">{{
                    t(
                      '关键词区分大小写，留空表示不限。',
                      'Phrases are case-sensitive. Leave blank for no restriction.',
                    )
                  }}</small>
                  <label
                    v-for="key in ['minLength', 'maxLength'] as const"
                    :key="key"
                  >
                    {{
                      key === 'minLength'
                        ? t('评论最少字数', 'Min characters')
                        : t('评论最多字数', 'Max characters')
                    }}<em>*</em>
                    <input
                      type="number"
                      required
                      min="0"
                      max="90000"
                      v-model.number="value[key]"
                      :aria-invalid="!!errors[key]"
                      :aria-describedby="
                        errors[key] ? key + '-error' : 'length-hint'
                      "
                    />
                    <small
                      v-if="errors[key]"
                      :id="key + '-error'"
                      class="field-error"
                      >{{ errors[key] }}</small
                    >
                  </label>
                  <small id="length-hint" class="hint">{{
                    t('字数填 0 表示不限。', 'Enter 0 for no length limit.')
                  }}</small>
                </div>
                <h3>{{ t('评论去重', 'Duplicate comments') }}</h3>
                <div class="fields">
                  <ChoiceField
                    v-model="value.keep"
                    :label="
                      t('同一 UID 多条有效评论', 'Multiple comments per UID')
                    "
                    :options="[
                      {
                        value: 'first',
                        label: t('保留最早一条', 'Keep earliest'),
                      },
                      {
                        value: 'last',
                        label: t('保留最新一条', 'Keep latest'),
                      },
                      {
                        value: 'all',
                        label: t(
                          '每条都参与，可重复中奖',
                          'Every comment can win',
                        ),
                      },
                    ]"
                  />
                  <label class="check"
                    ><input type="checkbox" v-model="value.uniqueText" />{{
                      t(
                        '相同评论内容只保留最早一条',
                        'Keep only the earliest identical comment',
                      )
                    }}</label
                  >
                </div>
                <small>{{
                  t(
                    '先筛选有效评论，再按所选方式去重。',
                    'Duplicate rules apply only to eligible comments.',
                  )
                }}</small>
                <h3>{{ t('评论者条件', 'Commenter requirements') }}</h3>
                <div class="fields">
                  <ChoiceField
                    v-model="value.level"
                    :label="t('最低用户等级', 'Minimum user level')"
                    :options="[
                      { value: 0, label: t('不限', 'Any') },
                      ...[1, 2, 3, 4, 5, 6].map((value) => ({
                        value,
                        label: 'LV' + value,
                      })),
                    ]"
                  />
                  <label class="check"
                    ><input type="checkbox" v-model="value.vip" />{{
                      t('仅限大会员', 'Active VIP only')
                    }}</label
                  >
                </div>
                <small>{{
                  t(
                    '等级和会员状态以读取名单时为准。',
                    'Level and VIP status are checked at collection.',
                  )
                }}</small>
              </fieldset>
            </div>
          </div>
          <label class="excluded"
            >{{ t('排除 UID（公开）', 'Exclude UIDs (public)') }}
            <input
              :value="ids"
              @input="updateIds"
              :placeholder="t('多个 UID 用逗号分隔', 'Comma-separated IDs')"
              :aria-invalid="!!errors.exclude"
              :aria-describedby="
                errors.exclude ? 'exclude-error' : 'exclude-hint'
              "
            />
            <small
              v-if="errors.exclude"
              id="exclude-error"
              class="field-error"
              >{{ errors.exclude }}</small
            >
            <small v-else id="exclude-hint">{{
              t(
                '最多排除 100 个 UID，重复的 UID 只计一次。',
                'Up to 100 unique UIDs. Duplicates count once.',
              )
            }}</small>
          </label>
          <button type="button" class="text" @click="reset">
            <RotateCcw />{{ t('恢复默认规则', 'Reset rules') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.filters {
  margin-top: 23px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--minor);
}
.toggle {
  width: 100%;
  justify-content: start;
  padding: 14px 16px;
  font-size: 14px;
  font-weight: 650;
}
.toggle svg:first-child {
  color: var(--a);
}
.toggle span {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
  font-weight: 400;
}
.toggle[aria-expanded='true'] svg:last-child {
  transform: rotate(180deg);
}
.toggle svg:last-child {
  transition: transform 0.32s;
}
.fold {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 0.35s ease,
    opacity 0.26s;
}
.fold.invalid {
  transition: none;
}
.fold.expanded {
  grid-template-rows: 1fr;
  opacity: 1;
}
.fold > div {
  min-height: 0;
  overflow: hidden;
}
fieldset {
  min-width: 0;
  padding: 0 4px 2px;
  margin: 0 -4px;
  border: none;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.actions label {
  gap: 7px;
  margin: 0;
  min-height: 36px;
  background: var(--field);
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 6px 12px;
  transition:
    color 0.2s,
    background 0.2s,
    border-color 0.2s;
}
.actions label:has(:checked) {
  color: var(--a);
  border-color: var(--brand);
  background: var(--wash);
}
@media (max-width: 560px) {
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 12px;
  }
  .actions .check {
    margin: 0;
    padding: 6px;
  }
}
.actions label:has(:disabled) {
  opacity: 0.55;
}
.settings > b + small {
  display: inline-block;
  margin-left: 10px;
}
.settings {
  padding: 16px;
  border-top: 1px solid var(--border);
  container-type: inline-size;
}
.settings > .text {
  margin-top: 14px;
}
.settings > .field {
  margin-top: 16px;
  max-width: 360px;
}
.settings h3,
.excluded {
  margin: 20px 0 12px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
  font-size: 15px;
}
.excluded {
  margin-bottom: 0;
  font-size: 14px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.fields > * {
  min-width: 0;
}
.fields > label,
.field-label {
  margin: 0;
  font-size: 14px;
  font-weight: 550;
}
.fields .check {
  align-self: end;
  min-height: 45px;
  font-weight: 400;
  gap: 8px;
}
.hint {
  grid-column: 1/-1;
  margin-top: -10px;
}
fieldset > small,
.excluded small {
  display: block;
  margin-top: 6px;
}
@container (max-width: 530px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .fields .check {
    min-height: 32px;
  }
  .settings > b + small {
    margin-left: 6px;
  }
}
.muted {
  margin-top: 12px;
}
@media (max-width: 390px) {
  .toggle {
    padding: 12px 8px;
    font-size: 13px;
  }
  .toggle span {
    max-width: 49%;
  }
}
</style>
