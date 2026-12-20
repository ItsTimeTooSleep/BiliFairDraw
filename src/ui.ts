import { ref, watchEffect } from 'vue'
export const en = ref(localStorage.lang === 'en')
export const dark = ref(localStorage.mode === 'dark')

export const t = (zh: string, english: string) => (en.value ? english : zh)
export const time = (n: number) =>
  n
    ? new Date(n * 1000).toLocaleString(en.value ? 'en-GB' : 'zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : '—'
export function local(n: number) {
  const d = new Date(n * 1000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
export const notice = ref(''),
  busy = ref(false)
let timer = 0
export function toast(s: string) {
  notice.value = s
  clearTimeout(timer)
  timer = window.setTimeout(() => (notice.value = ''), 4800)
}
export function error(e: any) {
  const msg: Record<string, string> = {
    source: t(
      '请输入完整的 B 站动态链接、视频链接或 BV 号。',
      'Enter a Bilibili post URL, video URL or BV ID.',
    ),
    time: t(
      '请检查参与截止时间，年份应在 1970 至 2099 年之间。',
      'Check the closing time. Choose a date between 1970 and 2099.',
    ),
    forbidden: t(
      '请检查创建邀请码或使用登记活动的浏览器。',
      'Check your invitation or use the browser that registered the draw.',
    ),
    duplicate: t(
      '这条动态或视频已登记，请到活动大厅查看。',
      'Already registered. Check the draw directory.',
    ),
    changed: t(
      '与先前保存的名单或规则不一致。',
      'Does not match the earlier snapshot or rules.',
    ),
    timestamp: t(
      '暂时无法取得有效时间戳，名单尚未锁定。请稍后重试。',
      'Could not obtain a valid timestamp. The list is still open. Try again shortly.',
    ),
    delay: t(
      '请选择晚于当前时间、参与截止和上次延期的时间。',
      'Choose a time after now, closing and any previous delay.',
    ),
    locked: t(
      '活动已更新或名单正在锁定，请刷新后核对。',
      'The draw changed or the list is being locked. Refresh to review.',
    ),
    window: t('当前不在名单提交时段内。', 'The submission window is closed.'),
    invalid: t(
      '请检查活动信息、时间与人数。中奖和候补合计最多 1,000 人。',
      'Review the fields and dates. Up to 1,000 places including reserves.',
    ),
    few: t(
      '有效人数不足，无法分配全部中奖与候补名额。',
      'Not enough participants for all places.',
    ),
    records: t(
      '请检查名单格式，ID 需为数字字符串，时间使用 Unix 秒。',
      'Check the list. IDs must be decimal strings, times in Unix seconds.',
    ),
    missing: t('未找到活动或缺少开奖数据。', 'Draw or result unavailable.'),
    actions: t(
      '请至少选择评论、点赞或转发中的一项。',
      'Choose comment, like or repost.',
    ),
    video: t(
      'BV 视频不支持点赞和转发名单，请改用动态链接或取消这两项。',
      'Use a dynamic post for likes and reposts, or deselect them.',
    ),
    filters: t(
      '请核对起止时间、字数范围、关键词冲突和排除 UID（最多 100 个）。',
      'Check start time, lengths, conflicting phrases and up to 100 excluded UIDs.',
    ),
    author: t(
      '核对关注需要在此浏览器登录原帖作者账号。也可以导入带关注状态的 JSON。',
      'Sign in as the post author or import a JSON file with follow status.',
    ),
    metadata: t(
      '记录缺少参与规则所需的字段。请重新获取，或按示例导入 JSON。',
      'Required entry data is missing. Recollect or use the JSON template.',
    ),
    bridge: t(
      '无法连接扩展，请重新加载扩展并刷新网页。',
      'Reload the extension and refresh this page.',
    ),
    occupied: t(
      '正在读取另一份名单，请稍后重试。',
      'A collection is in progress. Try again later.',
    ),
    capture: t(
      '无法读取互动记录，请检查 B 站登录状态，或导入完整记录。',
      'Check your Bilibili login and try later.',
    ),
    emptySource: t(
      '原帖显示有评论，但未能读取名单。请在同一浏览器登录 B 站，刷新重试或导入评论记录。',
      'Bilibili shows comments but returned an empty list. Sign in using this browser and refresh, or import your records.',
    ),
    partial: t(
      '分页未完成，请重新获取或核对后导入文件。',
      'Incomplete pages. Retry or import a checked file.',
    ),
    unavailable: t(
      '指定轮次暂时不可用，请稍后重试。',
      'Round unavailable. Try again later.',
    ),
    mismatch: t(
      '服务返回的数据与本地承诺不符，请保留证据。',
      'The server response differs from the local commitment. Keep your evidence.',
    ),
  }
  return (
    msg[e?.message] ||
    t(
      '暂时无法完成，请检查网络与服务状态。',
      'Check the connection and service.',
    )
  )
}
export async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch (e) {
    toast(error(e))
  } finally {
    busy.value = false
  }
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast(t('已复制', 'Copied'))
  } catch {
    toast(t('请手动选取并复制。', 'Select and copy manually.'))
  }
}
watchEffect(() => {
  document.documentElement.lang = en.value ? 'en' : 'zh-CN'

  document.documentElement.classList.toggle('dark', dark.value)
  localStorage.lang = en.value ? 'en' : 'zh'
  localStorage.mode = dark.value ? 'dark' : 'light'
})
