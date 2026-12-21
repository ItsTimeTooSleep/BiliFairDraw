import { computed } from 'vue'
import { t } from './ui'

export const chapters = computed(() => [
  {
    host: [
      t('先把规则写进原帖', 'Publish the rules up front'),
      t(
        '先发动态或视频，再用原帖创建活动。指定未来的截止时间，写清奖品、名额、领奖期限和递补顺序。',
        'Publish a post or video and create the draw from it. Set a future deadline and list prizes, quantities, claim deadlines and reserve order.',
      ),
      t(
        '想让大家容易核对，建议只收一级评论，每个 UID 保留最早一条。选「公示后开奖」，给大家留足核对时间。',
        'For easy checks, count the first valid top-level comment per UID. Choose a notice period long enough for people to check the list.',
      ),
      t(
        '在「分享活动」中复制带规则哈希的链接，发到原帖评论区并置顶。保留创建时的浏览器和站点数据，之后可用它管理活动。',
        'Copy the full link with the rules hash from “Share draw”. Post it as a comment on the original post and pin it. Keep the same browser and site data to manage the draw later.',
      ),
    ],
    guest: [
      t('从 UP 主的原帖出发', 'Start from the original post'),
      t(
        '确认发帖账号，打开原帖评论区置顶的活动链接，核对奖品、截止时间和参与条件。',
        'Check the author and open the draw link in the pinned comment. Compare the prizes, deadline and entry rules.',
      ),
      t(
        '截图保存原帖和置顶评论，复制完整链接，保留 # 后面的规则哈希。之后用这条链接查看变更记录。',
        'Save screenshots of the post and pinned comment. Keep the full link, including the rules hash after #, to review changes later.',
      ),
      t(
        '按要求参与，留意楼中楼是否算数、同一 UID 能有几次机会。保留评论时间和内容。',
        'Check whether replies count and how many chances each UID gets. Keep a copy of your comment and its time.',
      ),
    ],
    system: t(
      '截止时间和参与条件固定。名单锁定前可追加奖项、推迟确认或在管理页底部取消抽奖。变更和取消原因公开保留。',
      'Entry rules and the deadline are fixed. Until the list locks, hosts can add prizes, postpone confirmation or cancel at the bottom of the management page. Changes and reasons remain public.',
    ),
  },
  {
    host: [
      t('截止后，重新读一次名单', 'Collect again after entries close'),
      t(
        '服务器采集可选自动开奖，截止后自动筛选并锁定。指定开奖时间会在创建时锁定轮次。选择本地插件时，在管理页点「获取参与名单」，截止前的预览不能直接提交。',
        'Choose automatic server collection to lock the list after closing. A fixed draw time commits the round at creation. For the extension, select “Get participants” after closing. Earlier previews cannot be submitted.',
      ),
      t(
        '对照原帖检查数量，搜索几个临近截止时间的 UID。遇到缺页或读取中断，先查明原因再重试。',
        'Check the counts against the post and look up UIDs near the deadline. Investigate missing pages or interrupted collection before retrying.',
      ),
      t(
        '本地采集可导出预览，邀请观众独立比对。服务器采集不能手动替换名单，若采集失败，可在管理页重试。',
        'Export local previews for independent comparison. Hosts cannot replace server lists. Retry interrupted collection on the management page.',
      ),
    ],
    guest: [
      t('留好自己的参与记录', 'Keep your entry records'),
      t(
        '记录自己的 UID、评论链接和时间。若活动要求点赞或关注，也保留互动记录。',
        'Keep your UID, comment link and time. Save records of likes or follows if required.',
      ),
      t(
        '愿意帮忙核对时，在截止后独立留存原帖可见的评论，按活动规则区分一级评论和楼中楼。',
        'To help check the list, save visible comments after closing and distinguish top-level comments from replies according to the rules.',
      ),
      t(
        '发现评论被折叠或遗漏，尽早把记录发给 UP 主。冻结后活动内无法补录。',
        'If a comment is hidden or missing, show the host your records early. Locked lists cannot be amended.',
      ),
    ],
    system: t(
      '删评、折叠或权限限制可能导致遗漏。点赞以读取时为准。若活动要求截止前关注，请保持关注直到核验完成。',
      'Deleted or hidden comments and access limits can cause gaps. Likes are checked at collection. If a follow is required by closing, stay followed through verification.',
    ),
  },
  {
    host: [
      t('最后核对，再锁定名单', 'Check once more before locking'),
      t(
        '确认入选人数足够覆盖中奖和候补名额，处理完已知的漏人或重复记录。冻结成功后无法撤回。',
        'Make sure there are enough entries for winners and reserves. Resolve missing or duplicate records now. Locking is permanent.',
      ),
      t(
        '确认名单后，自动公开入选者的昵称、头像、等级和评论原文 30 天。纯互动名单只展示昵称和头像。这些资料不写入开奖证明。',
        'Available names, avatars, levels and original comments are public for 30 days from confirmation. Reaction-only lists show just names and avatars. These details stay out of the proof.',
      ),
      t(
        '如果时间戳申请失败，先检查活动状态。名单仍未冻结时，再尝试确认。',
        'If the timestamp request fails, check the draw status. Retry confirmation only if the list is still unlocked.',
      ),
    ],
    guest: [
      t('看清锁定的是哪一份名单', 'Identify the locked list'),
      t(
        '从保存的链接回到活动详情，确认活动和原帖一致。截止只代表停止参与，还要等待名单锁定。',
        'Reopen your saved link and check the original post. Closing ends entries. Wait for the list to be locked.',
      ),
      t(
        '查看是否追加奖品或推迟确认。若链接提示规则不符，保留提示和原帖，向 UP 主核实。',
        'Review added prizes or postponements. If the link reports a rules mismatch, keep the warning and ask the host about it.',
      ),
      t(
        '出现倒计时后，记下名单哈希和轮次，尽快保存快照。',
        'When the countdown appears, note the list hash and round. Save the snapshot promptly.',
      ),
    ],
    system: t(
      'FreeTSA 时间戳证明这组摘要在签发时已经存在。它无法证明名单完整、首次公开时间或只提交过一次。',
      'The FreeTSA timestamp proves the digest already existed at issuance. It cannot prove completeness, first publication or a single submission.',
    ),
  },
  {
    host: [
      t('更新原帖的置顶评论', 'Pin the new notice'),
      t(
        '倒计时结束前，点「复制置顶评论」。回到原帖评论区发布公示，把置顶从活动链接换成这条新评论。',
        'Before the countdown ends, select “Copy pinned comment”. Post the notice in the original comment section and pin it in place of the first announcement.',
      ),
      t(
        '核对活动链接、名单人数、名单哈希、轮次和预计开奖时间，提醒观众搜索自己的 UID。',
        'Check the link, entry count, list hash, round and scheduled time. Invite viewers to look up their UID.',
      ),
      t(
        '请观众在开奖前点「保存快照」。提前各自留一份，开奖后就能对照名单有没有变。',
        'Ask viewers to save snapshots before the draw so they can compare the list independently afterwards.',
      ),
    ],
    guest: [
      t('开奖前保存快照', 'Save a snapshot before the draw'),
      t(
        '打开之前保存的活动链接，对照新置顶评论里的名单哈希、人数和轮次。搜索自己的 UID。',
        'Follow the draw link and compare the list hash, count and round with the pinned comment. Search for your UID.',
      ),
      t(
        '点「保存快照」，和置顶评论截图一起留存。展开「核验信息」可用扩展重新读取，或导入独立记录比对。',
        'Select Save snapshot and keep it with a screenshot of the notice. Open Evidence to compare a fresh extension capture or your own records.',
      ),
      t(
        '发现差异时，保存比对结果和原评论，联系 UP 主核实原因。已冻结的名单不能补人。',
        'Keep any differences and your original comment. Ask the host to investigate. Nobody can be added to the locked list.',
      ),
    ],
    system: t(
      '定时开奖按创建时锁定的轮次执行，错过锁定期限则停止。其他模式从时间戳签发时开始倒计时。置顶需要 UP 主手动完成，未置顶也会按约定轮次开奖。',
      'Fixed draws stop if the list misses the agreed round. Other countdowns start at timestamp issuance. Pinning is manual. The scheduled round stays the same even without a notice.',
    ),
  },
  {
    host: [
      t('等约定的随机数公布', 'Wait for the scheduled round'),
      t(
        '倒计时结束后，系统会获取 drand 的公共随机数。若结果延迟，保留当前活动，稍后再看。',
        'When the countdown ends the service fetches public randomness from drand. If delayed, keep the same draw and check back later.',
      ),
      t(
        '若选了「开奖后核验」关注，用原帖作者账号登录 B 站。服务器模式请在管理页扫码，本地模式点「开始核验关注」。',
        'Sign in as the author for follow checks after ranking. Scan the QR code for server collection or start checks with the extension.',
      ),
      t(
        '查询失败时稍后继续。核验结束前排名仍是暂定的，等结果确定再联系中奖者。',
        'Resume later if a lookup fails. Rankings are provisional until checks finish. Contact winners only after that.',
      ),
    ],
    guest: [
      t('核对轮次，再看排名', 'Check the round and the ranking'),
      t(
        '比较活动页和开奖前保存的轮次。网络延迟可能让结果晚一点出现。',
        'Compare the round on the draw page with the one you saved. Network delays can push back the result.',
      ),
      t(
        '如果活动要求开奖后核验关注，查看每个 UID 的核验记录和递补顺序，等待最终名单。',
        'For follow checks after ranking, review the decisions and replacements in order. Wait for the final list.',
      ),
      t(
        '活动页标明名单来源。服务器采集由服务器核验关注，本地采集由 UP 主报告。若与你的记录不一致，保留证据并联系 UP 主。',
        'Check the list source. The server checks follows for server lists. Hosts report local checks. Keep evidence of discrepancies and contact the host.',
      ),
    ],
    system: t(
      '系统用约定轮次验签并计算排名。新活动开奖后核验时会跳过未关注和截止后关注的人。证明可复算递补顺序，无法独立验证关注时间。',
      'The system verifies the fixed round and ranks entries. New post-draw checks skip non-followers and late follows. The proof replays substitutions but cannot verify follow times independently.',
    ),
  },
  {
    host: [
      t('公布结果，按顺序发奖', 'Publish results and award prizes'),
      t(
        '在活动详情点「导出开奖证明」。回到原帖公布结果和活动链接，说明如何核对中奖和候补顺序。',
        'Export the proof from the draw page. Share the result and link on the original post and explain how to check winners and reserves.',
      ),
      t(
        '提醒观众用开奖前保存的快照和证明一起复算。若有差异，保留两份文件，先核实再发奖。',
        'Invite viewers to verify the proof with their earlier snapshot. If they differ, keep both files and investigate before awarding prizes.',
      ),
      t(
        '按公布的期限联系中奖者。有人弃奖时按候补顺序递补，说明原因，私下确认收件信息。',
        'Follow the claim deadline. For forfeited prizes, use the reserve order and explain why. Confirm delivery details privately.',
      ),
    ],
    guest: [
      t('用自己的快照复算结果', 'Verify against your own snapshot'),
      t(
        '从活动详情「导出开奖证明」。下载并解压离线验证器，打开 verify.html。',
        'Export the proof from the draw page. Download and unzip the offline verifier and open verify.html.',
      ),
      t(
        '导入开奖证明和开奖前保存的快照，核对中奖者和候补顺序。也可以粘贴原帖链接或置顶公示核对。',
        'Import the proof and your earlier snapshot. Check winners and reserves. You can also paste the original link or pinned notice.',
      ),
      t(
        '如有不符，保留证明、快照和原帖截图，向 UP 主说明具体差异。领奖时请私下提供收件信息。',
        'If anything differs, keep the proof, snapshot and post screenshots. Tell the host exactly what differs. Share delivery details privately.',
      ),
    ],
    system: t(
      '复算通过代表结果符合这份规则和名单。名单是否完整、奖品是否送达，仍需另行核对。',
      'A match confirms that the ranking follows the supplied rules and list. List completeness and prize delivery need separate checks.',
    ),
  },
])
