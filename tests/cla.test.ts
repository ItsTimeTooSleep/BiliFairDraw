import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { reviewScope, sharedPaths } from '../scripts/cla-check.ts'

test('CLA applies only to shared contributions, including moves and scope changes', (t) => {
  const policy = readFileSync(
    new URL('../LICENSING.md', import.meta.url),
    'utf8',
  )
  assert.deepEqual(sharedPaths(policy).sort(), [
    'core/apiErrors.ts',
    'core/collection.ts',
    'core/filters.ts',
    'core/interactions.ts',
    'core/notices.ts',
    'core/profiles.ts',
    'core/protocol.ts',
    'core/timestamp.ts',
    'core/wbi.ts',
    'src/theme.css',
  ])
  assert.throws(() => sharedPaths(''), /LICENSING/)
  const cwd = mkdtempSync(join(tmpdir(), 'bfd-cla-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=BFD Test',
        '-c',
        'user.email=test@example.invalid',
        '-c',
        'commit.gpgSign=false',
        '-c',
        'core.hooksPath=disabled-hooks',
        ...args,
      ],
      { cwd, encoding: 'utf8' },
    ).trim()
  const save = () => {
    git('add', '.')
    git('commit', '-qm', 'fixture')
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q')
  for (const dir of ['src', 'core']) mkdirSync(join(cwd, dir))
  writeFileSync(join(cwd, 'LICENSING.md'), policy)
  writeFileSync(join(cwd, 'core/filters.ts'), 'original')
  const base = save()
  writeFileSync(join(cwd, 'src/capture.ts'), 'public')
  writeFileSync(join(cwd, 'README.md'), 'docs')
  const ordinary = save()
  assert.deepEqual(reviewScope(base, ordinary, cwd).files, [])
  writeFileSync(join(cwd, 'core/filters.ts'), 'changed')
  const mixed = save()
  assert.deepEqual(reviewScope(base, mixed, cwd).files, ['core/filters.ts'])
  renameSync(join(cwd, 'core/filters.ts'), join(cwd, 'core/new.ts'))
  writeFileSync(
    join(cwd, 'LICENSING.md'),
    policy.replace('core/filters.ts', 'core/new.ts'),
  )
  const moved = save()
  assert.deepEqual(reviewScope(mixed, moved, cwd).files, [
    'core/filters.ts',
    'core/new.ts',
  ])
})
