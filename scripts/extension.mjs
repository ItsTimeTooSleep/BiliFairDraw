import {
  cpSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
} from 'node:fs'
import { build } from 'vite'
import { zipSync } from 'fflate'
import { releaseFiles } from './release.mjs'
const origin = new URL(process.env.BFD_ORIGIN || 'http://127.0.0.1:8787').origin
if (!origin.startsWith('https://') && !origin.startsWith('http://127.0.0.1:'))
  throw Error('Use HTTPS or loopback')
const allowed =
  origin === 'http://127.0.0.1:8787'
    ? [
        origin,
        'http://localhost:8787',
        'http://127.0.0.1:5173',
        'http://localhost:5173',
      ]
    : [origin]
mkdirSync('extension', { recursive: true })
for (const file of ['assets', 'index.html', 'ticket.svg'])
  cpSync('dist/' + file, 'extension/' + file, { recursive: true })
for (const name of readdirSync('extension/assets'))
  if (
    /^[\w.-]+-[\w-]{8}\.(js|css)$/.test(name) &&
    !readdirSync('dist/assets').includes(name)
  )
    unlinkSync('extension/assets/' + name)
writeFileSync(
  'extension/manifest.json',
  JSON.stringify(
    {
      manifest_version: 3,
      name: 'BiliFairDraw',
      version: '0.2.2',
      description:
        'Collect Bilibili comments and interactions locally and independently verify draw results.',
      options_ui: { page: 'index.html', open_in_tab: true },
      action: { default_title: 'BiliFairDraw' },
      background: { service_worker: 'background.js' },
      content_scripts: [
        {
          matches: [
            ...new Set(
              allowed.map((v) => {
                const u = new URL(v)
                return u.protocol + '//' + u.hostname + '/*'
              }),
            ),
          ],
          js: ['bridge.js'],
          run_at: 'document_start',
        },
      ],
      host_permissions: [
        'https://api.bilibili.com/*',
        'https://api.drand.sh/*',
        'https://api2.drand.sh/*',
        origin + '/*',
      ],
    },
    null,
    2,
  ),
)
const [worker] = await build({
  configFile: false,
  define: { CLOUD: JSON.stringify(origin), ALLOWED: JSON.stringify(allowed) },
  build: {
    target: 'es2022',
    outDir: 'extension',
    license: { fileName: 'licenses.json' },
    write: false,
    emptyOutDir: false,
    copyPublicDir: false,
    lib: {
      entry: 'src/worker.ts',
      formats: ['iife'],
      name: 'BfdCollector',
      fileName: () => 'background.js',
    },
  },
})
const background = worker.output.find(
  (file) => file.fileName === 'background.js',
)
writeFileSync('extension/background.js', background.code)
writeFileSync(
  'extension/bridge.js',
  'const ALLOWED=' +
    JSON.stringify(allowed) +
    ';\n' +
    readFileSync('scripts/bridge.js', 'utf8'),
)
writeFileSync('extension/cloud.json', JSON.stringify({ origin }))
const files = [
  'manifest.json',
  'bridge.js',
  'background.js',
  'cloud.json',
  'index.html',
  'ticket.svg',
  ...readdirSync('dist/assets').map((x) => 'assets/' + x),
]
// The web and extension split routes, but the downloadable verifier must
// resolve every import without making network or file-system requests.
const offline = await build({
  mode: 'offline',
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
function embedded(file) {
  const asset = offline.output.find(
    (o) => o.fileName === file.replace(/^\//, ''),
  )
  if (!asset) throw new Error('Missing offline asset ' + file)
  return asset.type === 'chunk' ? asset.code : String(asset.source)
}
let html = embedded('index.html')
html = html
  .replace(/<link rel="icon"[^>]+>/, '')
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/,
    (_, file) => '<style>' + embedded(file) + '</style>',
  )
  .replace(
    /<script type="module"[^>]+src="([^"]+)"><\/script>/,
    (_, file) =>
      '<script type="module">' +
      embedded(file).replaceAll('</script', '<\\/script') +
      '</script>',
  )
if (/<script[^>]+src=|<link[^>]+href=/.test(html))
  throw new Error('Offline verifier contains external assets')
mkdirSync('dist/downloads', { recursive: true })
const extras = releaseFiles(worker, offline)
unlinkSync('dist/licenses.json')
for (const [name, bytes] of Object.entries(extras)) {
  writeFileSync('dist/' + name, bytes)
  writeFileSync('extension/' + name, bytes)
}
writeFileSync(
  'dist/BiliFairDraw.zip',
  zipSync({
    ...Object.fromEntries(
      files.map((name) => [name, readFileSync('extension/' + name)]),
    ),
    ...extras,
  }),
)
writeFileSync(
  'dist/downloads/BiliFairDraw-Verifier.zip',
  zipSync({ 'verify.html': new TextEncoder().encode(html), ...extras }),
)
