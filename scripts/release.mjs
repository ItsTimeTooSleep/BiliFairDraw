import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'

function sourceArchive() {
  // Only include public build inputs. Never traverse the workspace or follow links.
  const paths = [
    'LICENSE',
    'LICENSING.md',
    'CONTRIBUTING.md',
    'CLA.md',
    'README.md',
    'GUIDE.md',
    'docs/banner.svg',
    'docs/badges.svg',
    'docs/demo.svg',
    'docs/extension.svg',
    'docs/protocol.svg',
    'docs/home.png',
    'docs/frozen.png',
    'docs/result.png',
    'PROTOCOL.md',
    'THIRD_PARTY_NOTICES.md',
    'index.html',
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.json',
    'vite.config.ts',
    'public/ticket.svg',
    'public/_routes.json',
    'public/turnstile.html',
    'functions/api/[[path]].ts',
    'tests/freetsa.b64',
    'tests/quicknet.json',
    'tests/each.json',
    'tests/review.json',
    'tests/timed-review.json',
    'tests/server-review.json',
    'core/demo.json',
  ]
  for (const dir of [
    'docs',
    'public',
    'functions',
    'functions/api',
    'src',
    'core',
    'scripts',
    'tests',
  ]) {
    if (!lstatSync(dir).isDirectory())
      throw Error('Unexpected source directory: ' + dir)
    if (dir === 'docs' || dir === 'public' || dir.startsWith('functions'))
      continue
    for (const file of readdirSync(dir)) {
      if (/^[\w.-]+\.(?:vue|ts|css|m?js)$/.test(file) && !file.startsWith('.'))
        paths.push(dir + '/' + file)
    }
  }
  const files = {}
  for (const path of paths.sort()) {
    if (!lstatSync(path).isFile())
      throw Error('Unexpected source file: ' + path)
    files[path] = readFileSync(path)
  }
  return zipSync(files, { mtime: new Date(2000, 0, 1) })
}

export function releaseFiles(worker, offline) {
  const notices = new Map()
  const reports = [
    readFileSync('dist/licenses.json', 'utf8'),
    ...[worker, offline].map(
      (build) =>
        build.output.find((file) => file.fileName === 'licenses.json').source,
    ),
  ]
  for (const report of reports) {
    for (const { name, version, identifier, text } of JSON.parse(report)) {
      const key = name + '@' + version
      // This prebundled library and its embedded packages have separate notices.
      if (key === 'drand-client@1.4.2') continue
      if (
        !text ||
        !['MIT', 'ISC', 'BSD-3-Clause', 'BSD-2-Clause'].includes(identifier)
      )
        throw Error('Review third-party notices for ' + key)
      notices.set(key, '## ' + key + ' (' + identifier + ')\n\n' + text)
    }
  }
  const licenses = [
    'BiliFairDraw — AGPL-3.0-only\nCopyright (c) 2026 BiliFairDraw contributors',
    'Project source: BiliFairDraw-Source.zip',
    readFileSync('LICENSE', 'utf8'),
    readFileSync('THIRD_PARTY_NOTICES.md', 'utf8'),
    ...notices.values(),
  ]
  return {
    'BiliFairDraw-Source.zip': sourceArchive(),
    'LICENSES.txt': strToU8(licenses.join('\n\n') + '\n'),
  }
}
