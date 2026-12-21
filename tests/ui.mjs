import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  mkdirSync,
  cpSync,
  writeFileSync,
  readFileSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { service } from '../../BiliFairDraw-Cloud/service.ts'
import { notices, drawURL } from '../core/notices.ts'
import { now, atRound, verify, register } from '../core/protocol.ts'
import { timedRules, reviewList } from './review-fixture.ts'
import { simulatedBili, serverRules } from './server-fixture.ts'
import serverProof from './server-review.json' with { type: 'json' }
import signed from './timed-review.json' with { type: 'json' }
import { example } from '../core/example.ts'
import { randomBytes } from 'node:crypto'
const root = process.cwd(),
  work = resolve('work')
mkdirSync(work, { recursive: true })
process.chdir('../BiliFairDraw-Cloud')
const { rules: fixtureRules, cutoff } = await import('./draw-fixture.ts')
const timestamp = readFileSync(join(root, 'tests/freetsa.b64'), 'utf8')
let clock = cutoff - 86400
const pass = randomBytes(20).toString('hex')
const { app } = service(
  ':memory:',
  pass,
  () => clock,
  undefined,
  '',
  async () => timestamp,
  simulatedBili().send,
)
const url = await app.listen({ host: '127.0.0.1', port: 0 })
let reviewClock = signed.at
const { app: plain, tick: rank } = service(
  ':memory:',
  pass,
  () => reviewClock,
  async () => signed.beacon,
  '',
  async () => signed.timestamp,
)
const plainURL = await plain.listen({ host: '127.0.0.1', port: 0 })
const errs = []
let browser, profile
try {
  for (const path of ['/', '/api/log', '/admin/'])
    assert.equal((await fetch(url + path)).status, 200)
  const html = { headers: { Accept: 'text/html' } }
  const index = await (await fetch(url)).text()
  for (const path of [
    '/create',
    '/guide?step=4&role=guest',
    '/draws',
    '/draw/' + 'b'.repeat(64),
    '/manage/' + 'c'.repeat(64),
  ])
    assert.equal(await (await fetch(url + path, html)).text(), index, path)
  for (const path of [
    '/api/unknown',
    '/assets/missing.js',
    '/admin/missing',
    '/downloads/missing',
    '/downloads/verify.html',
    '/verify.html',
  ])
    assert.equal((await fetch(url + path, html)).status, 404, path)
  const verifierUrl = url + '/downloads/BiliFairDraw-Verifier.zip'
  const verifier = unzipSync(
    new Uint8Array(await (await fetch(verifierUrl)).arrayBuffer()),
  )
  const releaseFiles = ['LICENSES.txt', 'BiliFairDraw-Source.zip']
  assert.deepEqual(
    Object.keys(verifier).sort(),
    ['verify.html', ...releaseFiles].sort(),
  )
  for (const name of releaseFiles) {
    const response = await fetch(url + '/' + name)
    assert.equal(response.status, 200)
    assert.deepEqual(
      new Uint8Array(await response.arrayBuffer()),
      verifier[name],
    )
    writeFileSync(join(work, name), verifier[name])
  }
  const licenses = new TextDecoder().decode(verifier['LICENSES.txt'])
  for (const text of [
    'AGPL-3.0-only',
    'hexie2108',
    'Cole Bemis',
    'drand-client',
    'Fair Oaks Labs',
    'Peculiar Ventures',
  ])
    assert.ok(licenses.includes(text), text)
  const source = unzipSync(verifier['BiliFairDraw-Source.zip'])
  for (const file of [
    'LICENSE',
    'CLA.md',
    'LICENSING.md',
    'CONTRIBUTING.md',
    'scripts/cla-check.ts',
    'scripts/release.mjs',
    'src/capture.ts',
    'core/protocol.ts',
    'core/demo.json',
    'GUIDE.md',
    'docs/banner.svg',
    'pnpm-lock.yaml',
  ])
    assert.deepEqual(Buffer.from(source[file]), readFileSync(join(root, file)))
  const verifierFile = join(work, 'verify.html')
  writeFileSync(verifierFile, verifier['verify.html'])
  assert.equal((await fetch(plainURL)).status, 200)
  const packed = unzipSync(
    new Uint8Array(
      await (await fetch(url + '/BiliFairDraw.zip')).arrayBuffer(),
    ),
  )
  assert.ok(packed['background.js'] && packed['bridge.js'])
  for (const name of releaseFiles)
    assert.deepEqual(packed[name], verifier[name])
  const ext = join(work, 'extension')
  cpSync(join(root, 'extension'), ext, { recursive: true })
  const cloud = JSON.parse(readFileSync(join(ext, 'cloud.json'), 'utf8'))
  const manifest = join(ext, 'manifest.json')
  writeFileSync(
    manifest,
    readFileSync(manifest, 'utf8').replace(cloud.origin, url),
  )
  writeFileSync(join(ext, 'cloud.json'), JSON.stringify({ origin: url }))
  for (const file of ['bridge.js', 'background.js']) {
    const path = join(ext, file)
    const workerFixture =
      file === 'background.js'
        ? readFileSync(join(root, 'tests/bili-fixture.js'), 'utf8') + '\n;'
        : ''
    writeFileSync(
      path,
      workerFixture + readFileSync(path, 'utf8').replaceAll(cloud.origin, url),
    )
  }
  profile = mkdtempSync(join(work, 'profile-'))
  browser = await chromium.launchPersistentContext(profile, {
    headless: true,
    channel: 'chromium',
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'no-preference',
  })
  const page = browser.pages()[0]
  // Keep copied announcements in the isolated test page.
  await page.addInitScript(() => {
    let value = ''
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(text) {
          value = text
        },
        async readText() {
          return value
        },
      },
    })
  })
  await page.route('https://i0.hdslb.com/bfs/face/test.jpg', (route) =>
    route.fulfill({
      path: join(root, 'public/ticket.svg'),
      contentType: 'image/svg+xml',
    }),
  )
  const worker =
    browser.serviceWorkers()[0] ||
    (await browser.waitForEvent('serviceworker', { timeout: 8000 }))
  page.on('pageerror', (e) => {
    console.error(e)
    errs.push(e.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.warn(r.status(), r.url())
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.warn(msg.text().slice(0, 180))
  })
  page.setDefaultTimeout(8000)
  const snap = async (name) => {
    await page.screenshot({
      path: join(work, name + '.png'),
      fullPage: true,
      animations: 'disabled',
    })
  }
  const see = async (text) =>
    page
      .getByText(text, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor()
  async function checkVerificationTip() {
    const trigger = page.locator('.result .tip-trigger')
    const tip = page.getByRole('tooltip')
    await trigger.hover()
    await tip
      .filter({ hasText: '本机已验证签名、名单哈希和中奖排名' })
      .waitFor()
    await page.mouse.move(0, 0)
    await tip.waitFor({ state: 'hidden' })
    await trigger.focus()
    await tip.waitFor()
    await page.keyboard.press('Escape')
    await tip.waitFor({ state: 'hidden' })
  }
  const fit = async () =>
    (await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    )) || errs.push('Overflow ' + page.url() + ' ' + page.viewportSize().width)
  // Render the README artwork from the distributed source archive, without a network request.
  const art = await browser.newPage()
  const graphics = [
    ...new TextDecoder()
      .decode(source['README.md'])
      .matchAll(/src="(docs\/[a-z]+\.svg)"/g),
  ]
  assert.ok(graphics.length)
  await art.setContent(
    '<main style="width:900px;text-align:center">' +
      graphics
        .map(
          ([, file], i) =>
            '<img src="data:image/svg+xml;base64,' +
            Buffer.from(source[file]).toString('base64') +
            '" style="max-width:calc(100% - 12px);margin:6px">' +
            (i < 2 ? '<br>' : ''),
        )
        .join('') +
      '</main>',
  )
  await art
    .locator('img')
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
  await art.locator('main').screenshot({ path: join(work, 'readme.png') })
  await art.close()
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.goto(plainURL)
  await page.getByText('安装浏览器扩展').first().click()
  await see('下载扩展 ZIP')
  {
    const active = register(fixtureRules, clock)
    const drawn = await example()
    const closing = register(
      { ...fixtureRules, source: '91919191920', cutoff: clock },
      clock,
    )
    const rows = [
      { id: active.id },
      {
        id: drawn.id,
        rules: drawn.rules,
        rulesHash: drawn.rulesHash,
        done: true,
        size: 100,
      },
      {
        size: 10,
        rules: {
          ...fixtureRules,
          source: 'BV1eAtYzqEnK',
          collection: 'server',
        },
      },
      { size: 10, reviewing: true },
      { rules: { ...fixtureRules, changes: [{ after: cutoff }] } },
      { rules: { ...fixtureRules, cutoff: clock - 1 } },
      { rules: { ...fixtureRules, filters: { start: clock + 1 } } },
    ].map((row, i) => ({
      rules: fixtureRules,
      rulesHash: active.rulesHash,
      id: String(i).repeat(64),
      ...row,
    }))
    await page.route(plainURL + '/api/events', (route) =>
      route.fulfill({ json: rows }),
    )
    for (const event of [active, drawn, closing]) {
      await page.route(
        plainURL + '/api/events/' + event.id + '/status',
        (route) =>
          route.fulfill({
            json: {
              version: [event.rulesHash, event.round, !!event.result, 0].join(
                '.',
              ),
            },
          }),
      )
      await page.route(plainURL + '/api/events/' + event.id, (route) =>
        route.fulfill({ json: event }),
      )
    }
    const colors = (el) => [
      getComputedStyle(el).color,
      getComputedStyle(el).backgroundColor,
    ]
    for (const mobile of [false, true]) {
      await page.goto(plainURL + '/draws')
      await page.locator('.event .tag').first().waitFor()
      if (mobile) {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.locator('.language').press('Enter')
        await page.getByTitle('Toggle dark mode').click()
        await page.setViewportSize({ width: 320, height: 900 })
      }
      const tags = page.locator('.event .tag')
      assert.deepEqual(
        await tags.allTextContents(),
        mobile
          ? [
              'Open',
              'Drawn',
              'Frozen',
              'Checking follows',
              'Confirmation delayed',
              'Awaiting list',
              'Upcoming',
            ]
          : [
              '进行中',
              '已开奖',
              '已冻结',
              '待核验关注',
              '确认已延期',
              '待提交',
              '未开始',
            ],
      )
      const rowsOnPage = page.locator('.event')
      const row = rowsOnPage.first()
      const post = row.locator('.entry-link')
      assert.equal(
        await post.getAttribute('href'),
        'https://t.bilibili.com/' + fixtureRules.source,
      )
      assert.equal(await post.getAttribute('target'), '_blank')
      assert.equal(
        await rowsOnPage.nth(2).locator('.entry-link').getAttribute('href'),
        'https://www.bilibili.com/video/BV1eAtYzqEnK',
      )
      assert.doesNotMatch(
        (await rowsOnPage.allInnerTexts()).join(' '),
        /主办方提交|服务器采集|Host submission|Server collection/,
      )
      assert.match(
        await row.innerText(),
        mobile ? /1 winner/ : /帆布包 · 抽取 1 人/,
      )
      assert.match(await row.innerText(), mobile ? /Entries close/ : /参与截止/)
      // The page itself slides in. Measure only the row's hover response.
      await page
        .locator('main > .enter')
        .evaluate((el) =>
          Promise.all(
            el.getAnimations().map((animation) => animation.finished),
          ),
        )
      const beforeHover = await row.boundingBox()
      await post.hover()
      assert.deepEqual(await row.boundingBox(), beforeHover)
      assert.equal(
        await row.evaluate((el) => getComputedStyle(el).transform),
        'none',
      )
      await row.locator('.event-title').focus()
      await page.keyboard.press('Tab')
      assert.ok(await post.evaluate((el) => el === document.activeElement))
      await page.mouse.move(0, 0)
      await post.blur()
      await snap(mobile ? 'statuses-mobile-dark' : 'statuses')
      await fit()
      const palette = await Promise.all(
        (await tags.all()).map((tag) => tag.evaluate(colors)),
      )
      for (const [i, event] of [active, drawn, closing].entries()) {
        if (event === active) {
          await row.locator('.event-title').click()
          await page.waitForURL(drawURL(event, plainURL))
        } else await page.goto(drawURL(event, plainURL))
        await page.locator('.participants h2 + .origin-note').waitFor()
        assert.equal(await page.locator('.origin-note').count(), 1)
        if (event === active) {
          const origin = page.locator('.origin-note')
          const explanation = mobile
            ? /The host collects or imports/
            : /由主办方在本机采集或导入/
          assert.doesNotMatch(await origin.innerText(), explanation)
          const info = origin.getByRole('button', {
            name: mobile ? 'About the list source' : '名单来源说明',
          })
          if (mobile) await info.click()
          else await info.focus()
          const tip = page.getByRole('tooltip').filter({ hasText: explanation })
          await tip.waitFor()
          await fit()
          await page.keyboard.press('Escape')
          await tip.waitFor({ state: 'hidden' })
        }
        const badge = page.locator('.headline .tag')
        if (event === closing) {
          assert.equal(await badge.innerText(), mobile ? 'Closing' : '正在截止')
          palette.push(await badge.evaluate(colors))
        } else assert.deepEqual(await badge.evaluate(colors), palette[i])
      }
      for (const channel of [0, 1])
        assert.equal(new Set(palette.map((pair) => pair[channel])).size, 8)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }
  await page.goto(url)
  await see('扩展已连接')
  await see('给名单留个指纹')
  assert.equal(await page.locator('header .tools button').count(), 2)
  assert.equal(
    await page
      .locator('button.machine, .machine button, .machine[role="button"]')
      .count(),
    0,
  )
  assert.equal(await page.locator('a[href^="/verify"], .board').count(), 0)
  assert.equal(await page.locator('nav a').count(), 4)
  const repository = 'https://github.com/ItsTimeTooSleep/BiliFairDraw'
  const sourceLink = page.locator('.hero').getByRole('link', { name: /GitHub/ })
  const footerLink = page
    .locator('footer')
    .getByRole('link', { name: 'GitHub' })
  for (const link of [sourceLink, footerLink]) {
    assert.equal(await link.getAttribute('href'), repository)
    assert.equal(await link.getAttribute('target'), '_blank')
    assert.match(await link.getAttribute('rel'), /\bnoopener\b/)
  }
  assert.equal(
    await page.locator('a[href$="BiliFairDraw-Source.zip"]').count(),
    0,
  )
  assert.equal(await sourceLink.innerText(), 'GitHub 开源')
  await page.locator('.language').focus()
  await page.keyboard.press('Tab')
  assert.ok(await sourceLink.evaluate((el) => el.matches(':focus-visible')))
  assert.equal(
    await page.locator('footer a[download]').getAttribute('href'),
    verifierUrl,
  )
  const scenes = page.locator('.story article')
  assert.equal(await scenes.count(), 4)
  assert.equal(
    await page
      .locator('.shell')
      .evaluate((el) => getComputedStyle(el).backgroundImage),
    'none',
  )
  // Wait for the resized SVG layers to paint before taking a screenshot.
  const painted = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(true)),
          ),
        ),
    )
  const scrollChapter = async (i) => {
    const scene = scenes.nth(i)
    await scene.evaluate((el) =>
      el.scrollIntoView({ block: 'start', behavior: 'instant' }),
    )
    await scene.locator('.proof-art.play').waitFor()
    await painted()
    if (i > 0) {
      const previous = await scenes.nth(i - 1).boundingBox()
      assert.ok(previous.y + previous.height <= 1)
    }
  }
  const shot = (name) =>
    page.screenshot({
      path: join(work, name + '.png'),
      animations: 'disabled',
    })
  const fields = ['listHash', 'digest', 'round', 'seed']
  await page.locator('.language').click()
  await page.getByRole('link', { name: 'Source on GitHub' }).waitFor()
  const logo = page.locator('header .logo')
  const logoBox = await logo.boundingBox()
  await logo.hover({ position: { x: 58, y: 16 } })
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.logo .word')].every(
      (el) =>
        getComputedStyle(el).color === 'rgba(0, 0, 0, 0)' &&
        getComputedStyle(el).backgroundClip === 'text',
    ),
  )
  const glow = () =>
    logo
      .locator('.word')
      .last()
      .evaluate((el) => getComputedStyle(el).backgroundImage)
  const prefix = logo.locator('.prefix')
  const prefixGlow = await prefix.evaluate(
    (el) => getComputedStyle(el).backgroundImage,
  )
  assert.ok(
    prefixGlow.includes(
      await logo.evaluate((el) => getComputedStyle(el).color),
    ),
  )
  await logo.screenshot({ path: join(work, 'logo-prefix.png') })
  const firstGlow = await glow()
  assert.match(firstGlow, /radial-gradient/)
  await logo.hover({ position: { x: 130, y: 16 } })
  assert.notEqual(await glow(), firstGlow)
  assert.deepEqual(await logo.boundingBox(), logoBox)
  await logo.screenshot({ path: join(work, 'logo-hover.png') })
  const promise = page.locator('.promise')
  assert.equal((await promise.innerText()).trim(), 'anyone can verify')
  assert.match(
    await promise
      .locator('.word')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    /wave/,
  )
  await promise.hover()
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.promise .word')].every((el) => {
      const style = getComputedStyle(el)
      return (
        style.backgroundClip === 'text' &&
        style.backgroundImage.includes('gradient') &&
        style.color === 'rgba(0, 0, 0, 0)'
      )
    }),
  )
  await shot('promise-en')
  const highlight = () =>
    promise
      .locator('.word')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage)
  const firstColor = await highlight()
  await promise.hover({ position: { x: 26, y: 18 } })
  assert.notEqual(await highlight(), firstColor)
  assert.equal(
    await promise
      .locator('.rays')
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  const fairness = page.locator('dialog.fairness')
  const openFairness = async () => {
    await page.locator('footer button[aria-haspopup="dialog"]').click()
    await fairness.waitFor()
    assert.equal(await fairness.locator('dt').count(), 6)
    assert.ok(
      await fairness
        .locator('.detail-body')
        .evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollTop === 0,
        ),
    )
  }
  await openFairness()
  await shot('fairness-en')
  await page.keyboard.press('Escape')
  await fairness.waitFor({ state: 'hidden' })
  await page.evaluate(() => scrollTo(0, 0))
  await painted()
  assert.ok(
    await page.locator('.machine').evaluate(
      (el) =>
        el.classList.contains('play') &&
        !el
          .querySelector('.knob')
          .getAnimations()
          .some((a) => a.playState === 'running'),
    ),
  )
  const find = page.locator('.choices .secondary')
  const normal = await find.boundingBox()
  await find.hover()
  const hovered = await find.boundingBox()
  assert.equal(hovered.width, normal.width)
  assert.equal(hovered.height, normal.height)
  await page.locator('.language').click()
  await promise.hover()
  await shot('promise-zh')
  await page.mouse.move(0, 0)
  for (const w of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width: w, height: w < 500 ? 844 : 900 })
    await page.evaluate(() => scrollTo(0, 0))
    await painted()
    await shot('home-' + w)
    await fit()
    if (w === 1440 || w === 390) await snap('landing-' + w)
    const geometry = await scenes.evaluateAll((items) =>
      items.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          x: r.left,
          right: document.documentElement.clientWidth - r.right,
          y: r.top,
          height: r.height,
        }
      }),
    )
    for (const [i, box] of geometry.entries()) {
      assert.ok(
        box.x >= 0 && Math.abs(box.x - box.right) < 2,
        JSON.stringify({ w, i, box }),
      )
      assert.ok(box.height >= page.viewportSize().height - 1)
      if (i) assert.ok(box.y >= geometry[i - 1].y + geometry[i - 1].height - 1)
      await scrollChapter(i)
      if (w === 1440) {
        const [flashEnd, actionEnd] = await scenes
          .nth(i)
          .evaluate((scene, index) => {
            function end(selector) {
              const style = getComputedStyle(
                [...scene.querySelectorAll(selector)].at(-1),
              )
              return (
                parseFloat(style.animationDelay) +
                parseFloat(style.animationDuration) *
                  parseFloat(style.animationIterationCount)
              )
            }
            return [
              end('.glint'),
              end(
                ['.scan-light', '.stamp', '.number .reel', '.seal .checkmark'][
                  index
                ],
              ),
            ]
          }, i)
        assert.ok(flashEnd <= actionEnd + 0.001)
      }
      assert.equal(await page.locator('.story article:visible').count(), 4)
      if (w === 1440 || w === 390) {
        await shot('proof-' + w + '-' + i)
        await scenes.nth(i).getByText('查看技术细节').click()
        await see(fields[i] + ' =')
        const dialog = page.locator('.proof-details')
        const close = dialog.getByRole('button', { name: '关闭' })
        assert.ok(
          await close.evaluate((el) => {
            const panel = el.closest('dialog')
            return (
              el.offsetTop <= 20 &&
              panel.clientWidth - el.offsetLeft - el.offsetWidth <= 20
            )
          }),
        )
        if (w === 390) await close.click()
        else await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'hidden' })
      }
    }
    await fit()
    if (w === 1440 || w === 320) {
      await openFairness()
      await shot('fairness-' + w)
      await fairness
        .locator('.detail-body')
        .evaluate((el) => (el.scrollTop = el.scrollHeight))
      await shot('fairness-end-' + w)
      await fairness.locator('.close-detail').click()
      await fairness.waitFor({ state: 'hidden' })
    }
  }
  // The actual header node and its geometry must survive client-side navigation.
  const bar = await page.locator('.bar').elementHandle()
  assert.ok(!page.url().includes('#'))
  assert.equal(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .some((r) => r.name.includes('/assets/timestamp-')),
    ),
    false,
  )
  const geometry = () =>
    bar.evaluate((el) => {
      const box = el.getBoundingClientRect()
      return [
        el.isConnected,
        box.x,
        box.width,
        box.height,
        getComputedStyle(el.parentElement).backgroundColor,
        getComputedStyle(el.querySelector('.logo span')).backgroundColor,
      ]
    })
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const baseline = await geometry()
    for (const path of ['/draws', '/create', '/guide', '/']) {
      await page.locator('nav a[href="' + path + '"]').click()
      await page.waitForURL(url + path)
      await page.locator('nav a.active[href="' + path + '"]').waitFor()
      assert.deepEqual(await geometry(), baseline, path)
      await fit()
      if (path !== '/' && [1440, 390].includes(width))
        await shot('nav-' + path.slice(1) + '-' + width)
    }
  }
  const trail = page.locator('section.trail')
  const guide = page.locator('.guide')
  assert.equal(await trail.locator('li a').count(), 6)
  assert.equal(await trail.locator('li a .guide-art').count(), 6)
  assert.equal(await trail.locator('li button').count(), 0)
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await trail.scrollIntoViewIfNeeded()
    await trail.locator('ol.play').waitFor()
    await fit()
    if (width === 1440) {
      for (const effect of ['pencil', 'lens']) {
        const part = trail.locator('.' + effect)
        await part.locator('xpath=ancestor::a').hover()
        assert.notEqual(
          await part.evaluate((el) => getComputedStyle(el).animationName),
          'none',
        )
      }
      await page.mouse.move(0, 0)
    }
    await trail.screenshot({
      path: join(work, 'trail-' + width + '.png'),
      animations: 'disabled',
    })
  }
  for (const step of [1, 2, 3, 5, 6, 4]) {
    await trail
      .locator('li a .guide-art')
      .nth(step - 1)
      .click()
    await page.waitForURL(url + '/guide?step=' + step)
    await guide
      .locator('.index li')
      .nth(step - 1)
      .locator('[aria-current=step]')
      .waitFor()
    if (step !== 4) await page.goBack()
  }
  await see('更新原帖的置顶评论')
  await guide.locator('.roles a').last().press('Enter')
  await page.waitForURL(url + '/guide?step=4&role=guest')
  await page.reload()
  await see('开奖前保存快照')
  assert.equal(await guide.locator('[aria-current=step]').count(), 1)
  const pauseLock = await page.addStyleTag({
    content: '.guide .shackle { animation-play-state: paused !important }',
  })
  await guide.locator('.turn a').first().press('Enter')
  await see('看清锁定的是哪一份名单')
  const lockArt = guide.locator('.guide-art')
  const shackle = lockArt.locator('.shackle')
  const clearance = () =>
    shackle.evaluate((el) => {
      const path = el.querySelector('path')
      const body = el.nextElementSibling
      const lift = new DOMMatrix(getComputedStyle(el).transform).m42
      const y = body.y.baseVal.value - lift
      return [102, 171].map((x) => path.isPointInFill(new DOMPoint(x, y)))
    })
  assert.deepEqual(await clearance(), [true, false])
  await lockArt.screenshot({ path: join(work, 'lock-open.png') })
  await shackle.evaluate((el) => el.getAnimations()[0].finish())
  assert.deepEqual(await clearance(), [true, true])
  await lockArt.screenshot({ path: join(work, 'lock-closed.png') })
  await pauseLock.evaluate((el) => el.remove())
  await guide.locator('.turn a').last().press('Enter')
  await see('开奖前保存快照')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('guide-guest')
  await page.setViewportSize({ width: 1440, height: 900 })
  await guide.locator('.roles a').first().click()
  await see('更新原帖的置顶评论')
  await snap('guide-host')
  await guide.locator('.index a').nth(4).click()
  await page.waitForFunction(
    () =>
      document
        .querySelector('.guide .mini-machine')
        ?.getAnimations({ subtree: true }).length === 7,
  )
  const machine = guide.locator('.mini-machine')
  const poses = []
  for (const ms of [0, 300, 800, 1350, 2000, 2950]) {
    poses.push(
      await machine.evaluate((el, ms) => {
        for (const track of el.getAnimations({ subtree: true })) {
          track.pause()
          track.currentTime = ms + track.effect.getTiming().delay
        }
        return [...el.querySelectorAll('.mini-ball, .arm')].map(
          (part) => getComputedStyle(part).transform,
        )
      }, ms),
    )
    await guide
      .locator('.guide-art')
      .screenshot({ path: join(work, 'guide-machine-' + ms + '.png') })
  }
  assert.equal(poses[0].length, 5)
  assert.notEqual(poses[0][4], poses[1][4])
  assert.notEqual(poses[0][2], poses[1][2])
  assert.notEqual(poses[0][1], poses[2][1])
  assert.notDeepEqual(poses[0], poses.at(-1))
  assert.equal(await guide.locator('.heading button, .heading a').count(), 0)
  await machine.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((track) => track.finish()),
  )
  await guide.locator('.guide-art').hover()
  await guide.locator('.guide-art').click()
  assert.equal(
    await machine.evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  await guide.locator('.index a').first().click()
  await see('发到原帖评论区并置顶')
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 900 })
  for (let role = 0; role < 2; role++) {
    await guide.locator('.roles a').nth(role).click()
    for (let i = 0; i < 6; i++) {
      await guide.locator('.index a').nth(i).click()
      await guide
        .locator('.index li')
        .nth(i)
        .locator('[aria-current=step]')
        .waitFor()
      await see('Step ' + (i + 1))
      await fit()
      assert.equal(
        await guide.evaluate(
          (el) => el.getAnimations({ subtree: true }).length,
        ),
        0,
      )
    }
    assert.equal(
      await guide.locator('a[download]').getAttribute('href'),
      verifierUrl,
    )
    assert.equal(
      await guide.locator('.turn a').last().getAttribute('href'),
      role ? '/draws' : '/create',
    )
  }
  await snap('guide-dark-en')
  await page.locator('.logo').click()
  await sourceLink.waitFor()
  await fit()
  await shot('home-dark-en-320')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await scrollChapter(2)
  await shot('proof-en-320')
  await fit()
  await openFairness()
  await shot('fairness-dark-320')
  assert.equal(
    await fairness.locator('a[download]').getAttribute('href'),
    verifierUrl,
  )
  await page.keyboard.press('Escape')
  await fairness.waitFor({ state: 'hidden' })
  await page.locator('.language').click()
  await page.getByTitle('切换明暗模式').click()
  await page.locator('.choices .secondary').click()
  await see('暂无匹配的活动')
  await page.locator('.logo').click()
  await page.locator('.discover').click()
  for (let i = 0; i < 4; i++) {
    await page.waitForFunction(
      (index) =>
        Math.abs(
          document.querySelectorAll('.scene')[index].getBoundingClientRect()
            .top,
        ) < 1,
      i,
    )
    if (i < 3) await scenes.nth(i).locator('.down').click()
  }
  const downloadVerifier = page.waitForEvent('download')
  await scenes.last().locator('a[download]').click()
  assert.equal((await downloadVerifier).url(), verifierUrl)
  await page.evaluate(() => scrollTo(0, 0))
  await see('扩展已连接')
  await page.locator('.choices a.primary').click()
  await see('活动设置')
  for (const w of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width: w, height: w < 500 ? 844 : 900 })
    await snap('create-' + w)
    await fit()
  }
  assert.equal(await page.locator('.palette').count(), 0)
  await page.evaluate(() => {
    localStorage.tone = 'pink'
  })
  await page.getByTitle('切换明暗模式').click()
  await page.locator('.language').click()
  await page.reload()
  await see('Draw details')
  await see('The default wait is only 15 seconds')
  await fit()
  await page.setViewportSize({ width: 1200, height: 920 })
  await snap('english')
  await page.locator('.filters .toggle').click()
  // Let the entry rules finish expanding before scrolling to the listbox.
  await page.locator('.filters > .fold.expanded').evaluate(async (fold) => {
    await Promise.all(
      fold.getAnimations().map((animation) => animation.finished),
    )
  })
  const commentScope = page.getByRole('combobox', { name: 'Comment scope' })
  await commentScope.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await commentScope.click()
  await see('Comments and replies')
  await shot('rules-menu-dark')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Choose Entries open' }).click()
  const darkPicker = page.getByRole('dialog', { name: 'Entries open' })
  // Observe the actual wheel handler and wait until its strip settles before
  // checking the next movement or dragging the center input.
  const rollTime = async (field, delta, expected) => {
    await field.hover()
    await field.evaluate((input) => {
      const wheel = input.closest('.wheel')
      delete input.dataset.roll
      wheel.addEventListener(
        'wheel',
        () => {
          const [animation] = wheel.querySelector('.track').getAnimations()
          if (!animation) {
            input.dataset.roll = 'none'
            return
          }
          const [start, end] = animation.effect.getKeyframes()
          const y = (frame) => new DOMMatrixReadOnly(frame.transform).m42
          const direction = y(start) > y(end) ? 'up' : 'down'
          animation.finished.then(() => {
            input.dataset.roll = direction
          })
        },
        { once: true },
      )
    })
    await page.mouse.wheel(0, delta)
    await page.waitForFunction(() =>
      document.querySelector('.layer:popover-open input[data-roll]'),
    )
    assert.equal(await field.getAttribute('data-roll'), expected)
    await field.evaluate((input) => delete input.dataset.roll)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await rollTime(darkPicker.getByLabel('Hours'), -100, 'none')
  assert.equal(await darkPicker.getByLabel('Hours').inputValue(), '23')
  await darkPicker.locator('.month-picker').click()
  assert.equal(
    await darkPicker
      .locator('.month-menu')
      .evaluate((el) => el.getAnimations().length),
    0,
  )
  await shot('calendar-months-dark')
  await darkPicker.screenshot({
    path: join(work, 'picker-dark.png'),
    animations: 'disabled',
  })
  await page.keyboard.press('Escape')
  await darkPicker.locator('.month-menu').waitFor({ state: 'hidden' })
  await darkPicker.locator('.days[aria-hidden=false]').waitFor()
  await darkPicker.getByRole('button', { name: 'Next month' }).click()
  assert.equal(
    await darkPicker
      .locator('.days[aria-hidden=false]')
      .evaluate((el) => el.getAnimations().length),
    0,
  )
  await darkPicker.getByRole('button', { name: 'Close', exact: true }).click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.filters .toggle').click()
  await page.locator('.language').click()
  await page.getByTitle('切换明暗模式').click()
  assert.equal(
    await page
      .locator('main .primary')
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(255, 119, 112)',
  )
  await page.getByPlaceholder(/粘贴/).fill('https://t.bilibili.com/91919191919')
  await page.getByPlaceholder(/例如/).fill('冬日观众回馈')
  await page.getByPlaceholder(/输入奖品/).fill('帆布包')
  const quickDraw = page.getByRole('radio', { name: '快速开奖' })
  const noticeDraw = page.getByRole('radio', { name: '公示后开奖' })
  const waitMinutes = page.getByLabel('等待分钟数')
  const waitSeconds = page.getByLabel('等待秒数')
  assert.ok(await quickDraw.isChecked())
  assert.equal(
    await page
      .locator('.advice a[href="/guide?step=4"]')
      .getAttribute('target'),
    '_blank',
  )
  await see('快速开奖 · 15 秒')
  await see('确认名单后只等 15 秒')
  async function checkFold(open, close, selector) {
    const field = page.locator(selector)
    await field.evaluate((el) => {
      el.addEventListener('transitionrun', (event) => {
        if (
          event.propertyName === 'grid-template-rows' &&
          event.target.matches('.field-fold')
        )
          el.dataset.fold = event.target.classList.contains(
            'field-fold-leave-active',
          )
            ? 'closing'
            : 'opening'
      })
    })
    await open.press('Enter')
    await page
      .locator(
        selector +
          '[data-fold="opening"] .field-fold:not(.field-fold-enter-active)',
      )
      .waitFor()
    await close.press('Enter')
    await page
      .locator(selector + '[data-fold="closing"]:not(:has(.field-fold))')
      .waitFor()
    await open.click()
  }
  await checkFold(
    page.getByRole('button', { name: '自定义时长' }),
    page.getByRole('button', { name: '收起设置' }),
    '.timing',
  )
  await see('不公示也能正常开奖')
  await waitSeconds.fill('14')
  await page.getByText('下一步').click()
  await see('等待时长须在 15 秒')
  await waitSeconds.fill('45')
  await quickDraw.press('ArrowRight')
  assert.ok(await noticeDraw.isChecked())
  assert.equal(await waitMinutes.inputValue(), '10')
  await waitMinutes.fill('12')
  await waitSeconds.fill('15')
  await see('公示后开奖 · 12 分钟 15 秒')
  await noticeDraw.press('ArrowLeft')
  assert.equal(await waitSeconds.inputValue(), '45')
  await quickDraw.press('ArrowRight')
  assert.equal(await waitMinutes.inputValue(), '12')
  await noticeDraw.blur()
  await page
    .locator('.timing')
    .screenshot({ path: join(work, 'draw-timing.png'), animations: 'disabled' })
  await page.getByRole('button', { name: '恢复默认', exact: true }).click()
  await see('公示后开奖 · 10 分钟')
  const closeNow = page.getByRole('button', { name: '现在截止' })
  await page.getByRole('button', { name: '本地插件', exact: true }).click()
  assert.equal(await page.locator('#reserves').inputValue(), '0')
  await page.getByLabel('候补名额说明').hover()
  await see('所有奖品共用一份候补名单')
  await page.keyboard.press('Escape')
  assert.equal(await closeNow.getAttribute('aria-pressed'), 'true')
  const customTime = page
    .getByLabel('参与截止时间', { exact: true })
    .and(page.locator('input'))
  await checkFold(
    page.getByRole('button', { name: '指定时间' }),
    closeNow,
    '.closing:not(.collection-choice)',
  )
  const slider = () =>
    page
      .locator('.closing:not(.collection-choice) .closing-options')
      .evaluate((el) => getComputedStyle(el, '::before').transitionDuration)
  assert.notEqual(await slider(), '0s')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await slider(), '0s')
  assert.equal(
    await page
      .locator('.closing .field-fold')
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    '0s',
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByRole('button', { name: '选择参与截止时间' }).click()
  const calendar = page.getByRole('dialog', { name: '参与截止时间' })
  const hours = calendar.getByLabel('小时')
  const minutes = calendar.getByLabel('分钟')
  const jumpToNow = calendar.getByRole('button', { name: '现在', exact: true })
  assert.ok((await customTime.inputValue()).endsWith(' 24:00'))
  assert.equal(await hours.inputValue(), '24')
  assert.equal(await minutes.inputValue(), '00')
  assert.ok(await minutes.isDisabled())
  for (const name of ['关闭', '确定']) {
    const icon = calendar.getByRole('button', { name, exact: true })
    assert.equal(await icon.locator('svg').count(), 1)
    assert.equal((await icon.innerText()).trim(), '')
  }
  await shot('calendar-end-of-day')
  await rollTime(hours, -100, 'down')
  assert.equal(await hours.inputValue(), '23')
  await rollTime(hours, 100, 'up')
  assert.equal(await hours.inputValue(), '24')
  await calendar.evaluate((el) => {
    el.addEventListener('transitionrun', (event) => {
      if (
        event.target.matches('.month-menu') &&
        event.propertyName === 'transform'
      )
        el.dataset.animated = 'true'
    })
  })
  await calendar.locator('.month-picker').click()
  await page
    .locator('.layer:popover-open [role="dialog"][data-animated="true"]')
    .waitFor()
  await calendar.getByRole('button', { name: '2028', exact: true }).click()
  await shot('calendar-months')
  const box = await calendar.boundingBox()
  await page.mouse.click(box.x + box.width + 4, box.y + 15)
  assert.ok(await calendar.locator('.months').isVisible())
  await calendar.getByRole('button', { name: '2月', exact: true }).click()
  await calendar.getByRole('button', { name: '2028-02-29' }).click()
  await calendar.getByRole('button', { name: '确定' }).click()
  assert.equal(await customTime.inputValue(), '2028-02-29 24:00')
  await page.getByRole('button', { name: '选择参与截止时间' }).click()
  await calendar.locator('.month-picker').click()
  await calendar.getByRole('button', { name: '2027', exact: true }).click()
  await calendar.getByRole('button', { name: '2月', exact: true }).click()
  assert.equal(
    await calendar
      .locator('.days [aria-pressed=true]')
      .getAttribute('aria-label'),
    '2027-02-28',
  )
  await jumpToNow.click()
  assert.equal(await jumpToNow.count(), 0)
  const originalMinute = Number(await minutes.inputValue())
  const minuteAfter = (delta) =>
    String((originalMinute + delta) % 60).padStart(2, '0')
  await rollTime(minutes, -100, 'down')
  await rollTime(minutes, 100, 'up')
  assert.equal(await jumpToNow.count(), 0)
  await rollTime(minutes, 100, 'up')
  await jumpToNow.waitFor()
  assert.equal(await minutes.inputValue(), minuteAfter(1))
  const p = await minutes.boundingBox()
  await page.mouse.move(p.x + 15, p.y + 15)
  await page.mouse.down()
  await page.mouse.move(p.x + 15, p.y - 45, { steps: 10 })
  await page.mouse.up()
  assert.equal(await minutes.inputValue(), minuteAfter(3))
  // Blank space inside the footer used to transfer focus to the main page.
  for (const [width, height] of [
    [768, 380],
    [640, 320],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => {
      const panel = document.querySelector('.layer:popover-open [role=dialog]')
      if (!panel) return false
      const bounds = panel.getBoundingClientRect()
      return (
        bounds.top >= 0 &&
        bounds.bottom <= innerHeight &&
        bounds.left >= 0 &&
        bounds.right <= innerWidth &&
        panel.scrollHeight <= panel.clientHeight &&
        panel.scrollWidth <= panel.clientWidth
      )
    })
    const cancel = await calendar.locator('.cancel').boundingBox()
    const apply = await calendar.locator('.apply').boundingBox()
    const panel = await calendar.boundingBox()
    await minutes.focus()
    const gap = (cancel.x + cancel.width + apply.x) / 2
    for (const [x, y] of [
      [gap, apply.y + apply.height / 2],
      [apply.x + 8, apply.y + apply.height + 5],
      [cancel.x + 8, cancel.y - 5],
      [panel.x + panel.width - 3, panel.y + panel.height - 3],
      [panel.x + panel.width - 3, panel.y + panel.height + 3],
    ]) {
      await page.mouse.click(x, y)
      assert.ok(await calendar.isVisible())
      assert.equal(await minutes.inputValue(), minuteAfter(3))
    }
    await shot('calendar-compact-' + width)
  }
  await page.setViewportSize({ width: 1200, height: 920 })
  await page.mouse.click(6, 6)
  await calendar.waitFor({ state: 'hidden' })
  assert.equal(await customTime.inputValue(), '2028-02-29 24:00')
  await page.getByRole('button', { name: '选择参与截止时间' }).click()
  await jumpToNow.click()
  await calendar.getByRole('button', { name: '关闭', exact: true }).click()
  assert.equal(await customTime.inputValue(), '2028-02-29 24:00')
  await page.getByRole('button', { name: '选择参与截止时间' }).click()
  await calendar.evaluate((el) => {
    el.addEventListener('transitionrun', (e) => {
      if (
        !e.target.matches('.days[aria-hidden=false]') ||
        e.propertyName !== 'transform'
      )
        return
      const x = new DOMMatrixReadOnly(getComputedStyle(e.target).transform).m41
      el.dataset.direction = String(Math.sign(x))
    })
  })
  for (const [name, direction] of [
    ['下个月', '1'],
    ['上个月', '-1'],
  ]) {
    await calendar.getByRole('button', { name }).click()
    await page.waitForFunction(
      (d) =>
        document.querySelector('.layer:popover-open [role=dialog]')?.dataset
          .direction === d,
      direction,
    )
    await calendar
      .locator('.days[aria-hidden=true]')
      .waitFor({ state: 'detached' })
  }
  await calendar.getByLabel('小时').fill('09')
  await calendar.getByLabel('分钟').fill('16')
  await calendar.getByLabel('分钟').press('ArrowUp')
  await page.mouse.move(6, 6)
  await shot('closing-calendar')
  await calendar.screenshot({
    path: join(work, 'picker.png'),
    animations: 'disabled',
  })
  await calendar.getByRole('button', { name: '确定' }).click()
  assert.ok((await customTime.inputValue()).endsWith('09:17'))
  const localInput = (seconds) =>
    page.evaluate((value) => {
      const date = new Date(value * 1000)
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    }, seconds)
  await customTime.fill('2026-02-30 12:34')
  await page.getByText('下一步').click()
  await see('请输入有效的截止时间')
  await customTime.fill(await localInput(clock - 3600))
  // Sample the actual transitions without relying on frame rate or timers.
  await page.locator('.steps').evaluate(async (steps) => {
    const line = steps.querySelector('i')
    const review = line.nextElementSibling
    const circle = review.querySelector('span')
    const colors = () =>
      [
        getComputedStyle(review).color,
        getComputedStyle(circle).color,
        getComputedStyle(circle).backgroundColor,
        getComputedStyle(circle).borderColor,
      ].join('|')
    const before = colors()
    document.querySelector('.wizard form').requestSubmit()
    await Promise.resolve()
    const transitions = steps.getAnimations({ subtree: true })
    const fill = transitions.find((a) => a.transitionProperty === 'transform')
    const duration = fill.effect.getTiming().duration
    // An invisible interpolated shadow can serialize differently from "none".
    const halo = transitions.find((a) => a.transitionProperty === 'box-shadow')
    if (!halo || halo.effect.getTiming().delay < duration)
      throw Error('Review halo starts before the connector finishes')
    for (const a of transitions) a.currentTime = duration * 0.9
    if (colors() !== before)
      throw Error('Review lit early: ' + before + ' -> ' + colors())
    for (const a of transitions) a.finish()
    if (colors() === before) throw Error('Review never lit')
  })
  await see('确认并锁定规则')
  const lockRules = page.getByText('锁定规则并创建抽奖')
  await page.locator('form [type=checkbox]').check()
  for (const [error, message] of [
    ['invalid', '请重启本地抽奖服务'],
    ['filtersStart', '评论开始时间晚于实际截止时间'],
  ]) {
    await page.route(
      url + '/api/events',
      (route) => route.fulfill({ status: 400, json: { error } }),
      { times: 1 },
    )
    await lockRules.press('Enter')
    await see(message)
    assert.ok(await lockRules.isEnabled())
  }
  await page.getByRole('button', { name: '返回修改' }).click()
  await customTime.fill(await localInput(cutoff))
  await page.reload()
  assert.equal(
    await customTime.inputValue(),
    (await localInput(cutoff)).replace('T', ' '),
  )
  await page.locator('.filters .toggle').click()
  assert.equal(await page.locator('.trust').count(), 0)
  await page.getByLabel('点赞', { exact: true }).check()
  await page.getByLabel('转发', { exact: true }).check()
  await page.getByLabel('关注作者', { exact: true }).check()
  const timing = page.getByRole('combobox', { name: '关注核验方式' })
  assert.match(await timing.innerText(), /开奖后核验/)
  await see('不公开具体关注时间')
  await timing.click()
  await page.getByRole('option', { name: '开奖前核验' }).click()
  await page.getByLabel('评论', { exact: true }).uncheck()
  assert.equal(
    await page
      .locator('.filters fieldset')
      .evaluate(
        (el) =>
          el.disabled &&
          Array.from(el.querySelectorAll('input,button')).every((field) =>
            field.matches(':disabled'),
          ),
      ),
    true,
  )
  await page.waitForFunction(
    () =>
      document.querySelector('.settings .fold').getBoundingClientRect()
        .height === 0,
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await fit()
  await snap('interactions-only')
  await page.getByLabel('评论', { exact: true }).check()
  const scope = page.getByRole('combobox', { name: '评论范围' })
  await page.locator('.settings .fold.expanded').evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  })
  await scope.scrollIntoViewIfNeeded()
  await scope.click()
  await page.getByRole('option', { name: '一级评论和楼中楼' }).waitFor()
  await shot('rules-menu-mobile')
  await page.getByRole('option', { name: '一级评论和楼中楼' }).click()
  await page.getByRole('button', { name: '选择参与开始时间' }).click()
  await page.getByRole('dialog', { name: '参与开始时间' }).waitFor()
  await shot('rules-calendar-mobile')
  await page.keyboard.press('Escape')
  await fit()
  await page.setViewportSize({ width: 1200, height: 920 })
  await page.getByPlaceholder('输入关键词').fill('抽奖')
  const level = page.getByRole('combobox', { name: '最低用户等级' })
  await level.click()
  for (let i = 0; i < 3; i++) await level.press('ArrowDown')
  await level.press('Enter')
  assert.equal(await level.innerText(), 'LV3')
  const start = page.getByRole('textbox', { name: '参与开始时间' })
  await start.fill(await localInput(cutoff + 3600))
  await page.getByPlaceholder('输入排除词').fill('抽')
  await page.getByLabel(/评论最少字数/).fill('10')
  await page.getByLabel(/评论最多字数/).fill('5')
  const excluded = page.getByPlaceholder('多个 UID 用逗号分隔')
  await excluded.fill('70,abc')
  await page.locator('.filters .toggle').click()
  await page.getByText('下一步').click()
  await see('评论开始时间不能晚于参与截止时间')
  await see('必含关键词中包含了排除词')
  await see('最多字数不能小于最少字数')
  await see('第 2 个 UID 无效')
  assert.ok(await start.evaluate((el) => el === document.activeElement))
  await snap('rules-errors')
  await page.getByLabel(/评论最少字数/).fill('')
  await see('请填写 0 至 90,000 的整数')
  await excluded.fill(Array.from({ length: 101 }, (_, i) => i + 1).join(','))
  await see('最多排除 100 个 UID，请移除 1 个')
  await page.getByRole('button', { name: '清除参与开始时间' }).click()
  await page.getByPlaceholder('输入排除词').fill('')
  await page.getByLabel(/评论最少字数/).fill('0')
  await page.getByLabel(/评论最多字数/).fill('0')
  await page.getByLabel('仅限大会员').check()
  await page.getByPlaceholder('多个 UID 用逗号分隔').fill('70，71')
  assert.equal(await page.locator('.filters .field-error').count(), 0)
  await snap('rules')
  await page.locator('.filters .toggle').click()
  await page
    .locator('.filters .settings')
    .evaluate((el) =>
      el.parentElement.parentElement.getAnimations().forEach((a) => a.finish()),
    )
  await page.getByText('下一步').click()
  await see('发表评论或楼中楼回复')
  await page.getByText('返回修改').click()
  await page.locator('.filters .toggle').click()
  assert.equal(await page.getByLabel('转发', { exact: true }).isChecked(), true)
  await page.getByText('下一步').click()
  await see('确认并锁定规则')
  await page.locator('form [type=checkbox]').check()
  await page.getByText('锁定规则并创建抽奖').click()
  await see('预览参与名单')
  const moreActions = page.getByRole('button', { name: '更多操作' })
  const share = page.getByRole('button', { name: '分享活动', exact: true })
  const pinComment = page.getByRole('button', { name: '置顶公示', exact: true })
  const manual = page.getByRole('button', { name: '手动导入名单', exact: true })
  const checkActionsPosition = async () => {
    const menu = await page.locator('#draw-actions:popover-open').boundingBox()
    const trigger = await page
      .locator('[popovertarget="draw-actions"]')
      .boundingBox()
    assert.ok(Math.abs(menu.x + menu.width - trigger.x - trigger.width) < 2)
    assert.ok(
      menu.y >= trigger.y + trigger.height &&
        menu.y < trigger.y + trigger.height + 12,
    )
  }
  const openActions = async () => {
    await moreActions.click()
    await page.locator('#draw-actions:popover-open').waitFor()
    await checkActionsPosition()
  }
  const escapeDialog = async () => {
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({ state: 'hidden' })
  }
  assert.equal(
    await page
      .locator('dialog[open], .meta details[open], :popover-open')
      .count(),
    0,
  )
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await fit()
    await snap('manage-' + width)
  }
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await see('Preview participants')
  await page.getByRole('button', { name: 'More actions' }).press('Enter')
  await see('Postpone confirmation')
  await checkActionsPosition()
  await fit()
  await snap('manage-menu-dark')
  await page.keyboard.press('Escape')
  await page
    .getByRole('button', { name: 'Import records manually' })
    .press('Enter')
  await see('Additional JSON fields required')
  await fit()
  await escapeDialog()
  await page.getByTitle('Toggle dark mode').click()
  await page.locator('.language').click()
  await page.setViewportSize({ width: 1200, height: 900 })
  await openActions()
  await snap('manage-menu')
  await page.keyboard.press('Escape')
  await share.press('Enter')
  await see('复制分享文案')
  await see('这是本机链接')
  await snap('announcement')
  assert.equal(await page.getByText('原帖抽奖公告').count(), 0)
  assert.equal(await page.getByText('名单提交截止').count(), 0)
  assert.equal(await page.getByText('复制活动链接').count(), 0)
  assert.equal(
    (await page.locator('.announcements pre').textContent()).split('\n').length,
    2,
  )
  assert.equal(await page.getByText('复制置顶评论').count(), 0)
  await escapeDialog()
  assert.ok(await share.evaluate((button) => document.activeElement === button))
  await page.locator('.meta summary').first().click()
  await see('发表评论或楼中楼回复')
  await page.locator('.meta summary').first().click()
  const draw = await (await fetch(url + '/api/events')).json()
  const { instance, ...original } = draw[0].rules
  assert.match(instance, /^[0-9a-f]{32}$/)
  assert.deepEqual(original, fixtureRules)
  const verification = page.locator('dialog.author-dialog[open]')
  const authorTrigger = page.locator('.author-trigger')
  await authorTrigger.press('Enter')
  await verification.waitFor()
  await verification.screenshot({
    path: join(work, 'publication-zh.png'),
    animations: 'disabled',
  })
  await verification.getByRole('button', { name: '另发动态' }).click()
  await verification.getByRole('textbox').fill('not a URL')
  await verification.getByRole('button', { name: '验证公示' }).click()
  await see('请粘贴原作者发布的公告动态链接')
  await escapeDialog()
  assert.ok(await authorTrigger.evaluate((el) => document.activeElement === el))
  await page.setViewportSize({ width: 320, height: 760 })
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await authorTrigger.click()
  await verification
    .getByRole('textbox', { name: 'Announcement URL' })
    .waitFor()
  await fit()
  await page.screenshot({
    path: join(work, 'publication-en-mobile.png'),
    animations: 'disabled',
  })
  await verification.getByRole('button', { name: 'Original post' }).click()
  await escapeDialog()
  await page.getByTitle('Toggle dark mode').click()
  await page.locator('.language').click()
  await page.setViewportSize({ width: 1200, height: 900 })
  await authorTrigger.click()
  await verification.getByRole('button', { name: '验证公示' }).click()
  await see('暂时无法读取公示')
  await page.route(
    url + '/api/events/' + draw[0].id + '/publication',
    (route) =>
      route.fulfill({
        json: {
          publication: {
            author: '42',
            kind: 'source',
            url: 'https://t.bilibili.com/' + fixtureRules.source,
            rulesHash: draw[0].rulesHash,
            observed: clock,
          },
        },
      }),
  )
  await verification.getByRole('button', { name: '验证公示' }).click()
  await see('原作者已公示')
  await escapeDialog()
  assert.equal(
    await page.locator('.author-proof').getAttribute('href'),
    'https://t.bilibili.com/' + fixtureRules.source,
  )
  assert.equal(draw[0].round, 0)
  assert.equal(draw[0].rules.filters.level, 3)
  assert.equal(draw[0].rules.filters.vip, true)
  assert.deepEqual(draw[0].rules.filters.exclude, ['70', '71'])
  assert.equal(await page.locator('.notice-check').count(), 0)
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('观众0')
  await see('名单已保存在此浏览器')
  const vipBadges = page.locator('.records .level + .vip')
  assert.deepEqual(await vipBadges.allTextContents(), ['大会员', '大会员'])
  await page.reload()
  await see('观众0')
  assert.deepEqual(await vipBadges.allTextContents(), ['大会员', '大会员'])
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  assert.deepEqual(await vipBadges.allTextContents(), ['VIP', 'VIP'])
  await fit()
  await snap('host-vip-dark')
  await page.getByTitle('Toggle dark mode').click()
  await page.locator('.language').click()
  await see('123456789012345678')
  await see('入选 2')
  const comment = page.locator('.records button.excerpt').first()
  const bubble = page.getByRole('tooltip')
  await comment.hover()
  await bubble.waitFor()
  assert.equal(await bubble.textContent(), await comment.textContent())
  await page.keyboard.press('Escape')
  await bubble.waitFor({ state: 'hidden' })
  await comment.focus()
  await bubble.waitFor()
  const heights = await comment.evaluate(async (button) => {
    const text = button.querySelector('span')
    const height = () => text.getBoundingClientRect().height
    const samples = [height()]
    for (let i = 0; i < 2; i++) {
      button.click()
      await Promise.resolve()
      const [animation] = text.getAnimations()
      animation.pause()
      animation.currentTime = animation.effect.getTiming().duration / 2
      samples.push(height())
      animation.finish()
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
      samples.push(height())
    }
    return samples
  })
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2])
  assert.ok(heights[2] > heights[3] && heights[3] > heights[4])
  assert.equal(heights[0], heights[4])
  await bubble.waitFor({ state: 'hidden' })
  await page.locator('.records .excerpt').last().hover()
  assert.equal(await bubble.count(), 0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await comment.press('Enter')
  assert.equal(await comment.getAttribute('aria-expanded'), 'true')
  assert.equal(
    await comment.evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  await comment.press('Space')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByLabel('名单提交说明').hover()
  await see('截止前可以预览')
  await page.mouse.move(0, 0)
  await page.getByRole('tooltip').waitFor({ state: 'hidden' })
  await page.getByLabel('时间说明').focus()
  await page.getByRole('tooltip').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('tooltip').waitFor({ state: 'hidden' })
  await page
    .getByRole('textbox', { name: '搜索 UID' })
    .fill('999999999999999999')
  await see('没有匹配记录')
  await page.getByRole('textbox', { name: '搜索 UID' }).clear()
  await see('观众20')
  for (const width of [1440, 820, 390, 320, 1200]) {
    await page.setViewportSize({ width, height: 900 })
    await fit()
    await snap('host-' + width)
  }
  await snap('host')
  await page.clock.setFixedTime(new Date((cutoff + 1) * 1000))
  await page.reload()
  await see('这是截止前的预览')
  assert.equal(await page.locator('.participants .confirm').count(), 0)
  await page.clock.setFixedTime(new Date(clock * 1000))
  // The archived TSA response is bound to a legacy ID. Keep the new draw and
  // also exercise a second, independently owned draw on the very same source.
  const legacyKey = randomBytes(32).toString('hex')
  const legacy = await app.inject({
    method: 'POST',
    url: '/api/events',
    headers: { authorization: 'Bearer ' + legacyKey },
    payload: fixtureRules,
  })
  assert.equal(legacy.statusCode, 201)
  assert.notEqual(legacy.json().id, draw[0].id)
  draw[0] = legacy.json()
  await page.evaluate(
    ([id, key]) => localStorage.setItem('owner.' + id, key),
    [draw[0].id, legacyKey],
  )
  clock = 1797749746
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.goto(url + '/manage/' + draw[0].id)
  await see('查看同一原帖的其他抽奖')
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('名单已保存在此浏览器')
  await see('自动公开入选用户的昵称、头像、等级和评论原文，保留 30 天')
  assert.equal(await page.locator('.confirm input[type=checkbox]').count(), 1)
  await page.locator('.confirm input[required]').check()
  await page.reload()
  await see('观众0')
  assert.equal(await page.locator('.confirm input:checked').count(), 0)
  assert.equal(await vipBadges.count(), 2)
  await see('123456789012345678')
  await see('入选 2')
  await see('这些资料不写入开奖证明')
  await page.locator('.language').click()
  await see('public for 30 days from list confirmation')
  await fit()
  await page.locator('.language').click()
  await page.locator('.confirm input[required]').press('Space')
  const freezeRequest = page.waitForRequest(
    url + '/api/events/' + draw[0].id + '/freeze',
  )
  await page.getByText('确认名单并开始开奖').click()
  const { profiles: publishedProfiles } = (await freezeRequest).postDataJSON()
  assert.equal(publishedProfiles.length, 2)
  assert.deepEqual(
    publishedProfiles.map(({ name, level }) => [name, level]),
    [
      ['观众0', 5],
      ['观众20', 5],
    ],
  )
  assert.ok(publishedProfiles.every((p) => p.avatar && p.text.includes('抽奖')))
  assert.ok(publishedProfiles.every((profile) => !('vip' in profile)))
  await page.getByRole('button', { name: '保存快照' }).waitFor()
  await see('本地插件（主办方声明）')
  assert.equal(
    await page.evaluate(async (id) => {
      const db = await new Promise((resolve) => {
        const request = indexedDB.open('BiliFairDraw')
        request.onsuccess = () => resolve(request.result)
      })
      const count = db
        .transaction('participants')
        .objectStore('participants')
        .count(id)
      db.close()
      return new Promise((resolve) => {
        count.onsuccess = () => resolve(count.result)
      })
    }, draw[0].id),
    0,
  )
  await page.locator('.witness-actions button').click()
  await page.locator('dialog.announcements[open]').waitFor()
  await escapeDialog()
  await pinComment.click()
  await see('复制置顶评论')
  const frozen = await (await fetch(url + '/api/events/' + draw[0].id)).json()
  const notes = notices(frozen, url)
  assert.deepEqual(await page.locator('.announcements pre').allTextContents(), [
    notes.comment,
  ])
  await see('FreeTSA 时间戳已验证')
  await see('不发布也会自动开奖')
  await escapeDialog()
  assert.equal(await page.getByRole('timer').innerText(), '10:02')
  const searchProfile = page.getByRole('textbox', { name: /搜索 UID/ })
  await searchProfile.fill('观众20')
  await see('观众20')
  assert.equal(await page.locator('.records .vip').count(), 0)
  assert.equal(await page.locator('.records .person').count(), 1)
  assert.equal(
    await page.locator('.records img').first().getAttribute('loading'),
    'lazy',
  )
  await searchProfile.fill('抽奖')
  await see('观众0')
  assert.equal(await page.locator('.records .person').count(), 2)
  await searchProfile.clear()
  await see('观众0')
  assert.ok(!JSON.stringify(frozen).includes('观众0'))
  await snap('frozen')
  await page.clock.setFixedTime(new Date((clock + 60) * 1000))
  await see('09:02')
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.setViewportSize({ width: 320, height: 820 })
  await fit()
  await snap('countdown-mobile')
  await page.setViewportSize({ width: 1200, height: 920 })
  assert.equal(await page.locator('.notice-check').count(), 0)
  assert.equal(frozen.snapshot.entries.length, 2)
  assert.equal(frozen.snapshot.entries[0].text, undefined)
  await openActions()
  assert.equal(
    await page.locator('#draw-actions').getByText('追加奖品').count(),
    0,
  )
  await page.getByText('查看观众页').click()
  await page.locator('.evidence > summary').waitFor()
  assert.equal(await page.getByText('独立比对评论记录').isVisible(), false)
  assert.equal(await page.locator('.notice-check').count(), 0)
  assert.equal(await page.locator('.announcements').count(), 0)
  await shot('readme-frozen')
  await snap('public')
  await page.locator('.evidence > summary').click()
  await page.getByText('独立比对评论记录').click()
  await page.getByText('重新读取评论', { exact: true }).click()
  await see('记录一致')
  assert.equal(
    await page.locator('details[open] .row b').first().innerText(),
    '2',
  )
  await openActions()
  await page.getByText('返回管理页').click()
  await pinComment.click()
  await see('复制置顶评论')
  await escapeDialog()
  assert.equal(await page.getByRole('button', { name: '取消抽奖' }).count(), 0)
  await page.getByRole('button', { name: '发布异常情况说明' }).click()
  await page.locator('.draw-action input').fill('发货将延迟三天')
  await page.getByRole('button', { name: '确认发布' }).click()
  await see('主办方异常情况说明')
  await page.goto(drawURL(frozen, url))
  await page.waitForURL(drawURL(frozen, url))
  await page.reload()
  await page.locator('nav a.active[href="/draws"]').waitFor()
  assert.equal(page.url(), drawURL(frozen, url))
  await page.getByRole('button', { name: '保存快照' }).waitFor()
  await see('发货将延迟三天')
  assert.equal(await page.locator('.notice-check').count(), 0)
  await page.goto(url + '/draw/' + frozen.id + '#' + 'a'.repeat(64))
  await see('服务返回的数据与本地承诺不符')
  await page.locator('nav a[href="/draws"]').click()
  await see('冬日观众回馈')
  await page.locator('.event .mine').nth(1).waitFor()
  await snap('directory')
  await page.locator('nav a[href="/create"]').click()
  await see('活动设置')
  await page.goBack()
  await page.locator('.event .mine').nth(1).waitFor()
  await page.waitForURL(url + '/draws')
  await page.goForward()
  await see('活动设置')
  const proof = await example()
  await page.route(url + '/api/events/' + proof.id + '/status', (route) =>
    route.fulfill({
      json: { version: [proof.rulesHash, proof.round, true, 0].join('.') },
    }),
  )
  await page.route(url + '/api/events/' + proof.id, (route) =>
    route.fulfill({ json: proof }),
  )
  await page.goto(drawURL(proof, url))
  const originalPost = page.locator('.prize .source-link')
  await originalPost.waitFor()
  assert.equal((await originalPost.innerText()).trim(), proof.rules.source)
  assert.equal(
    await originalPost.getAttribute('href'),
    'https://t.bilibili.com/' + proof.rules.source,
  )
  await page.locator('.result .tip-trigger').waitFor()
  assert.equal(
    await page
      .locator('.result .verification,.result .success,.result .warning')
      .count(),
    0,
  )
  await checkVerificationTip()
  assert.equal(await page.locator('.notice-check').count(), 0)
  assert.equal(await page.getByRole('button', { name: '保存快照' }).count(), 0)
  assert.equal(await page.locator('.records .person').count(), 50)
  await page.locator('.records').evaluate((el) => {
    el.addEventListener('animationstart', (event) => {
      if (event.target.parentNode === el)
        el.dataset.turns =
          (el.dataset.turns || '') +
          event.target.style.getPropertyValue('--step')
    })
  })
  await page.locator('.pages button').last().click()
  await see('51–100')
  await page.locator('.records[data-turns="1"]').waitFor()
  await page.locator('.pages button').first().click()
  await page.locator('.records[data-turns="1-1"]').waitFor()
  const downloadProof = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出开奖证明' }).click()
  const exported = await (await downloadProof).path()
  assert.deepEqual(JSON.parse(readFileSync(exported, 'utf8')), proof)
  await see(proof.result.ranking[0])
  assert.equal(await page.locator('.result input').count(), 0)
  await page
    .locator('.participants .tools-list input')
    .fill(proof.result.ranking[1])
  await see('中奖 #2')
  await page
    .locator('.participants .tools-list input')
    .fill(proof.result.ranking[proof.rules.count])
  await see('候补 #1')
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await painted()
  await shot('readme-result')
  await snap('example')
  await page.locator('.evidence > summary').click()
  await page.getByText('独立比对评论记录').click()
  await page.locator('details[open] input[type=file]').setInputFiles({
    name: 'rows.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('uid,id,time\n800001,900001,1692803367'),
  })
  await see('评论 ID 或时间不同')
  await page.setViewportSize({ width: 390, height: 844 })
  await fit()
  await page.goto(url + '/admin/')
  assert.equal(await page.locator('[aria-label=Theme]').count(), 0)
  assert.equal(
    await page
      .locator('form button')
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(255, 119, 112)',
  )
  await page.locator('[type=password]').fill(pass)
  await page.locator('form button').click()
  await see('冬日观众回馈')
  await fit()
  await see('日志链已核对')
  const full = page.waitForResponse(
    (response) => response.url() === url + '/api/log?after=0',
  )
  await page.getByRole('button', { name: '完整核对日志' }).click()
  await full
  await see('日志链已核对')
  const refresh = page.waitForResponse((response) =>
    response.url().startsWith(url + '/api/log?after='),
  )
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  assert.ok(
    Number(new URL((await refresh).url()).searchParams.get('after')) > 0,
  )
  await see('日志链已核对')
  await snap('admin')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await browser.setOffline(true)
  await page.goto(pathToFileURL(verifierFile).href)
  await see('离线验证器')
  assert.equal(await page.locator('nav, a[download]').count(), 0)
  await page.locator('.drop input').setInputFiles({
    name: 'proof.json',
    mimeType: 'application/json',
    buffer: readFileSync(exported),
  })
  await page.locator('.result .tip-trigger').waitFor()
  assert.equal(
    await page
      .locator('.result .verification,.result .success,.result .warning')
      .count(),
    0,
  )
  await checkVerificationTip()
  await see(proof.result.ranking[0])
  await page.locator('.drop input').setInputFiles({
    name: 'frozen.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(frozen)),
  })
  await see('快照核对通过')
  await see('核对 B 站公示')
  await page.locator('.notice-check summary').click()
  await page.locator('textarea[data-kind=post]').fill(notes.post)
  await page.locator('textarea[data-kind=comment]').fill(notes.comment)
  assert.equal(await page.locator('.notice-check .full').count(), 2)
  await page
    .locator('textarea[data-kind=comment]')
    .fill(notes.comment.replace('人数 2', '人数 3'))
  await see('公示核对未通过')
  await page.locator('label.text.upload input').setInputFiles({
    name: 'earlier.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(frozen)),
  })
  await see('earlier.json')
  await see('快照核对通过')
  await see('FreeTSA 时间戳已验证')
  await page.getByText('体验示例').click()
  await see(proof.result.ranking[0])
  await page.locator('.notice-check summary').click()
  await page.locator('textarea[data-kind=post]').fill(proof.rulesHash)
  await page
    .locator('textarea[data-kind=comment]')
    .fill(notices(proof, url, true).comment)
  await see('仅哈希一致')
  await see('公示内容一致')
  await fit()
  proof.result.ranking.reverse()
  await page.locator('.drop input').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(proof)),
  })
  await see('验证未通过')
  await browser.setOffline(false)
  clock = now()
  await page.clock.setFixedTime(new Date(clock * 1000))
  const sw = worker
  assert.ok(sw, 'Extension worker missing')
  await page.goto(sw.url().replace('background.js', 'index.html'))
  await page.locator('nav').waitFor()
  assert.equal(await page.locator('nav a').count(), 4)
  await page.locator('nav a[href$="#/guide"]').click()
  await see('先把规则写进原帖')
  await page.locator('.logo').click()
  assert.equal(await page.locator('a[href*="/verify"]').count(), 0)
  await page.locator('.choices .primary').click()
  await see('活动设置')
  await page.getByPlaceholder(/粘贴/).fill('BV1eAtYzqEnK')
  await page.getByPlaceholder(/例如/).fill('扩展测试')
  assert.equal(await closeNow.getAttribute('aria-pressed'), 'true')
  assert.equal(
    await page.getByPlaceholder(/输入奖品/).getAttribute('required'),
    null,
  )
  await page.locator('.filters .toggle').click()
  assert.equal(
    await page.getByLabel('点赞', { exact: true }).isDisabled(),
    true,
  )
  assert.equal(
    await page.getByLabel('转发', { exact: true }).isDisabled(),
    true,
  )
  await page.getByText('下一步').click()
  await see('确认并锁定规则')
  await see('确认创建时')
  clock += 120
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.locator('form [type=checkbox]').check()
  await page.getByText('锁定规则并创建抽奖').click()
  await see('获取参与名单')
  const instant = (await (await fetch(url + '/api/events')).json())[0]
  assert.equal(instant.rules.cutoff, clock)
  assert.equal(instant.registered, clock)
  assert.equal(instant.rules.prize, '')
  assert.deepEqual(instant.rules.timing, { mode: 'quick', seconds: 15 })
  await see('确认名单后约 15 秒')
  await see('快速开奖')
  await see('抽取 1 人')
  assert.equal(
    await page.getByText('获取参与名单', { exact: true }).isDisabled(),
    true,
  )
  clock++
  await page.clock.setFixedTime(new Date(clock * 1000))
  await see('等待提交名单')
  await share.click()
  await see('复制分享文案')
  await escapeDialog()
  assert.equal(await page.locator('.palette').count(), 0)
  let truncated = true
  await page.route('https://api.bilibili.com/**', (r) => {
    const path = new URL(r.request().url()).pathname
    const data = path.endsWith('/nav')
      ? {
          wbi_img: {
            img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
            sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
          },
        }
      : path.endsWith('/view')
        ? { aid: 123 }
        : {
            cursor: { all_count: truncated ? 2 : 1, is_end: true },
            replies: [
              {
                mid: 123,
                rpid_str: '123456789012345678',
                ctime: 1700000000,
                rcount: 0,
              },
            ],
          }
    return r.fulfill({ json: { code: 0, data } })
  })
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('未能读全一级评论')
  truncated = false
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('123456789012345678')
  await see('确认名单并开始开奖')
  await fit()
  await snap('extension')
  await page.goto(url + '/create')
  await page.setViewportSize({ width: 320, height: 840 })
  await page.getByPlaceholder(/粘贴/).fill('123456789')
  await page.getByPlaceholder(/例如/).fill('多奖品回馈')
  await page.getByRole('button', { name: '本地插件', exact: true }).click()
  await page.getByPlaceholder(/输入奖品/).fill('键盘')
  await page.getByText('添加奖品', { exact: true }).click()
  await page.locator('.extra input').first().fill('鼠标')
  await page.locator('.extra input[type=number]').fill('2')
  await page.getByText('添加奖品', { exact: true }).click()
  await page.locator('.extra .remove').last().click()
  await page.getByRole('button', { name: '自定义时长' }).click()
  await page
    .locator('.timing .field-fold:not(.field-fold-enter-active)')
    .waitFor()
  await waitMinutes.fill('1')
  await waitSeconds.fill('15')
  assert.equal(await waitMinutes.inputValue(), '1')
  assert.equal(await waitSeconds.inputValue(), '15')
  await see('快速开奖 · 1 分钟 15 秒')
  const reserves = page.locator('#reserves')
  await reserves.fill('998')
  await page.getByText('下一步').click()
  await see('中奖与候补合计最多 1,000 个，请减少 1 个名额')
  await reserves.fill('0')
  assert.equal(await page.locator('.reserves .field-error').count(), 0)
  const firstSlot = await page.locator('#count-0').boundingBox()
  const secondSlot = await page.locator('#count-1').boundingBox()
  assert.equal(firstSlot.x, secondSlot.x)
  await fit()
  await snap('multi-create')
  await page.getByText('下一步').click()
  await see('#2–3')
  assert.equal(
    await page
      .locator('.steps')
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  await fit()
  await page.locator('form [type=checkbox]').check()
  await page.getByText('锁定规则并创建抽奖').click()
  await moreActions.waitFor()
  const multi = (await (await fetch(url + '/api/events')).json())[0]
  assert.equal(multi.rules.count, 3)
  assert.deepEqual(multi.rules.timing, { mode: 'quick', seconds: 75 })
  await see('确认名单后约 1 分钟 15 秒')
  await see('快速开奖')
  clock += 2
  await page.clock.setFixedTime(new Date(clock * 1000))
  await see('等待提交名单')
  await manual.click()
  await see('CSV 表头')
  await snap('import-mobile')
  await page.locator('.collect input[type=file]').setInputFiles({
    name: 'preview.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'uid,id,time\n11,1,1700000000\n12,2,1700000000\n13,3,1700000000',
    ),
  })
  await page.locator('.records .level').first().waitFor({ state: 'hidden' })
  await page.locator('dialog.importer').waitFor({ state: 'hidden' })
  await see('名单已保存在此浏览器')
  await see('入选 3')
  assert.equal(
    await page
      .locator('.confirm')
      .getByText(/自动公开/)
      .count(),
    0,
  )
  assert.equal(await vipBadges.count(), 0)
  await page.locator('.collect [type=checkbox]').check()
  const changeForm = page.locator('.amend')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await openActions()
  await page.getByRole('button', { name: '推迟名单确认' }).click()
  await page.locator('dialog.amend[open]').waitFor()
  await changeForm.getByRole('button', { name: /选择最早确认/ }).click()
  await changeForm.locator('.calendar').waitFor()
  await page.keyboard.press('Escape')
  await changeForm.locator('.calendar').waitFor({ state: 'hidden' })
  await changeForm.waitFor()
  await changeForm
    .getByRole('textbox', { name: /最早确认/ })
    .fill(await localInput(clock + 3600))
  await changeForm.getByLabel(/变更原因/).fill('出差，延后确认')
  await changeForm.getByText('确认并公开变更').click()
  await see('已延期')
  assert.equal(await page.locator('.collect [type=checkbox]').count(), 0)
  await openActions()
  await page.getByRole('button', { name: '追加奖品' }).click()
  await changeForm.getByLabel(/奖品名称/).fill('贴纸')
  await changeForm.getByLabel(/变更原因/).fill('感谢支持')
  await fit()
  await snap('multi-amend')
  await changeForm.getByText('确认并公开变更').click()
  await page.getByRole('button', { name: /奖项与变更.*2/ }).click()
  await see('感谢支持')
  await see('#4')
  await escapeDialog()
  await see('当前名单还差 1 条')
  await page.reload()
  await see('导入于')
  await see('当前名单还差 1 条')
  await see('入选 3')
  // Keep the import reload separate from the amendment dialog flow.
  await manual.click()
  await page.locator('.collect input[type=file]').setInputFiles({
    name: 'members.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify(
        [true, false, undefined].map((vip, i) => ({
          uid: String(i + 11),
          id: String(i + 1),
          time: 1700000000,
          level: 4,
          vip,
        })),
      ),
    ),
  })
  await vipBadges.first().waitFor()
  await see('名单已保存在此浏览器')
  await page.reload()
  await see('入选 3')
  assert.equal(await vipBadges.count(), 1)
  assert.equal(
    await page.locator('.records .person').first().locator('.vip').count(),
    1,
  )
  await fit()
  await page.goto(drawURL(multi, url))
  await see('此链接对应较早的规则')
  assert.equal(await page.locator('.records .person').count(), 0)
  assert.equal(await page.locator('.notice-check').count(), 0)
  await page.getByRole('button', { name: '查看全部变更' }).click()
  await see('出差，延后确认')
  await escapeDialog()
  assert.equal(await page.locator('.amend').count(), 0)
  await fit()
  await snap('multi-public')
  await page.setViewportSize({ width: 1200, height: 920 })
  await fit()
  await snap('multi-wide')
  assert.equal(await page.locator('.draw-action').count(), 0)
  await page.goto(url + '/manage/' + multi.id)
  const cancelDraw = page.getByRole('button', { name: '取消抽奖', exact: true })
  await cancelDraw.click()
  const confirmCancel = page.getByRole('button', { name: '确认取消抽奖' })
  assert.ok(await confirmCancel.isDisabled())
  await page.locator('.draw-action select').selectOption('other')
  assert.ok(await confirmCancel.isDisabled())
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 360, height: 800 })
  await cancelDraw.focus()
  await page.keyboard.press('Enter')
  await page.locator('.draw-action select').selectOption('other')
  await page.locator('.draw-action input').fill('活动场地临时关闭')
  await fit()
  await snap('cancel-mobile')
  await confirmCancel.click()
  await see('主办方已取消本次抽奖')
  await page.goto(drawURL(multi, url))
  await see('此链接对应较早的规则')
  await see('活动场地临时关闭')
  await see('已取消')
  assert.equal(await page.locator('.participants,.draw-action').count(), 0)
  await fit()
  await snap('cancelled-public')
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await see('The host cancelled this draw')
  await fit()
  await snap('cancelled-en')
  await page.locator('.language').click()
  await page.setViewportSize({ width: 1200, height: 920 })
  await page.goto(url + '/draws')
  await page.locator('.event [data-status="cancelled"]').waitFor()
  const cancelledEvent = await (
    await fetch(url + '/api/events/' + multi.id)
  ).json()
  await page.goto(url + '/')
  await page.evaluate(() => localStorage.clear())
  await page.goto(url + '/draws')
  await page.locator('.event').first().waitFor()
  assert.equal(await page.locator('.event .mine').count(), 0)
  await page.getByText('待提交', { exact: true }).first().waitFor()
  assert.equal(await page.getByText('参与中').count(), 0)
  await page.goto(url + '/')
  await see('自己算一遍，核对结果')
  assert.equal(await page.locator('.story article:visible').count(), 4)
  assert.equal(await scenes.locator('.proof-art').count(), 4)
  await page.locator('.discover').click()
  await scenes.first().locator('.proof-art.play').waitFor()
  assert.equal(
    await page
      .locator('.landing')
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  await snap('proof-reduced')
  await page.goto(url + '/manage/' + draw[0].id)
  await see('核验信息')
  assert.equal(await page.locator('.notice-check').count(), 0)
  assert.equal(await page.locator('.announcements').count(), 0)
  await fit()
  await page.waitForURL(url + '/draw/' + draw[0].id)
  // Keep the review fixture separate from the existing registration test.
  const hostKey = randomBytes(32).toString('hex')
  const headers = { authorization: 'Bearer ' + hostKey }
  const registered = (
    await plain.inject({
      method: 'POST',
      url: '/api/events',
      headers,
      payload: timedRules,
    })
  ).json()
  const path = '/api/events/' + registered.id
  const lock = await plain.inject({
    method: 'POST',
    url: path + '/freeze',
    headers,
    payload: {
      entries: reviewList,
      rulesHash: registered.rulesHash,
      profiles: reviewList.map(({ id, uid }) => ({
        id,
        uid,
        name: '小鸟' + uid,
        level: 5,
        avatar: 'https://i0.hdslb.com/bfs/face/test.jpg',
        text: '今天也来参加抽奖，祝大家好运！',
      })),
    },
  })
  assert.equal(lock.statusCode, 200)
  reviewClock = atRound(signed.beacon.round) + 1
  await rank()
  const ranked = (await plain.inject(path)).json()
  const order = ranked.result.review.order
  await page.route(url + path + '**', async (route) => {
    const response = await route.fetch({
      url: route.request().url().replace(url, plainURL),
    })
    await route.fulfill({ response })
  })
  await page.evaluate(
    ([id, key]) => localStorage.setItem('owner.' + id, key),
    [registered.id, hostKey],
  )
  assert.deepEqual(order.slice(0, 4), ['10', '12', '11', '13'])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url + '/manage/' + registered.id)
  await see('随机排名已生成')
  await see('导出当前证明')
  assert.equal(await page.getByRole('button', { name: '保存快照' }).count(), 0)
  assert.equal(await page.getByText('中奖名单', { exact: true }).count(), 0)
  await fit()
  await snap('review-start')
  await page.getByRole('button', { name: '开始核验关注' }).press('Enter')
  await see('已核验 1 人')
  await page.getByRole('button', { name: '暂停核验' }).click()
  await see('继续核验关注')
  await page.reload()
  await page.getByRole('button', { name: '继续核验关注' }).click()
  await see('关注核验已结束')
  const completed = await verify((await plain.inject(path)).json())
  assert.deepEqual(completed.result.ranking, order.slice(2, 4))
  assert.deepEqual(
    completed.result.review.checks.map((c) => c.late),
    [true, false, false, false],
  )
  await page.goto(drawURL(completed, url))
  await originalPost.waitFor()
  assert.equal((await originalPost.innerText()).trim(), completed.rules.source)
  assert.equal(
    await originalPost.getAttribute('href'),
    'https://www.bilibili.com/video/' + completed.rules.source,
  )
  assert.equal(await originalPost.getAttribute('target'), '_blank')
  assert.equal(await originalPost.locator('svg').count(), 1)
  const card = page.locator('.result .winner-card').first()
  await card.getByText('小鸟11').waitFor()
  await card.getByText('LV5').waitFor()
  await card.getByText('今天也来参加抽奖，祝大家好运！').click()
  await card.getByText('ID 101').waitFor()
  assert.ok(
    (await card.getByText('原评论').getAttribute('href')).endsWith('#reply101'),
  )
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  await card.getByText('复制 @').click()
  assert.equal(await clipboard(), '@小鸟11')
  for (const [button, expected] of [
    ['复制“名字 UID”', '小鸟11 11'],
    ['复制“@名字 UID”', '@小鸟11 11'],
    ['复制“@名字 …”', '@小鸟11'],
  ]) {
    await page.getByRole('button', { name: button, exact: true }).click()
    assert.equal(await clipboard(), expected)
  }
  await page.getByText('复制开奖公告').click()
  const announcement = await clipboard()
  assert.ok(
    announcement.includes('@小鸟11') &&
      announcement.includes(drawURL(completed, url)) &&
      !announcement.includes('小鸟13'),
  )
  await page.getByText('复制全部 UID').click()
  assert.equal(await clipboard(), '11')
  await see('导出开奖证明')
  assert.equal(await page.locator('.result .reserve').count(), 0)
  await page.locator('.reserves summary').click()
  await page.locator('.result .reserve').getByText('小鸟13').waitFor()
  await page.locator('.reserves summary').click()
  await page.locator('.toast').waitFor({ state: 'hidden' })
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 860 })
    await fit()
    if (width === 1440 || width === 390)
      await page.locator('.result').screenshot({
        path: join(work, 'winner-' + width + '.png'),
        animations: 'disabled',
      })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('查看核验与递补记录').click()
  await see('截止后关注，跳过')
  await page.locator('.participants .tools-list input').fill(order[0])
  await see('截止后关注，已跳过')
  await see('未关注，跳过')
  await see('通过 · 候补 #1')
  await fit()
  await snap('review-public')
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await see('Follow checks complete')
  await see('Followed after closing, skipped')
  await fit()
  await snap('review-en')
  await page.locator('.language').click()
  await browser.setOffline(true)
  await page.goto(pathToFileURL(verifierFile).href)
  await page.locator('.drop input').setInputFiles({
    name: 'cancelled.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(cancelledEvent)),
  })
  await see('活动场地临时关闭')
  await see('请与公开日志核对')
  await fit()
  await page.locator('.drop input').setInputFiles({
    name: 'review.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(completed)),
  })
  await page.locator('.result .tip-trigger').focus()
  await see('已复算随机排名和递补顺序')
  await page.keyboard.press('Escape')
  await page.getByPlaceholder('输入 UID 查询参与和中奖状态').fill(order[0])
  await see('截止后关注，已跳过')
  await see('关注核验已结束')
  await page.getByText('查看核验与递补记录').click()
  await see('截止后关注，跳过')
  await browser.setOffline(false)
  await page.goto(url + '/not-found')
  await see('找不到这个页面')
  for (const path of [
    '/verify',
    '/verify/demo',
    '/home',
    '/draw/' + frozen.id + '/' + frozen.rulesHash,
  ]) {
    await page.goto(url + path)
    await see('找不到这个页面')
  }
  await page.goto(url + '/create')
  await page.setViewportSize({ width: 390, height: 900 })
  await page.getByPlaceholder(/粘贴/).fill('78787878787')
  await page.getByPlaceholder(/例如/).fill('服务器采集测试')
  await page
    .getByRole('button', { name: '服务器采集', exact: true })
    .press('Enter')
  await see('无需插件')
  await page.getByRole('button', { name: '手动启动' }).press('Enter')
  assert.equal(
    await page.getByRole('button', { name: '指定开奖时间' }).count(),
    0,
  )
  await fit()
  await page.getByText('下一步').click()
  await see('服务器直接采集')
  await see('这些资料不写入开奖证明')
  await page.locator('form [type=checkbox]').check()
  await page.getByText('锁定规则并创建抽奖').click()
  await see('名单来源 · 服务器直接采集')
  await see('自动公开入选用户的昵称、头像、等级和评论原文，保留 30 天')
  assert.equal(
    await page.locator('.server-task input[type=checkbox]').count(),
    0,
  )
  assert.equal(
    await page
      .locator('.collect input[type=file], .collect [data-bfd-source]')
      .count(),
    0,
  )
  await page.getByRole('button', { name: '扫码登录 B 站' }).click()
  await page.getByRole('img', { name: 'B 站登录二维码' }).waitFor()
  await fit()
  await snap('server-qr')
  await see('测试作者')
  await page.getByRole('button', { name: '断开登录' }).click()
  await see('访客身份')
  clock += 2
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.getByRole('button', { name: '开始采集并锁定名单' }).click()
  await see('正在采集并锁定名单')
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
  await see('List source · Server collection')
  await fit()
  await snap('server-en')
  await page.goto(page.url().replace('/manage/', '/draw/'))
  await see('List source · Server collection')
  assert.equal(await page.locator('.server-task').count(), 0)
  await fit()
  // An independent origin isolates the real timestamp fixture from other draws.
  let serverClock = serverProof.at
  const hosted = service(
    ':memory:',
    '',
    () => serverClock,
    async () => serverProof.beacon,
    '',
    async () => serverProof.timestamp,
    simulatedBili().send,
  )
  try {
    const site = await hosted.app.listen({ host: '127.0.0.1', port: 0 })
    const token = randomBytes(32).toString('hex')
    const created = await hosted.app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { authorization: 'Bearer ' + token },
      payload: serverRules,
    })
    assert.equal(created.statusCode, 201)
    const event = created.json()
    // The browser clock is fixed for this signed fixture. Wait for the
    // background worker in Node, independently of the page's refresh timer.
    async function waitForJob(expected) {
      const path = '/api/events/' + event.id
      const until = Date.now() + 12000
      while (Date.now() < until) {
        const report = (await hosted.app.inject(path + '/collection')).json()
        if (report.state === expected)
          return (await hosted.app.inject(path)).json()
        assert.notEqual(report.state, 'failed', JSON.stringify(report))
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      assert.fail('Server task did not reach ' + expected)
    }
    await page.clock.setFixedTime(new Date(serverClock * 1000))
    await page.goto(site + '/')
    await page.evaluate(
      ([id, key]) => localStorage.setItem('owner.' + id, key),
      [event.id, token],
    )
    await page.goto(site + '/manage/' + event.id)
    await page.getByRole('button', { name: '开始采集并锁定名单' }).click()
    await see('正在采集并锁定名单')
    await hosted.tick()
    assert.equal((await waitForJob('frozen')).snapshot.entries.length, 5)
    await page.reload()
    await see('生成排名后，服务器会用原帖作者')
    await page.getByRole('button', { name: '扫码登录 B 站' }).click()
    await see('测试作者')
    await page.goto(drawURL(event, site))
    await see('访客采集')
    await see('原始记录 7')
    await see('入选 5')
    await see('User10')
    assert.equal(await page.locator('.server-task').count(), 0)
    await fit()
    await snap('server-public')
    serverClock = atRound(serverProof.beacon.round)
    await hosted.tick()
    await hosted.tick()
    const finalDraw = await verify(await waitForJob('complete'))
    assert.equal(finalDraw.result.review.checks.length, 2)
    await page.clock.setFixedTime(new Date(serverClock * 1000))
    await page.reload()
    await see('关注核验已结束')
    await see('名单来源 · 服务器直接采集')
    await fit()

    // A final proof is immutable, but the host can still publish an incident.
    const notice = await hosted.app.inject({
      method: 'POST',
      url: '/api/events/' + event.id + '/incident',
      headers: { authorization: 'Bearer ' + token },
      payload: { rulesHash: event.rulesHash, detail: '开奖后更新发货安排' },
    })
    assert.equal(notice.statusCode, 200)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await see('开奖后更新发货安排')
    // A separate draw on the same test origin exercises the creation-time reservation.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(site + '/create')
    await page.getByPlaceholder(/粘贴/).fill('78787878787')
    await page.getByPlaceholder(/例如/).fill('定时自动开奖')
    await page
      .getByRole('button', { name: '服务器采集', exact: true })
      .press('Enter')
    await page
      .getByRole('button', { name: '自动开奖', exact: true })
      .press('Enter')
    await page
      .getByRole('button', { name: '指定开奖时间', exact: true })
      .press('Enter')
    const fixedTime = page.getByRole('textbox', { name: '指定开奖时间' })
    const defaultTime = await fixedTime.inputValue()
    await fixedTime.fill('2020-01-01 12:00')
    await page.getByText('下一步').click()
    await see('请指定有效的开奖时间')
    await fixedTime.fill(defaultTime)
    await see('创建时锁定')
    await page.locator('.language').click()
    await page.getByTitle('Toggle dark mode').click()
    await see('Locked at creation')
    await fit()
    await page.locator('.language').click()
    await page.getByText('下一步').click()
    await see('锁定随机数轮次')
    await fit()
    await page.locator('form [type=checkbox]').check()
    await page.getByText('锁定规则并创建抽奖').click()
    await see('创建时已锁定轮次')
    const auto = (await hosted.app.inject('/api/events')).json()[0]
    assert.ok(auto.rules.auto && auto.rules.drawAt === atRound(auto.round))
    const path = '/api/events/' + auto.id
    const scheduled = (await hosted.app.inject(path)).json()
    assert.equal(
      (await hosted.app.inject(path + '/collection')).json().state,
      'scheduled',
    )
    const statusPath = site + path + '/status'
    const metadata = (await hosted.app.inject(path + '/status')).json()
    await page.route(statusPath, (route) =>
      route.fulfill({
        json: {
          ...metadata,
          report: {
            ...metadata.report,
            attempts: 5,
            state: 'failed',
            error: 'timestamp',
          },
        },
      }),
    )
    await page.reload()
    await see('本场采集次数已用完')
    assert.equal(await page.locator('.server-task button.primary').count(), 0)
    await page.unroute(statusPath)
    await page.goto(drawURL(scheduled, site))
    await see('drand quicknet #' + auto.round)
    await fit()
    serverClock = auto.rules.drawAt
    await hosted.tick()
    await page.clock.setFixedTime(new Date(serverClock * 1000))
    await page.reload()
    await see('预定轮次前未锁定名单')
    // Restore the browser state just before the response to the original creation.
    await page.evaluate(({ id, rules }) => {
      sessionStorage.drawInstance = rules.instance
      sessionStorage.draft = JSON.stringify({
        source: rules.source,
        title: rules.title,
        fixed: true,
        server: true,
        auto: true,
        drawTime: '2020-01-01 12:00',
      })
      localStorage.setItem('pending.' + id, localStorage.getItem('owner.' + id))
      localStorage.removeItem('owner.' + id)
    }, auto)
    await page.goto(site + '/create')
    await page.waitForURL(site + '/manage/' + auto.id + '#' + auto.rulesHash)
    await see('预定轮次前未锁定名单')
    assert.equal((await hosted.app.inject('/api/events')).json().length, 2)
    await page.goto(site + '/draws')
    await page.getByRole('checkbox', { name: '我发起的' }).check()
    const mine = page.waitForResponse(
      (response) => response.url() === site + '/api/events?id=' + auto.id,
    )
    await page.getByRole('searchbox').fill('定时自动开奖')
    await mine
    await page
      .locator('.event')
      .filter({ hasText: '定时自动开奖' })
      .locator('.mine')
      .waitFor()
    assert.equal(await page.locator('.event').count(), 1)
    await page.goto(pathToFileURL(verifierFile).href)
    await page.locator('.drop input').setInputFiles({
      name: 'schedule.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(scheduled)),
    })
    await see('已核对预定时间、轮次和规则哈希')
    await see('drand quicknet #' + auto.round)
    await fit()
  } finally {
    hosted.app.server.closeAllConnections()
    await hosted.app.close()
  }
  assert.deepEqual(errs, [])
  console.log(
    'UI, registration, freeze, directory, offline verification, admin, extension (mock Bilibili) passed.',
  )
} catch (err) {
  for (const p of browser?.pages() || [])
    console.log(
      p.url(),
      (
        await p
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(0, 800),
    )
  console.error(err)
  throw err
} finally {
  await browser?.close()
  if (profile && profile.startsWith(join(work, 'profile-')))
    rmSync(profile, { recursive: true, force: true, maxRetries: 2 })
  plain.server.closeAllConnections()
  await plain.close()
  app.server.closeAllConnections()
  await app.close()
}
