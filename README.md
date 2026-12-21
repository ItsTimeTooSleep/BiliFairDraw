<div align="center">
  <img src="docs/banner.svg" width="100%" alt="BiliFairDraw · B 站互动抽奖，人人可验证">
  <p><img src="docs/badges.svg" alt="AGPL-3.0-only · drand quicknet · FreeTSA RFC 3161 · Manifest V3"></p>
  <p>
    <a href="#体验一次离线开奖"><img src="docs/demo.svg" width="158" alt="体验示例"></a>
    <a href="GUIDE.md#安装浏览器扩展"><img src="docs/extension.svg" width="158" alt="安装扩展"></a>
    <a href="PROTOCOL.md"><img src="docs/protocol.svg" width="158" alt="抽奖协议"></a>
  </p>
</div>

**BiliFairDraw** 是一款可独立验证结果的 B 站互动抽奖工具。UP 主可以从动态或视频的互动记录里抽奖。观众可以用 UID 查询自己是否入选，在开奖前保存名单，开奖后用离线验证器重新计算中奖和候补排名。

本项目使用 **AI 辅助开发**，包括编写代码、补充测试和整理文档。抽奖排名由 [BFD/2 协议](PROTOCOL.md)规定的算法和 drand 公共随机数确定，AI 不参与选取中奖者。

<p align="center">
  <a href="GUIDE.md">使用指南</a>　·　<a href="GUIDE.md#无需-cloud-的路径">本地开奖</a>　·　<a href="GUIDE.md#独立见证">独立见证</a>　·　<a href="CONTRIBUTING.md">参与贡献</a>　·　<a href="https://github.com/ItsTimeTooSleep/BiliFairDraw/issues">反馈问题</a>
</p>

![BiliFairDraw 首页，左侧是发起抽奖和查找活动入口，右侧是抽奖机与拿着抽奖券的兔子](docs/home.png)

## 体验一次离线开奖

从 BiliFairDraw 网页的页脚下载「离线验证器」，或按下方命令自行构建。体验示例无需登录 B 站、安装扩展或启动 Cloud。

从源码构建需要 **Node.js 24** 和 **pnpm 10**。在终端执行以下命令。

```sh
git clone https://github.com/ItsTimeTooSleep/BiliFairDraw.git
cd BiliFairDraw
pnpm install --frozen-lockfile
pnpm build
```

1. 解压 `BiliFairDraw-Verifier.zip`。自行构建的压缩包在 `dist/downloads/` 目录下。
2. 断开网络，用浏览器打开 `verify.html`，点击 **体验示例**。
3. 试着查找 UID `800073`，核对它是否排在第 2 名。这份名单有 128 个虚构 UID，使用真实的 FreeTSA 时间戳和 drand quicknet 第 `34982326` 轮签名，抽出 3 名中奖者和 2 名候补。

已有自己的 `proof.json`？直接拖进验证器，或在终端执行 `pnpm verify proof.json`。如果还保留着开奖前的快照，用 `pnpm verify proof.json frozen.json` 一起核对。

## 从参与到开奖

| 阶段 | 主办方 | 观众 |
| --- | --- | --- |
| 公布规则 | 填入动态或 BV 号，设置截止时间、奖项和候补人数，分享活动链接 | 留存带规则哈希的链接，核对条件和变更记录 |
| 核对名单 | 选择服务器自动开奖或手动启动采集，或选择本地插件采集、导入并自行确认 | 查看名单来源，查询 UID，下载快照并用独立记录比对 |
| 等待开奖 | 服务器自动开奖可指定时间，提前锁定轮次。也可在锁定名单后倒计时 | 核对名单哈希与预定轮次，保存快照 |
| 复算结果 | 公布中奖名单，按排名区间发奖 | 导出开奖证明，核对时间戳、随机数签名和每个名次 |

动态支持评论、点赞、转发组合筛选，视频支持评论。两者都可加上关注条件。默认每个 UID 一次机会，也可以让每条有效评论各有一次机会。详见[参与条件和限制](GUIDE.md#组合抽奖条件)。

创建时[选择名单来源](GUIDE.md#选择名单来源)，锁定后不能切换。服务器模式支持访客读取和 B 站扫码登录，服务器直接筛选并锁定名单，主办方不能手动增删记录。本地模式保留插件和文件导入。

勾选关注时默认开奖后核验，也可选择开奖前核验。服务器模式需原帖作者扫码，本地插件使用浏览器的作者账号。开奖后按排名跳过未关注、截止后才关注或重新关注的用户，直至中奖与候补名额填满。截止当秒有效。

> [!IMPORTANT]
> **复算能确认这份名单会产生怎样的结果。** 它无法证明所有符合条件的人都在名单里，也无法证明主办方何时首次公开名单。建议在开奖前保存快照，用自己留存的记录核对。

<details>
<summary><strong>查看示例截图 · 名单冻结与开奖结果</strong></summary>

**名单冻结后**，观众可以在倒计时结束前保存快照。下图中的互动条件按同一 UID 取交集。

![冬日观众回馈活动的倒计时、参与规则与保存快照入口](docs/frozen.png)

**开奖后**，在 128 人示例中输入 UID `800073`，可以核对它的中奖名次和对应评论。

![BiliFairDraw 示例的验证结果与中奖排名](docs/result.png)

</details>

## 如何验证

1. **锁定名单。** 两种模式共用[互动读取](core/interactions.ts)和[筛选规则](core/filters.ts)。证明中每条记录只含 `uid`、`id` 和 `time`。名单确认后自动公开入选用户的昵称、头像、等级和评论原文，保留 30 天。纯互动名单只展示昵称和头像。本地插件不上传登录凭据。扫码登录的会话只在服务器内存中保留，最长一小时。
2. **确定轮次。** FreeTSA 为活动、规则和名单的联合摘要签发时间戳。定时开奖在创建时锁定未来轮次，若该轮到来前未锁定名单，本场停止。其他模式从签发时间起选取达到规则所定等待时长的首个 quicknet 轮次，获取失败时继续等同一轮。[查看时间戳验证](core/timestamp.ts)
3. **重算排名。** 验证器核对信标签名，用规则、名单和随机数计算得分，按约定顺序取中奖与候补。[查看排名算法](core/protocol.ts)

## 开发与部署

| 想做什么 | 从这里开始 |
| --- | --- |
| 本地完成一次抽奖 | [命令行五步流程](GUIDE.md#无需-cloud-的路径)，冻结与取信标时需要联网 |
| 调试扩展 | 将构建出的 `extension/` 加载为未打包的扩展，[配置允许连接的站点](GUIDE.md#安装浏览器扩展) |
| 调试网页 | `pnpm dev` 启动 Vue 网页，`/api` 代理到 `127.0.0.1:8787` |
| 运行测试 | `pnpm test` 运行公开仓库测试。浏览器联调另需 Cloud 服务源码 |
| 部署前端 | [Cloudflare Pages 配置](GUIDE.md#cloudflare-pages-与独立-vps)，需自行提供兼容 API |

本仓库包含网页、浏览器扩展、离线验证器、协议和命令行工具。官方 BiliFairDraw Cloud 的 API、数据库服务与管理台单独维护。

## 贡献与许可

Copyright (c) 2026 BiliFairDraw contributors

本仓库的原创代码面向公众按 [GNU Affero General Public License 第 3 版](LICENSE)（`AGPL-3.0-only`）提供，不附带任何担保。第三方材料保留原有许可，详见[第三方声明](THIRD_PARTY_NOTICES.md)。

与官方 BiliFairDraw Cloud 共享的代码采用[双重授权](LICENSING.md)。公众可以按 AGPLv3 使用这些代码，官方 Cloud 的闭源使用另行授权。**仅 Cloud 共享代码贡献需要签署 [CLA](CLA.md)。** 启用签署工作流后，PR 作者可在 GitHub 勾选签署，同一版本和范围仅签一次。仅修改浏览器采集逻辑、普通网页、文档或测试无需签署。详见[贡献指南](CONTRIBUTING.md)。

网页页脚的 GitHub 链接指向[公开仓库](https://github.com/ItsTimeTooSleep/BiliFairDraw)。扩展和离线验证器压缩包内附有对应版本的源码和许可文件。详见[发布说明](GUIDE.md#发布与许可)。

## 致谢

感谢 [hexie2108/bilibili_dynamic_lottery](https://github.com/hexie2108/bilibili_dynamic_lottery) 的作者和贡献者公开实现。BiliFairDraw 在设计 B 站评论、点赞、转发采集和参与条件筛选时参考了该项目。我们保留了[原项目的版权声明和 MIT 许可全文](THIRD_PARTY_NOTICES.md)。抽奖规则承诺、名单冻结、公共随机数开奖和独立复算的设计见 [BiliFairDraw 抽奖协议](PROTOCOL.md)。
