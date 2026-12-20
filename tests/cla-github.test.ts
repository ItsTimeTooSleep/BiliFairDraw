import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  check,
  invitation,
  owner,
  policyFor,
  privateStore,
  type Event,
} from '../scripts/cla-github.ts'

const read = (name: string) =>
  readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const policy = policyFor(read('CLA.md'), read('LICENSING.md'))
const repo = 'ItsTimeTooSleep/BiliFairDraw'
const ref = 'a'.repeat(40)
const a = { id: 10, login: 'alice', type: 'User' }
const b = { id: 20, login: 'bob', type: 'User' }
const shared = 'core/filters.ts'
const other = 'src/capture.ts'
const invite = invitation(repo, ref, policy)
const publisher = { ...owner, type: 'User' }
function fixture(paths = [shared], authors = [a], author = a) {
  const pull = {
    head: { sha: 'b'.repeat(40) },
    base: { ref: 'main' },
    user: author,
    state: 'open',
    body: 'Implementation notes',
    changed_files: paths.length,
    commits: authors.length,
  }
  const initial: Event = {
    repository: { owner: publisher, full_name: repo, default_branch: 'main' },
    action: 'opened',
    number: 7,
    pull_request: pull,
    sender: author,
  }
  const statuses: string[] = []
  const records = new Map<string, string>()
  const calls: string[] = []
  const result = {
    private: true,
    owner: publisher,
    full_name: 'ItsTimeTooSleep/test-ledger',
  }
  async function archive<T>(
    path: string,
    method = 'GET',
    data?: unknown,
  ): Promise<T> {
    calls.push(path)
    if (!path) return result as T
    if (method === 'PUT') {
      assert(!records.has(path))
      records.set(path, (data as { content: string }).content)
    }
    if (!records.has(path))
      throw Object.assign(Error('missing'), { status: 404 })
    return { content: records.get(path) } as T
  }
  async function api<T>(
    path: string,
    method = 'GET',
    data?: unknown,
  ): Promise<T> {
    if (path === 'pulls/7') {
      if (method === 'PATCH') pull.body = (data as { body: string }).body
      return { ...pull } as T
    }
    if (path.startsWith('pulls/7/files?'))
      return paths.map((filename) => ({ filename })) as T
    if (path.startsWith('pulls/7/commits?'))
      return authors.map((user, i) => ({
        author: user,
        sha: String(i),
        parents: [{}],
        commit: { message: 'change' },
      })) as T
    if (path.startsWith('commits/'))
      return { files: [{ filename: paths[Number(path[8])] }] } as T
    if (path === 'statuses/' + pull.head.sha) {
      statuses.push((data as { state: string }).state)
      return {} as T
    }
    throw Error(path)
  }
  const run = (event: Event = initial, terms = policy) =>
    check(
      event,
      api,
      terms,
      ref,
      () => privateStore(archive, terms, repo),
      'run',
    )
  function click(sender = a): Event {
    const before = pull.body
    pull.body = before.replace('- [ ] 我已阅读', '- [x] 我已阅读')
    return {
      ...initial,
      sender,
      action: 'edited',
      changes: { body: { from: before } },
      pull_request: { ...pull },
    }
  }
  function reply(sender = b, body = invite.comment): Event {
    return {
      ...initial,
      action: 'created',
      sender,
      issue: { number: 7, pull_request: {} },
      pull_request: undefined,
      comment: { user: sender, id: 42, body },
    }
  }
  return { run, click, reply, pull, records, calls, statuses, result }
}

test('ordinary paths and the operator need no signatures or private storage', async () => {
  for (const f of [
    fixture([other, 'README.md', 'tests/capture.test.ts']),
    fixture([shared], [publisher], publisher),
  ]) {
    await f.run()
    assert.deepEqual(f.statuses, ['success'])
    assert.deepEqual(f.calls, [])
    assert.equal(f.pull.body, 'Implementation notes')
  }
})

test('one click binds both GitHub IDs, only shared files and the immutable agreement, then reuses it', async () => {
  const f = fixture([shared, other], [a, b])
  await f.run()
  assert.equal(f.statuses.at(-1), 'pending')
  assert.ok(f.pull.body.includes(invite.line))
  assert.ok(f.pull.body.includes(invite.comment))
  assert.ok(!f.calls.some((x) => x.endsWith('/20.json')))
  await f.run(f.click())
  assert.equal(f.statuses.at(-1), 'success')
  const record = JSON.parse(
    Buffer.from([...f.records.values()][0], 'base64').toString(),
  )
  assert.equal(record.signer.id, a.id)
  assert.equal(record.grantee.id, 171561185)
  assert.equal(record.policy.text, read('CLA.md'))
  assert.deepEqual(record.files, [shared])
  assert.equal(record.consent.via, 'checkbox')
  assert.equal(f.pull.body.trim(), 'Implementation notes')
  f.pull.head.sha = 'c'.repeat(40)
  await f.run()
  assert.equal(f.records.size, 1)
  assert.equal(f.statuses.at(-1), 'success')
  await f.run(
    undefined,
    policyFor(policy.text + '\n补充条款', read('LICENSING.md')),
  )
  assert.equal(f.statuses.at(-1), 'pending')
  assert.notEqual(
    policyFor(
      policy.text,
      read('LICENSING.md').replace('core/filters.ts', 'core/new.ts'),
    ).digest,
    policy.digest,
  )
})

test('no signature for a proxy click, unrelated edit, prechecked box or incorrect comment', async () => {
  const f = fixture()
  f.pull.body = invite.block.replace('[ ]', '[x]')
  await f.run()
  await f.run(f.click(b))
  const edit = f.click()
  edit.pull_request!.body += 'incomplete'
  await f.run(edit)
  await f.run(f.reply(a, invite.comment + '!'))
  await f.run(f.reply(b))
  assert.equal(f.records.size, 0)
  assert.ok(f.statuses.every((x) => x === 'pending'))
})

test('each shared author must consent, including a contributor unable to edit the PR', async () => {
  const f = fixture([shared, 'src/theme.css'], [a, b])
  await f.run()
  await f.run(f.click())
  assert.equal(f.statuses.at(-1), 'pending')
  assert.ok(!f.pull.body.includes(invite.line))
  await f.run(f.reply())
  assert.equal(f.records.size, 2)
  assert.equal(f.statuses.at(-1), 'success')
})

test('public ledger and incomplete diffs cannot pass', async () => {
  const f = fixture()
  f.result.private = false
  await assert.rejects(f.run(), /私有仓库/)
  assert.equal(f.records.size, 0)
  f.pull.changed_files = 3001
  await assert.rejects(f.run(), /文件列表/)
  assert.deepEqual(f.statuses, ['error', 'error'])
})

test('a non-shared PR author cannot sign for the shared author', async () => {
  const f = fixture([other, shared], [a, b])
  await f.run()
  assert.ok(!f.pull.body.includes(invite.line))
  await f.run(f.reply(a))
  assert.equal(f.records.size, 0)
  await f.run(f.reply(b))
  assert.equal(f.statuses.at(-1), 'success')
  assert.equal(f.records.size, 1)
})

test('a shared change cannot use the source repo as a ledger or reuse a damaged record', async () => {
  const f = fixture()
  f.result.full_name = repo
  await assert.rejects(f.run(), /私有仓库/)
  f.result.full_name = 'ItsTimeTooSleep/test-ledger'
  await f.run()
  await f.run(f.click())
  const [path, data] = [...f.records.entries()][0]
  const record = JSON.parse(Buffer.from(data, 'base64').toString())
  record.policy.files = []
  f.records.set(path, Buffer.from(JSON.stringify(record)).toString('base64'))
  await assert.rejects(f.run(), /签署记录不匹配/)
  assert.equal(f.statuses.at(-1), 'error')
})
