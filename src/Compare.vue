<script setup lang="ts">
import { shallowRef, ref, onUnmounted } from 'vue'
import { Files, Download } from 'lucide-vue-next'
import { type Event as Draw } from '../core/protocol.ts'
import { compareRecords, compareList } from '../core/compare.ts'
import { t, toast, error } from './ui'
import { parseRecords, exportFile } from './client'
import { collect, connected } from './bridge'
import { requirements, reactionsOnly } from '../core/filters.ts'
onUnmounted(() => control.value?.abort())
const { event } = defineProps<{ event: Draw }>()
const diff = shallowRef<ReturnType<typeof compareRecords>>(),
  progress = ref(0),
  control = shallowRef<AbortController>()
async function compare(ev?: Event) {
  const input = ev?.target as HTMLInputElement | undefined
  const f = input?.files?.[0]
  if (input) {
    input.value = ''
    if (!f) return
  }
  diff.value = undefined
  progress.value = 0
  const c = new AbortController()
  control.value = c
  try {
    if (f && f.size > 10500000) throw Error()
    diff.value = f
      ? compareRecords(event, parseRecords(await f.text()))
      : compareList(
          event,
          (await collect(event, c.signal, (n) => (progress.value = n))).entries,
        )
  } catch (err) {
    if (!c.signal.aborted)
      toast(
        error(
          [
            'author',
            'metadata',
            'partial',
            'emptySource',
            'bridge',
            'occupied',
          ].includes((err as Error).message)
            ? err
            : Error(f ? 'records' : 'capture'),
        ),
      )
  } finally {
    control.value = undefined
  }
}
</script>
<template>
  <details>
    <summary>
      {{
        reactionsOnly(event.rules.filters)
          ? t('独立比对互动记录', 'Cross-check interactions')
          : t('独立比对评论记录', 'Cross-check comments')
      }}
    </summary>
    <p class="muted">
      {{
        t(
          '导入独立取得的记录。基础字段为 uid、id、time（Unix 秒）。删评、互动变化或缺页都可能造成差异。',
          'Load independent records with uid,id,time in Unix seconds. Deletions, hidden comments and missing pages can affect matches.',
        )
      }}
    </p>
    <small v-if="requirements(event.rules.filters).length">{{
      t('此规则需要 JSON 附加字段 ', 'Additional JSON fields required ') +
      requirements(event.rules.filters).join(', ')
    }}</small>
    <small v-if="event.rules.filters?.follow">{{
      t(
        '在线读取需登录原帖作者账号。其他人可导入独立取得的记录。',
        'Only the author can check follows online. Other viewers can import records.',
      )
    }}</small>
    <small v-if="reactionsOnly(event.rules.filters)"
      >{{
        t(
          'id 填 UID，time 填截止秒。',
          'Use UID as id and the closing second as time.',
        )
      }}
      {{ event.rules.cutoff }}</small
    >
    <div class="line">
      <label class="secondary upload" v-if="!control"
        ><Files />{{ t('选择 CSV 或 JSON', 'Choose CSV or JSON')
        }}<input type="file" accept=".csv,.json" @change="compare($event)"
      /></label>
      <button
        class="text"
        v-if="connected"
        :data-bfd-source="event.rules.source"
        @click="control ? control.abort() : compare()"
      >
        {{
          control
            ? t('停止', 'Stop') + ' ' + progress
            : reactionsOnly(event.rules.filters)
              ? t('重新读取互动', 'Read interactions')
              : t('重新读取评论', 'Read comments')
        }}
      </button>
    </div>
    <template v-if="diff">
      <div
        class="row"
        v-for="[label, count] of [
          [t('记录一致', 'Matching'), diff.matched],
          [t('公示中缺少', 'Missing from draw'), diff.absent.length],
          [t('仅公示中有', 'Only in draw'), diff.unconfirmed.length],
          [
            reactionsOnly(event.rules.filters)
              ? t('记录不同', 'Changed records')
              : t('评论 ID 或时间不同', 'Different ID or time'),
            diff.changed.length,
          ],
        ]"
      >
        {{ label }} <b>{{ count }}</b>
      </div>
      <button
        class="text"
        @click="exportFile('BFD-comparison-' + event.id, diff)"
      >
        <Download />{{ t('导出逐项差异', 'Export details') }}
      </button></template
    >
  </details>
</template>
