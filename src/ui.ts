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
    profileSize: t(
      '名单和展示资料超过大小限制，名单尚未锁定。请联系站点管理员。',
      'The list and participant details exceed the size limit. The list remains unlocked. Contact the site administrator.',
    ),
    source: t(
      '请输入完整的 B 站动态链接、视频链接或 BV 号。',
      'Enter a Bilibili post URL, video URL or BV ID.',
    ),
    title: t(
      '请填写活动名称，去掉控制字符并将长度限制在 80 个字符以内。',
      'Enter a draw title of up to 80 characters without control characters.',
    ),
    prize: t(
      '请检查各奖项，每项至少 1 个名额，奖品名称最多 80 个字符且不能含控制字符。',
      'Allow at least one slot per prize. Use up to 80 characters without control characters for each prize name.',
    ),
    slots: t(
      '中奖名额至少 1 个，候补可填 0。两项均须为整数，合计最多 1,000 个。',
      'Use whole numbers with at least one winner and zero or more reserves. The total cannot exceed 1,000.',
    ),
    registrationTime: t(
      '活动登记时间异常，请核对设备和服务器的日期后重试。',
      'The registration time is invalid. Check the device and server dates and try again.',
    ),
    filtersStart: t(
      '评论开始时间晚于实际截止时间。请返回修改开始时间，或指定更晚的截止时间。',
      'Comments start after entries close. Edit the start time or choose a later closing time.',
    ),
    drawAt: t(
      '请指定有效的开奖时间，至少比当前时间和参与截止时间都晚 15 秒。',
      'Choose a draw time at least 15 seconds after both now and the entry deadline.',
    ),
    roundClosed: t(
      '名单必须在预定轮次前锁定，不能补交名单或更换轮次。',
      'The list must be locked before the fixed round. Late entries and round changes are not allowed.',
    ),
    timing: t(
      '等待时长须在 15 秒至 24 小时之间。请填写整数，秒数为 0 至 59。',
      'Choose a wait of 15 seconds to 24 hours. Use whole minutes and 0–59 seconds.',
    ),
    time: t(
      '请检查参与截止时间，年份应在 1970 至 2099 年之间。',
      'Check the closing time. Choose a date between 1970 and 2099.',
    ),
    forbidden: t(
      '请使用创建此活动的浏览器操作。',
      'Use the browser that created this draw.',
    ),
    invite: t(
      '创建邀请码缺失或无效，请核对后重试。',
      'The invitation is missing or invalid. Check it and try again.',
    ),
    scheduleWindow: t(
      '服务器采集只能提前 30 天预约。请临近截止时再预约，或缩短延期时间。',
      'Schedule collection within 30 days of the deadline or shorten the delay.',
    ),
    entriesLimit: t(
      '每场最多提交 50,000 条记录，请缩小参与范围。',
      'Limit the list to 50,000 entries.',
    ),
    publicationUnavailable: t(
      '暂时无法读取公示，请稍后重试。抽奖可以照常进行。',
      'Could not check the post. Try later. The draw can continue.',
    ),
    challenge: t(
      '人机验证未完成，请重试。',
      'Complete the verification and try again.',
    ),
    capacity: t(
      '暂时无法接受新任务，请稍后再试。已锁定的活动会继续开奖。',
      'New jobs are paused. Try again later. Locked draws continue.',
    ),
    quota: t(
      '已达创建上限，请稍后再试，或先完成已有活动。',
      'Draw limit reached. Try later or finish an existing draw.',
    ),
    collectQuota: t(
      '过去 24 小时的采集额度已用完，请在额度恢复后重试。',
      'Collection quota reached for the last 24 hours. Retry when it resets.',
    ),
    attemptsExhausted: t(
      '本场采集次数已用完，无法继续采集。可取消本场并说明原因。',
      'No collection attempts remain. You can cancel this draw and explain why.',
    ),
    reactionLimit: t(
      '原帖的点赞和转发记录合计超过 100,000 条，服务器无法完成采集。',
      'The post exceeds the server limit of 100,000 likes and reposts combined.',
    ),
    throttled: t(
      '操作太频繁，请稍后重试。',
      'Too many requests. Please wait and try again.',
    ),
    explanation: t(
      '请填写有效的公开说明，最多 160 字，不含换行或控制字符。',
      'Enter a public statement of up to 160 characters without line breaks or control characters.',
    ),
    expiredDraw: t(
      '本场活动已过期，请重新创建。',
      'This draw has expired. Start a new one.',
    ),
    duplicate: t(
      '这场抽奖已登记。请在活动大厅查看，或重新打开创建页发起另一场。',
      'This draw is already registered. Check the directory or start another draw.',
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
      '无法识别提交的数据，请刷新页面后重试。',
      'The submitted data was not recognized. Refresh the page and try again.',
    ),
    createRejected: t(
      '服务未接受这份规则，可能与页面版本不兼容。请刷新重试，若仍失败，请联系管理员。',
      'The service rejected these rules. Refresh and try again. If the problem persists, ask the administrator to check the service version.',
    ),
    localCreateRejected: t(
      '本地服务未接受这份规则，可能仍在运行旧版。请重启本地抽奖服务并刷新页面后重试。',
      'The local service rejected these rules and may be out of date. Restart the local draw service and refresh this page.',
    ),
    login: t(
      '无法完成 B 站登录，请重新扫码或稍后再试。',
      'Bilibili sign-in failed. Scan a new code or try later.',
    ),
    expired: t(
      '请重新扫码登录 B 站后继续。',
      'Scan a new code to sign in to Bilibili and continue.',
    ),
    interrupted: t(
      '上次任务已中断，请重新开始。',
      'The last task was interrupted. Start again.',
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
      '无法验证参与规则，请重新加载活动并核对规则。',
      'Could not validate the entry rules. Reload the draw and review the rules.',
    ),
    author: t(
      '核对关注需要在此浏览器登录原帖作者账号。也可以导入带关注状态的 JSON。',
      'Sign in as the post author or import a JSON file with follow status.',
    ),
    reviewAuthor: t(
      '请在同一浏览器登录原帖作者账号，再继续核验。',
      'Sign in as the post author in this browser to resume checks.',
    ),
    followTime: t(
      '无法确认这位用户的关注时间，核验已暂停。请稍后继续，系统会从这位用户重新核验。',
      'The follow time could not be confirmed. Checks paused. Resume later to retry this account.',
    ),
    reviewPaused: t(
      '核验已暂停。请检查网络后继续，已保存的记录会保留。',
      'Checks paused. Check your connection and resume. Saved checks are retained.',
    ),
    metadata: t(
      '记录缺少参与规则所需的字段。请重新获取，或按示例导入 JSON。',
      'Required entry data is missing. Recollect or use the JSON template.',
    ),
    bridge: t(
      '无法连接扩展，请重新加载扩展并刷新网页。',
      'Reload the extension and refresh this page.',
    ),
    updateExtension: t(
      '请将新版扩展解压到原目录，重新加载扩展并刷新网页。',
      'Update the extension in its original folder, reload it and refresh the page.',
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
    transfer: t(
      '网页未收到完整名单，请重新加载扩展并刷新网页。',
      'The list transfer was incomplete. Reload the extension and refresh this page.',
    ),
    partialComments: t(
      '未能读全一级评论，请稍后重试或导入核对过的名单。',
      'Could not verify all top-level comments. Retry later or import a checked list.',
    ),
    pageChanged: t(
      '读取期间评论发生变化，请重新获取名单。',
      'Comments changed during collection. Collect the list again.',
    ),
    partialReplies: t(
      '未能读全楼中楼回复，请稍后重试或导入核对过的名单。',
      'Some nested replies are missing. Retry later or import a checked list.',
    ),
    partialReactions: t(
      '未能读全点赞或转发记录，请稍后重试或导入核对过的名单。',
      'Some likes or reposts are missing. Retry later or import a checked list.',
    ),
    limited: t(
      'B 站暂时限制了读取，请稍后再试。',
      'Bilibili temporarily limited access. Try again later.',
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
export async function run(fn: () => Promise<void>, onError = toast) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch (e) {
    onError(error(e))
  } finally {
    busy.value = false
  }
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast(t('已复制', 'Copied'))
    return true
  } catch {
    toast(t('请手动选取并复制。', 'Select and copy manually.'))
    return false
  }
}
watchEffect(() => {
  document.documentElement.lang = en.value ? 'en' : 'zh-CN'

  document.documentElement.classList.toggle('dark', dark.value)
  localStorage.lang = en.value ? 'en' : 'zh'
  localStorage.mode = dark.value ? 'dark' : 'light'
})
