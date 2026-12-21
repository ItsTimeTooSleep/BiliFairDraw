# BiliFairDraw 抽奖协议 · BFD/2

以下规范配合 core/protocol.ts 与 tests/protocol.test.ts 的固定验算样例使用。所有摘要 H(x) 均为规范 JSON 的 UTF-8 字节的 SHA-256 小写十六进制。对象属性名升序，数组保留顺序，无额外空白。字符串按 ECMAScript JSON.stringify 编码，不额外正规化 Unicode。只允许安全整数、布尔值、字符串、对象和数组。UID 和评论 ID 均为不带前导零的正十进制字符串，按长度再按字符比较。所有时间为 Unix 秒。

## 登记与冻结

- 名单获取方式随规则锁定。可选字段 `rules.collection` 唯一合法值为 `"server"`，省略表示主办方提交，兼容原有 BFD/2。该字段进入规则摘要、历次变更、快照和证明。离线复算可核对来源声明是否改变，无法独立证明采集确实由某台服务器完成或 B 站返回了所有参与者。
- 仅服务器采集可声明 `rules.auto: true`，表示创建与预约采集同时提交。未声明则继续手动启动。自动采集也使用相同的参与截止秒、延期约束、采集配额和时间戳检查。需要登录且登录失效时暂停，未锁定前可在有效期内重试。
- 仅自动模式可选 `rules.drawAt`，表示固定 quicknet 轮次的 Unix 秒 T，须为安全整数，满足 max(registered, cutoff) + 15 ≤ T < 4102444800 且 (T − G) 可被 3 整除。此模式禁止同时设置 timing。规则摘要中 D 取 0，auto 与 drawAt 均在 R 中。登记、变更和冻结的 round 均为 (T − G) / 3 + 1。所有变更秒、延期秒、名单时间戳签发秒及服务提交锁定的时间均须早于 T。错过轮次且未锁定则过期，禁止补交和改轮。已锁定的活动只重试原轮次。创建时保存的定时规则可与证明重建出的任一历史版本逐字段比对，不能代替冻结快照核对名单。
- 服务器模式拒绝主办方调用 `freeze` 和 `checks`。手动启动或重试时主办方通过 `POST /api/events/{id}/collect` 提交且仅提交 `{rulesHash,authenticated,publish}`，`authenticated` 表示是否使用当前登录，网页固定提交 `publish: true`。服务在截止秒之后且达到延期时间时，按届时公开规则读取、筛选、冻结，不接受客户端提供的记录或资料。缺页、数量不符或签发失败时不冻结。开奖后核验同样由服务读取并依排名记录，失败时可继续，不重排。
- `GET /api/events/{id}/collection` 返回补充采集说明，包括服务器记录的采集次数、时间、原始记录数及是否登录。主办方提交时可在冻结请求附带 `method` 表示 `extension` 或 `import`，仅作自述。补充信息不参与时间戳和排名。公开名单不包含扫码账号和登录信息。

- 同一来源可登记多场。来源 S 取动态数字 ID 或 BV 号。新版网页为每次独立创建生成 16 个随机字节，存为规则中的 instance（32 位小写十六进制）。活动 ID 为 `H(["BFD/2", S, instance])`。重试使用同一 instance、主办凭据和规则，重复请求不会增加场次。旧活动省略 instance，继续使用 `H(["BFD/2", S])`。规则 R 包含 source、title、prize、count、reserves、cutoff 和可选的 extraPrizes、filters、changes、timing。quicknet 的链哈希 Q、公钥和方案固定在 [协议实现](core/protocol.ts)。创世秒 G 为 1692803367，每轮间隔 3 秒。
- 创建响应中断后，主办方可带原凭证向 `POST /api/events/{id}/confirm` 提交空对象，取回原始登记版本。该操作不创建活动或预约，当前版本另从详情获取。
- 可以提前登记、创建时截止或截止后登记。要求 0 < cutoff < 4102444800 且 G ≤ registered < 4102444800。未指定 drawAt 时，登记时 round = 0 表示尚未确定轮次。规则摘要为 `H(["BFD/2", ID, Q, D, R])`。
- 未指定 drawAt 时，等待秒数 D 取自 `timing.seconds`。`timing` 仅含 `mode` 和 `seconds` 两个字段。模式为 `quick`（网页默认，预设 15 秒）或 `notice`（预设 600 秒），两者都可设为 15 至 86400 的整数秒。创建后模式与等待时长均不可更改。兼容原版 BFD/2，缺少 `timing` 表示 `notice`、600 秒，创建接口也将此组合存为原版格式。置顶公示始终自愿。
- 创建接口接受 cutoff 为 "now"，在登记时将其替换为服务器记录的 registered 秒，后续存储、计算摘要及验算均使用整数。显式指定的截止秒原样保留。评论包含截止秒。登记时间由服务记录，外部时间戳不能证明规则在参与截止前已经公开。
- 每条公开记录只包含 `{uid,id,time}`。每批至多十万条，同一 ID 对应不同 UID 或时间时拒绝。按下文规则筛选去重后，按 UID 数值升序排列得到名单 L。名单摘要为 `H(L)`。入选记录须覆盖全部奖项及候补。
- 截止且满足已公开的延期约束后可确认一次名单。本地模式的冻结请求必须携带当前 rulesHash 和 entries。将 H(["BFD/2", ID, 规则摘要, 名单摘要]) 作为 SHA-256 消息摘要向 FreeTSA 申请 RFC 3161 时间戳。snapshot.timestamp 保存原始响应的 Base64。验证器核对签名证书指纹、证书有效期、CMS 签名、内容类型和消息摘要。证书指纹见 core/timestamp.ts。
- snapshot.at 为签发时间向上取整的 Unix 秒，须晚于 cutoff 且不早于 registered。未指定 drawAt 时，轮次 n = ceil((snapshot.at + D − G) / 3) + 1，若验签完成时该轮已到，冻结失败，可重试确认。冻结成功后等待同一轮次直至信标签名核验通过。种子为 H(["BFD/2", 规则摘要, 名单摘要, randomness])。验算样本见 tests/timestamp.test.ts。
- 复原确认前的最终规则状态需移除 snapshot 和 result，并将 round 恢复为登记值（定时活动保留固定轮次，其余为 0）。外部时间戳证明摘要在签发时已存在，无法证明提交者身份、各次变更时间、首次公开时间或唯一提交。推荐开奖前置顶含活动链接、人数、名单哈希和轮次的评论供观众留存。是否置顶不影响开奖。

### 奖项与变更

- prize 为第一档名称，留空用空字符串，创建请求省略此字段时也归一为空字符串。仅有多档时才在创建规则中加入 extraPrizes 数组，按排名依次记录第 2 档及以后各档的 {name,count}。名称可以为空，每档至少一个名额。总中奖数 count 减去 extraPrizes 以及历次追加奖项的名额即为第一档名额。总中奖数与候补之和不超过 1000。
- 例如 prize 为「键盘」、count 为 3、extraPrizes 为 [{"name":"鼠标","count":2}] 时，第 1 名得键盘，第 2、3 名得鼠标。追加 1 份贴纸后 count 为 4，第 4 名得贴纸。所有档共用一份顺序候补，逐条模式仍允许同一 UID 占多个排名。
- 初次创建不能带 changes。仅未冻结活动允许主办方按序追加公开记录，每次修改以当前规则哈希为前提，最多 32 次。记录仅允许 {at,reason,after} 或 {at,reason,bonus}。at 由服务记录，不能早于登记或前次变更。reason 去除首尾空白后为 1 至 160 个 UTF-16 码元。after 是最早确认秒，须晚于 at、cutoff 和已公布的 after。bonus 为新增一档 {name,count}，总中奖数同步增长。原截止时间、参与规则、原奖项与候补数均保持不变。提交时间和签发秒都须满足延期约束，并且不早于最后一次变更。
- 每次以完整 R（含 changes）重新计算规则摘要，最终摘要用于时间戳及排名。依次去掉末条变更、减去该条追加的名额、在数组为空时省略 changes 即可还原前一版。只有能重建的版本才匹配历史链接。冻结快照仍需完全一致。日志顺序为 registered、零至多条 amended、frozen、drawn，每条摘要均对应当时完整文档。独立见证工具逐版核对并保留历史。

### 取消与异常说明

- 未过期且尚未冻结时，主办方可向 `POST /api/events/{id}/cancel` 提交 `{rulesHash,cancellation:{reason,detail?}}`。reason 为 source（原帖受限）、prize（奖品无法提供）、entries（参与人数不足）、rules（规则设置错误）或 other（其他）。other 必填 detail。说明去除首尾空白后为 1 至 160 个 UTF-16 码元。
- 服务器在 cancellation 中加入 at，不能早于登记或最近的规则变更。活动保留原规则摘要和历史版本，round 为 0，不能有 snapshot 或 result。取消与冻结只有先提交成功的一方生效。取消终止服务器采集，禁止修改、恢复和开奖。
- 取消路径为 registered、零至多条 amended、cancelled。最后一项摘要为包含 cancellation 的完整文档摘要。取消时间由服务记录，理由由主办方提供，核对记录时应与独立保存的日志比对。
- 冻结后主办方仅可通过 `POST /api/events/{id}/incident` 提交一次 `{rulesHash,detail}` 公开异常说明。说明和服务记录的时间由 status 接口的 incident 返回，独立于活动文档和开奖日志，不影响排名、核验和证明。

## 排名与证明

1. 第 n 轮在 G + 3 × (n − 1) 开始。验证器用固定公钥通过 drand-client 验证该轮签名和随机值，拒绝其他轮次。
2. 每个 UID 的得分为 `H([种子, UID])`。按得分升序排列，同分时数值较小的 UID 在前。依次取中奖与候补。逐条模式另计评论 ID，见下文。
3. 冻结快照包含登记对象和 snapshot。开奖证明在快照上增加 result，其中包含 beacon 和 ranking。验证器重建所有派生值，比较完整规范对象。如提供开奖前留存的快照，还会逐字段核对。
4. [内置示例](core/example.ts) 使用 128 条虚构记录和 [真实时间戳与信标](core/demo.json)。第 34982326 轮的固定排名见[复算测试](tests/protocol.test.ts)。

## 展示资料

确认名单时自动公开入选记录中可用的展示资料。本地模式由网页在冻结请求中附带 `profiles`，服务器模式由服务从采集结果中提取。服务只接收入选记录对应的 id、uid 和可选的 name、avatar、level、text，纯互动只显示昵称及头像。展示资料不参与名单摘要、时间戳、排名、历史日志与快照或证明导出。查询使用 POST /api/events/{id}/profiles，每次最多按 50 个记录 ID 读取，或提交 query 获取匹配的记录 ID。自时间戳签发起保留 30 天。资料缺失或过期不影响核验。逐条模式下以相同种子和排序规则重建每个中奖名次对应的评论 ID。

## 自定义规则

设置时将完整的 filters 对象纳入 R，字段及限制见 core/filters.ts。未设置时省略该属性。提供 filters 时必须列齐所有字段。以下为各字段默认值。

```json
{"start":0,"keyword":"","blocked":"","minLength":0,"maxLength":0,"level":0,"vip":false,"uniqueText":false,"keep":"first","scope":"top","like":false,"repost":false,"follow":false,"exclude":[]}
```

1. 在含首尾秒的 [start, cutoff] 内排除 exclude 所列 UID。按规则要求检查原始记录的 text、level、vip 字段，缺失则停止。等级和大会员以采集时为准。
2. 检查等级下限和大会员条件。正文按 ECMAScript trim 去除两端空白，关键词和排除词按区分大小写的字面子串匹配，长度按 Unicode 码点计算。空关键词、空排除词和零字数上限表示不限。
3. 按时间、评论 ID 数值升序排列。uniqueText 开启时，相同正文在所有人中只保留最早一条。然后按 UID 取第一条或最后一条有效评论，取决于 keep 的 first 或 last。默认每个 UID 一次机会，keep 为 all 时按下述逐条规则执行。
4. 公开名单仅保留 uid、id、time。仅凭证明可复核时间范围、排除 UID、去重后的名单和排名。核查正文、等级、会员、入选顺序和是否漏人需要独立来源记录。重新读取时可能受删评和账号状态变化影响。

## 互动条件与逐条抽奖

scope 默认 top 只取一级评论，all 同时取一级与楼中楼，nested 只取楼中楼，none 仅从互动名单取 UID。like 与 repost 仅适用于动态，none 至少需要其中一项，并关闭评论筛选项、使用默认 keep。follow 指关注原帖作者。所有选中条件按 UID 同时成立，计入规则摘要。

原始 JSON 每条记录在 uid、id、time 基础上按需附加字段。all 与 nested 必须有布尔 reply。点赞、转发、关注分别使用布尔 liked、reposted、following。核对关注时以原帖作者账号视角查看对方是否关注作者。互动状态以读取时为准。以下为一条楼中楼记录。

    {"uid":"123","id":"456","time":1700000000,"reply":true,"text":"抽奖","level":5,"vip":true,"liked":true,"reposted":true,"following":true}

纯互动名单使用 id = uid、time = cutoff 作为规范记录，不代表真实互动时间。公开文件仍只包含 uid、id、time。不能从公开证明推断互动状态或补齐折叠记录。

keep 为 all 时每条有效评论计一次，按 UID 数值、时间、ID 数值依次升序，完全相同的评论 ID 只取一次。得分改为 H([种子, UID, ID])，同分依次按 UID、ID 数值排序。排名仍输出 UID，同一 UID 可多次出现。

## 关注核验与递补

仅当 `filters.follow=true` 时可设置 `followMode`。该字段计入规则摘要，登记后不可更改。省略字段表示采集时筛选关注。旧版 `"after"` 按核验时是否关注判断，保持原有证明格式。网页新建活动默认使用 `"afterWithTime"`，开奖后按排名核验关注和参与截止时间。

新模式下，所选采集端以原帖作者身份查询候选人的 `be_relation`。属性 2、6 表示当前关注。此时 `mtime` 必须是有效的正整数 Unix 秒且不晚于查询时的本机时间，缺失或异常时暂停并保留当前 UID。仅在采集端比较 `mtime > rules.cutoff` 得到布尔值 `late`，等于截止秒有效。未关注（属性 0、128 或作者本人）记为 `following=false, late=false`，未知属性暂停。原始关注时间不进入公开证明。

新模式每条核验记录及提交请求都须在下述原格式上增加布尔字段 `late`。只有 `following=true, late=false` 通过。`following=true, late=true` 表示截止后关注（含重新关注），跳过并递补。`following=false, late=true` 无效。旧模式的核验记录不得增加该字段。服务和验证器按登记的模式复算，不接受用旧记录代替新结论。

1. 开奖后核验模式下，采集和导入忽略 following，先按其余条件筛选、去重并冻结候选名单。例如相同正文仅保留最早一条时，即使该条之后未通过核验，也不会重新启用后来被去重的评论。
2. 由原算法计算全部得分，按原顺序生成完整 UID 数组 `result.review.order`。依次读取 `result.review.checks` 中的 `{uid,following,at}`。每个首次遇到的 UID 只能提交一次，following 必须是布尔值，at 是服务器记录的 Unix 秒，不早于目标轮次，且不得倒退。逐条模式下重复 UID 复用首次决定，每个通过的名次分别占用一个名额。
3. 通过者按顺序加入 ranking，先填中奖、再填候补。遇到尚未核验的 UID 时暂停，将它写入 `review.next`。此时 ranking 为暂定结果。名额填满或用完全部候选时结束，省略 next，空缺不再补抽。拒绝越序、跳号、重复或结束后追加。验证器独立重排、重放记录并核对完整证明。给定之前的核验证明时还核对已保存的记录前缀。
4. 本地模式仅主办方可向 `POST /api/events/{id}/checks` 提交 `{rulesHash,index,uid,following}`，index 是已提交的不同 UID 数。查询失败不产生决定。每次成功与历史日志在同一事务中写入。本地模式记录主办方报告，服务器模式记录服务器读取结论。签名和时间戳无法证明关注本身、关注发生时间或主办方及时完成了核验。

新版样例 `tests/timed-review.json` 使用第 34988587 轮，覆盖截止后关注、截止当秒关注和中断续查。旧版复算样例见 `tests/review-fixture.ts`、`tests/review.json` 和 `tests/review.test.ts`。使用虚构参与者和真实的第 34985024 轮信标，第一名未关注，第二名和第三名通过，分别成为中奖者和候补。

## 外部公示与见证

分享链接为 `/draw/<id>#<rulesHash>`，包含活动和规则摘要。冻结后可置顶含链接、人数、名单哈希、轮次及预定时间的评论。验证器可以核对完整中英文文案，或单独比较对应的摘要。域名、作者与实际发布时间需要另行确认。公示不参与排名。

站点可以附加一条原作者公示观察记录。只接受与原帖作者 UID 匹配且正文中包含本站完整活动链接和当前规则摘要的顶层评论、原帖正文、视频简介或指定动态。规则变更后撤下旧标记。该记录只说明服务曾读到对应链接，不参与开奖证明，也不能证明当前管理者的身份、公示持续可见或这是唯一一场抽奖。观众可经原文和同源活动列表继续核对。

`/api/log` 为公开追加式哈希链。按 seq 升序每页至多 500 条，以 `?after=末条序号` 继续读取。活动目录按登记倒序，每页至多 50 场，以 `?before=末条cursor` 继续读取。`source` 限定同源活动，`q` 按名称、来源或活动 ID 进行不区分大小写的子串查找（最多 120 个 UTF-16 码元），`id` 精确匹配一个活动 ID。第一项 prev 为 64 个零。每项 `head = H({seq,prev,id,kind,at,digest})`。普通活动冻结后直接进入 drawn。开奖后核验活动依次为 ranked、零个或多个 checked 和 drawn。仅中间的 checked 使用增量摘要 `H({id,rulesHash,round,index,check})`，其中 index 从 0 开始，check 是对应的核验记录。其余日志均使用当时完整文档的摘要，最后一条决定随 drawn 一起记录。观察者可从 `/api/events/{id}` 重建各阶段文档、保存日志前缀并与其他观察者交换相同序号的 head。

服务没有部署见证共识。互不交流的观察者仍可能看到不同历史。如果所有文件均来自事后下载，就不能证明名单在随机数出现前已公开。
