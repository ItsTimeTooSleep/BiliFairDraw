import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sharedPaths } from './cla-check.ts'

export const owner = { id: 171561185, login: 'ItsTimeTooSleep' }
const context = 'BiliFairDraw / Cloud CLA'
const start = '<!-- bfd-cloud-cla -->'
const end = '<!-- /bfd-cloud-cla -->'
type User = { id: number; login: string; type: string }
type File = { filename: string; previous_filename?: string }
type Pull = {
  user: User
  state: string
  body: string | null
  head: { sha: string }
  base: { ref: string }
  changed_files: number
  commits: number
}
type Commit = {
  sha: string
  author: User | null
  parents: unknown[]
  commit: { message: string }
}
export type Event = {
  action: string
  sender: User
  repository: { full_name: string; owner: User; default_branch: string }
  number?: number
  pull_request?: Pull
  changes?: { body?: { from: string } }
  issue?: { number: number; pull_request?: unknown }
  comment?: { body: string; user: User; id: number }
}
type Api = <T>(path: string, method?: string, data?: unknown) => Promise<T>
type Store = {
  read(id: number): Promise<boolean>
  save(id: number, record: object): Promise<void>
}

export function policyFor(text: string, list: string) {
  const files = sharedPaths(list).sort()
  const version = /^版本 ([\d.]+)$/m.exec(text)?.[1]
  if (
    !version ||
    !text.includes('@' + owner.login) ||
    !text.includes(String(owner.id))
  )
    throw Error('CLA 版本或被授权方与工作流不一致')
  const digest = createHash('sha256')
    .update(JSON.stringify([owner, text, files]))
    .digest('hex')
  return { files, version, digest, text }
}
type Policy = ReturnType<typeof policyFor>

export function invitation(repo: string, ref: string, policy: Policy) {
  const url = 'https://github.com/' + repo + '/blob/' + ref
  const title = 'BiliFairDraw Cloud CLA ' + policy.version
  const consent =
    '我已阅读并签署 ' +
    title +
    '，确认有权将本人本次及后续清单内贡献授权给 @' +
    owner.login +
    '（' +
    owner.id +
    '）用于官方闭源 Cloud。'
  const line = '- [ ] ' + consent + ' <!-- ' + policy.digest + ' -->'
  const comment = consent + ' ' + policy.digest
  const intro = [
    start,
    '### Cloud 共享代码授权',
    '请先阅读 [' +
      title +
      '](' +
      url +
      '/CLA.md) 和 [共享文件清单](' +
      url +
      '/LICENSING.md)。' +
      '仅本人的共享贡献需要签署。签署动作公开，授权凭据另存于私有仓库。同版同范围只需签一次。',
  ]
  const alternative = [
    '其他共享代码作者请用自己的账号单独回复以下整行以签署。不要填写实名或邮箱。',
    '',
    '```text',
    comment,
    '```',
    end,
  ]
  const block = [...intro, '', line, '', ...alternative].join('\n')
  const replies = [...intro, '', ...alternative].join('\n')
  return { block, replies, line, comment }
}

function consentFor(
  event: Event,
  pull: Pull,
  invite: ReturnType<typeof invitation>,
) {
  if (event.sender.type !== 'User') return
  if (
    event.action === 'created' &&
    event.issue?.pull_request &&
    event.comment?.user.id === event.sender.id &&
    event.comment.body.trim() === invite.comment
  )
    return {
      via: 'comment',
      statement: invite.comment,
      commentId: event.comment.id,
    }
  if (
    event.action !== 'edited' ||
    event.pull_request?.head.sha !== pull.head.sha ||
    event.sender.id !== pull.user.id
  )
    return
  const before = event.changes?.body?.from?.replaceAll('\r\n', '\n')
  const after = event.pull_request.body?.replaceAll('\r\n', '\n')
  if (!before || !after || !before.includes(invite.block)) return
  const signed = invite.line.replace('[ ]', '[x]')
  if (
    after ===
    before.replace(invite.block, invite.block.replace(invite.line, signed))
  )
    return { via: 'checkbox', statement: signed }
}

async function pages<T>(
  count: number,
  fetchPage: (page: number) => Promise<T[]>,
) {
  const results: T[] = []
  for (let page = 1; results.length < count; page++) {
    const items = await fetchPage(page)
    if (!items.length) break
    results.push(...items)
  }
  if (results.length !== count) throw Error('GitHub 返回的记录不完整')
  return results
}

const touched = (files: File[]) =>
  new Set(
    files.flatMap((f) =>
      f.previous_filename ? [f.filename, f.previous_filename] : [f.filename],
    ),
  )

// Attribute only commits touching a shared path that is also present in the final diff.
async function authors(api: Api, path: string, pull: Pull, files: string[]) {
  if (pull.commits > 250 || !pull.commits) throw Error('请人工核对提交范围')
  const commits = await pages(pull.commits, (page) =>
    api<Commit[]>(path + '/commits?per_page=100&page=' + page),
  )
  const users = new Map<number, User>()
  const accounted = new Set<string>()
  for (const entry of commits) {
    const changed = new Set<string>()
    if (commits.length === 1) files.forEach((f) => changed.add(f))
    else {
      for (let page = 1; ; page++) {
        const { files: part } = await api<{ files: File[] }>(
          'commits/' + entry.sha + '?per_page=100&page=' + page,
        )
        for (const file of touched(part)) changed.add(file)
        if (part.length < 100) break
        if (page >= 30) throw Error('单个提交过大，请人工核对')
      }
    }
    const relevant = files.filter((f) => changed.has(f))
    if (!relevant.length) continue
    relevant.forEach((f) => accounted.add(f))
    if (
      !entry.author ||
      entry.author.type !== 'User' ||
      entry.parents.length > 1 ||
      /^co-authored-by\s*:/im.test(entry.commit.message)
    )
      throw Error(
        '共享提交作者不明、含共同作者或合并记录，请按作者拆分提交后重试',
      )
    users.set(entry.author.id, entry.author)
  }
  if (accounted.size !== files.length) throw Error('未找到所有共享改动的作者')
  if (users.has(owner.id) && pull.user.id !== owner.id)
    throw Error('外部 PR 含运营者署名的共享提交，请人工核对来源')
  users.delete(owner.id)
  return [...users.values()]
}

export async function check(
  event: Event,
  api: Api,
  policy: Policy,
  ref: string,
  ledger: () => Promise<Store>,
  run: string,
) {
  const repo = event.repository.full_name
  const number = event.number ?? event.issue?.number
  if (!number || event.repository.owner.id !== owner.id)
    throw Error('仓库或 PR 不匹配')
  const path = 'pulls/' + number
  const pull = await api<Pull>(path)
  if (
    pull.state !== 'open' ||
    pull.base.ref !== event.repository.default_branch
  )
    return
  const sha = pull.head.sha
  const status = (state: string, description: string) =>
    api('statuses/' + sha, 'POST', {
      state,
      context,
      description,
      target_url: run,
    })
  const latest = async () => {
    const current = await api<Pull>(path)
    if (current.head.sha !== sha || current.state !== 'open')
      throw Error('PR 已更新，请重新检查')
    return current
  }
  try {
    if (pull.changed_files > 3000) throw Error('变更量超出 GitHub 文件列表限制')
    const changed = touched(
      await pages(pull.changed_files, (page) =>
        api<File[]>(path + '/files?per_page=100&page=' + page),
      ),
    )
    const files = policy.files.filter((file) => changed.has(file))
    const required = files.length ? await authors(api, path, pull, files) : []
    const missing: User[] = []
    const invite = invitation(repo, ref, policy)
    if (required.length) {
      const store = await ledger()
      const signed = consentFor(event, pull, invite)
      for (const user of required) {
        if (await store.read(user.id)) continue
        if (signed && event.sender.id === user.id) {
          await latest()
          await store.save(user.id, {
            signer: { id: user.id, login: event.sender.login },
            grantee: owner,
            policy,
            repo,
            number,
            sha,
            files,
            ref,
            run,
            consent: signed,
            recordedAt: new Date().toISOString(),
          })
        } else missing.push(user)
      }
    }
    const current = await latest()
    const body = current.body || ''
    const left = body.indexOf(start),
      right = body.indexOf(end)
    if (left !== -1 || right !== -1) {
      if (
        left < 0 ||
        right < left ||
        body.lastIndexOf(start) !== left ||
        body.lastIndexOf(end) !== right
      )
        throw Error('PR 授权区标记不完整')
    }
    const prompt = missing.some((u) => u.id === pull.user.id)
      ? invite.block
      : missing.length
        ? invite.replies
        : ''
    const next =
      left < 0
        ? prompt
          ? body + '\n\n' + prompt
          : body
        : body.slice(0, left) + prompt + body.slice(right + end.length)
    if (next !== body) {
      if (
        left >= 0 &&
        !body
          .slice(left, right)
          .replaceAll('\r\n', '\n')
          .startsWith(start + '\n### Cloud 共享代码授权')
      )
        throw Error('PR 授权区已被编辑，请先移除该区块再重试')
      await api(path, 'PATCH', { body: next })
    }
    if (missing.length) {
      await status(
        'pending',
        (
          '等待共享贡献者签署：' + missing.map((u) => '@' + u.login).join(' ')
        ).slice(0, 135),
      )
    } else
      await status(
        'success',
        required.length ? '共享贡献者已签署 CLA' : '无需签署 CLA',
      )
  } catch (error) {
    await status('error', '无法确认共享贡献授权，请检查工作流日志')
    throw error
  }
}

function github(repo: string, token?: string): Api {
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo))
    throw Error('缺少 GitHub 仓库或授权配置')
  return async (path, method = 'GET', data) => {
    const response = await fetch(
      'https://api.github.com/repos/' + repo + (path ? '/' + path : ''),
      {
        method,
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: data ? JSON.stringify(data) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      },
    )
    if (!response.ok)
      throw Object.assign(
        new Error('GitHub API ' + method + ' ' + response.status),
        { status: response.status },
      )
    return response.json()
  }
}

export async function privateStore(
  api: Api,
  policy: Policy,
  repo: string,
): Promise<Store> {
  const info = await api<{ private: boolean; owner: User; full_name: string }>(
    '',
  )
  if (
    !info.private ||
    info.owner.id !== owner.id ||
    info.full_name.toLowerCase() === repo.toLowerCase()
  )
    throw Error('签署记录必须存入运营者的独立私有仓库')
  const path = (id: number) =>
    'contents/cla/' + repo + '/' + policy.digest + '/' + id + '.json'
  return {
    async read(id) {
      try {
        const result = await api<{ content: string }>(path(id))
        const item = JSON.parse(
          Buffer.from(result.content, 'base64').toString('utf8'),
        )
        if (
          item.signer.id !== id ||
          item.grantee.id !== owner.id ||
          item.policy.digest !== policy.digest ||
          item.policy.text !== policy.text ||
          JSON.stringify(item.policy.files) !== JSON.stringify(policy.files) ||
          item.repo !== repo ||
          !item.consent.statement?.includes(policy.digest)
        )
          throw Error('签署记录不匹配')
        return true
      } catch (err) {
        if ((err as { status?: number }).status === 404) return false
        throw err
      }
    },
    async save(id, record) {
      await api(path(id), 'PUT', {
        message: 'Record Cloud CLA ' + policy.version + ' for GitHub ID ' + id,
        content: Buffer.from(JSON.stringify(record, null, 2)).toString(
          'base64',
        ),
      })
    },
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const env = process.env
  const event: Event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH!, 'utf8'))
  const repo = env.GITHUB_REPOSITORY!
  if (repo !== event.repository.full_name) throw Error('仓库不匹配')
  const policy = policyFor(
    readFileSync('CLA.md', 'utf8'),
    readFileSync('LICENSING.md', 'utf8'),
  )
  const run =
    'https://github.com/' + repo + '/actions/runs/' + env.GITHUB_RUN_ID
  await check(
    event,
    github(repo, env.GITHUB_TOKEN),
    policy,
    env.GITHUB_SHA!,
    () =>
      privateStore(
        github(env.CLA_LEDGER_REPO || '', env.CLA_LEDGER_TOKEN),
        policy,
        repo,
      ),
    run,
  )
}
