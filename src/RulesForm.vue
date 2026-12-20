<script setup lang="ts">
import { ref, computed } from 'vue'
import { SlidersHorizontal, ChevronDown, RotateCcw } from 'lucide-vue-next'
import {
  defaults,
  reactionsOnly,
  needsReactions,
  type Filters,
} from '../core/filters.ts'
import { t, local } from './ui'
defineProps<{ video: boolean }>()
const value = defineModel<Filters>({ required: true })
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
const start = computed({
  get: () => (value.value.start ? local(value.value.start) : ''),
  set: (s: string) => (value.value.start = s ? Date.parse(s) / 1000 : 0),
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

    <div class="fold" :class="{ expanded: open }" :inert="!open">
      <div>
        <div class="settings">
          <b>{{ t('参与方式', 'Entry actions') }}</b>
          <small>{{
            t('所选条件须同时满足', 'All selected actions are required')
          }}</small>
          <div class="actions">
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
              ><input type="checkbox" v-model="value.follow" />{{
                t('关注作者', 'Follow author')
              }}</label
            >
          </div>
          <p v-if="video" class="muted">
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
          <p v-if="needsReactions(value) || value.follow" class="muted">
            {{
              t(
                '互动状态以读取时为准。名单不完整时需手动导入。',
                'Interaction status is checked at collection. Import records if the list is incomplete.',
              )
            }}
            {{
              value.follow
                ? t(
                    '核对关注需登录原帖作者账号。',
                    'Sign in as the author to check follows.',
                  )
                : ''
            }}
          </p>
          <div
            class="fold"
            :class="{ expanded: !reactionsOnly(value) }"
            :inert="reactionsOnly(value)"
          >
            <div>
              <fieldset :disabled="reactionsOnly(value)">
                <div class="two">
                  <label
                    >{{ t('评论范围', 'Comment scope')
                    }}<select v-model="value.scope">
                      <option value="top">
                        {{ t('仅一级评论', 'Top-level only') }}
                      </option>
                      <option value="all">
                        {{ t('一级评论和楼中楼', 'Comments and replies') }}
                      </option>
                      <option value="nested">
                        {{ t('仅楼中楼', 'Replies only') }}
                      </option>
                    </select></label
                  >
                  <label
                    >{{ t('参与开始时间', 'Entries open')
                    }}<input type="datetime-local" v-model="start"
                  /></label>
                  <label
                    >{{
                      t('同一 UID 多条有效评论', 'Multiple eligible comments')
                    }}<select v-model="value.keep">
                      <option value="first">
                        {{ t('保留最早一条', 'Keep earliest') }}
                      </option>
                      <option value="last">
                        {{ t('保留最新一条', 'Keep latest') }}
                      </option>
                      <option value="all">
                        {{
                          t('每条都参与，可重复中奖', 'Every comment can win')
                        }}
                      </option>
                    </select></label
                  >
                  <label
                    >{{ t('必须包含', 'Required phrase')
                    }}<input
                      v-model="value.keyword"
                      maxlength="60"
                      :placeholder="t('输入关键词', 'Keyword')"
                  /></label>
                  <label
                    >{{ t('不能包含', 'Blocked phrase')
                    }}<input
                      v-model="value.blocked"
                      maxlength="60"
                      :placeholder="t('输入排除词', 'Excluded keyword')"
                  /></label>
                  <label
                    >{{ t('最少字数', 'Min characters')
                    }}<input
                      type="number"
                      min="0"
                      max="90000"
                      v-model.number="value.minLength"
                  /></label>
                  <label
                    >{{ t('最多字数（0 不限）', 'Max characters (0 unlimited)')
                    }}<input
                      type="number"
                      min="0"
                      max="90000"
                      v-model.number="value.maxLength"
                  /></label>
                  <label
                    >{{ t('最低用户等级', 'Minimum user level')
                    }}<select v-model.number="value.level">
                      <option :value="0">{{ t('不限', 'Any') }}</option>
                      <option v-for="n in 6" :key="n" :value="n">
                        LV{{ n }}
                      </option>
                    </select></label
                  >
                  <label class="check"
                    ><input type="checkbox" v-model="value.vip" />{{
                      t('仅限大会员', 'Active VIP only')
                    }}</label
                  >
                </div>
                <label class="check"
                  ><input type="checkbox" v-model="value.uniqueText" />{{
                    t(
                      '相同评论内容只保留最早一条',
                      'Keep only the earliest identical comment',
                    )
                  }}</label
                >
                <p class="muted">
                  {{
                    t(
                      '先筛选有效评论，再按所选方式去重。等级和会员状态以读取时为准。关键词区分大小写，留空表示不限。',
                      'Filter eligible comments before deduplication. Level and VIP reflect collection time. Phrases are case-sensitive and optional.',
                    )
                  }}
                </p>
              </fieldset>
            </div>
          </div>
          <label
            >{{ t('排除 UID（公开）', 'Exclude UIDs (public)')
            }}<input
              :value="ids"
              @input="updateIds"
              :placeholder="t('多个 UID 用逗号分隔', 'Comma-separated IDs')"
          /></label>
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
  gap: 4px 14px;
}
.actions label {
  gap: 7px;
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
.settings small {
  margin-left: 10px;
}
.settings {
  padding: 16px;
  border-top: 1px solid var(--border);
}
select {
  margin-top: 8px;
  width: 100%;
  height: 45px;
  font: inherit;
  background: var(--field);
  color: var(--ink);
  border-radius: 10px;
  border: 1px solid var(--border);
  padding: 0 10px;
}
.check,
.text {
  margin: 15px 0 0;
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
