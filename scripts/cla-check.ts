import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

export function sharedPaths(document: string) {
  const paths = [...document.matchAll(/^\|\s*`([^`\r\n]+)`\s*\|/gm)].map(
    (m) => m[1],
  )
  if (!paths.length) throw Error('无法读取 LICENSING.md 中的共享文件清单')
  return paths
}

export function reviewScope(base: string, head = 'HEAD', cwd = root) {
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trimEnd()
  const commit = (ref: string) =>
    git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
  const from = commit(base)
  const to = commit(head)
  // Keep old paths in scope if the change also edits the licensing policy.
  const shared = new Set(
    [from, to].flatMap((sha) =>
      sharedPaths(git('show', sha + ':LICENSING.md')),
    ),
  )
  const changed = git(
    'diff',
    '--name-only',
    '--no-renames',
    '-z',
    from + '...' + to,
    '--',
  ).split('\0')
  return { head: to, files: changed.filter((path) => shared.has(path)) }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv.length < 3 || process.argv.length > 4)
    throw Error('用法：pnpm cla:check <目标分支> [贡献分支或提交]')
  const { head, files } = reviewScope(process.argv[2], process.argv[3])
  console.log(head)
  if (files.length) {
    console.log(
      '涉及 Cloud 共享文件，请按 CONTRIBUTING.md 人工核对贡献者及授权。',
    )
    console.log(files.join('\n'))
  } else {
    console.log('未触及清单内的共享文件，无需签署 CLA。')
  }
}
