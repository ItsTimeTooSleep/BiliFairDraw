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
import { now } from '../core/protocol.ts'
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
)
const url = await app.listen({ host: '127.0.0.1', port: 0 })
const plain = service(':memory:', pass).app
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
  assert.equal(await page.locator('nav a').count(), 3)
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
    for (const path of ['/draws', '/create', '/']) {
      await page.locator('nav a[href="' + path + '"]').click()
      await page.waitForURL(url + path)
      await page.locator('nav a.active[href="' + path + '"]').waitFor()
      assert.deepEqual(await geometry(), baseline, path)
      await fit()
      if (path !== '/' && [1440, 390].includes(width))
        await shot('nav-' + path.slice(1) + '-' + width)
    }
  }
  await page.locator('.language').click()
  await page.getByTitle('Toggle dark mode').click()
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
  await fit()
  await page.setViewportSize({ width: 1200, height: 920 })
  await snap('english')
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
  const closeNow = page.getByRole('button', { name: '现在截止' })
  assert.equal(await closeNow.getAttribute('aria-pressed'), 'true')
  const customTime = page
    .getByLabel('参与截止时间', { exact: true })
    .and(page.locator('input'))
  await page.getByRole('button', { name: '指定时间' }).click()
  const localInput = (seconds) =>
    page.evaluate((value) => {
      const date = new Date(value * 1000)
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    }, seconds)
  await customTime.fill(await localInput(clock - 3600))
  await page.getByText('下一步').click()
  await see('确认并锁定规则')
  await page.getByText('返回修改').click()
  await customTime.fill(await localInput(cutoff))
  await page.reload()
  assert.equal(await customTime.inputValue(), await localInput(cutoff))
  await page.locator('.filters .toggle').click()
  assert.equal(await page.locator('.trust').count(), 0)
  await page.getByLabel('点赞', { exact: true }).check()
  await page.getByLabel('转发', { exact: true }).check()
  await page.getByLabel('关注作者', { exact: true }).check()
  await page.getByLabel('评论', { exact: true }).uncheck()
  assert.equal(
    await page
      .locator('.filters fieldset')
      .evaluate(
        (el) =>
          el.disabled &&
          Array.from(el.querySelectorAll('input,select')).every((field) =>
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
  await page.getByLabel('评论范围').selectOption('all')
  await fit()
  await page.setViewportSize({ width: 1200, height: 920 })
  await page.getByPlaceholder('输入关键词').fill('抽奖')
  await page.locator('.filters select').last().selectOption('3')
  await page.getByLabel('仅限大会员').check()
  await page.getByPlaceholder('多个 UID 用逗号分隔').fill('70，71')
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
  await see('复制平台和链接')
  assert.equal(await page.getByText('原帖抽奖公告').count(), 0)
  assert.equal(await page.getByText('名单提交截止').count(), 0)
  assert.equal(await page.getByText('复制活动链接').count(), 0)
  assert.equal(
    (await page.locator('.announcements pre').textContent()).split('\n').length,
    2,
  )
  assert.equal(await page.getByText('复制置顶评论').count(), 0)
  const draw = await (await fetch(url + '/api/events')).json()
  assert.deepEqual(draw[0].rules, fixtureRules)
  assert.equal(draw[0].round, 0)
  assert.equal(draw[0].rules.filters.level, 3)
  assert.equal(draw[0].rules.filters.vip, true)
  assert.deepEqual(draw[0].rules.filters.exclude, ['70', '71'])
  assert.equal(await page.locator('.notice-check').count(), 0)
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('123456789012345678')
  await see('入选 2')
  await page.getByLabel('名单提交说明').hover()
  await see('截止前可以预览')
  await page.mouse.move(0, 0)
  await page.getByRole('tooltip').waitFor({ state: 'hidden' })
  await page.getByLabel('时间说明').focus()
  await page.getByRole('tooltip').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('tooltip').waitFor({ state: 'hidden' })
  await page.locator('.announcements summary').first().click()
  await page.waitForFunction(
    () =>
      getComputedStyle(
        document.querySelector('.announcements details'),
        '::details-content',
      ).opacity === '1',
  )
  await snap('announcement')
  await page.locator('.announcements summary').first().click()
  await page.waitForFunction(
    () =>
      getComputedStyle(
        document.querySelector('.announcements details'),
        '::details-content',
      ).blockSize === '0px',
  )
  for (const width of [1440, 820, 390, 320, 1200]) {
    await page.setViewportSize({ width, height: 900 })
    await fit()
    await snap('host-' + width)
  }
  await snap('host')
  clock = 1797749746
  await page.clock.setFixedTime(new Date(clock * 1000))
  await page.reload()
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('123456789012345678')
  await see('入选 2')
  await page.locator('[type=checkbox]').check()
  await page.getByText('确认名单并开始开奖').click()
  await page.getByRole('button', { name: '保存快照' }).waitFor()
  await see('复制置顶评论')
  const frozen = await (await fetch(url + '/api/events/' + draw[0].id)).json()
  const notes = notices(frozen, url)
  assert.deepEqual(await page.locator('.announcements pre').allTextContents(), [
    notes.comment,
  ])
  await see('FreeTSA 时间戳已验证')
  await see('不发布也会自动开奖')
  assert.equal(await page.getByRole('timer').innerText(), '10:02')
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
  await page.getByText('查看观众页').click()
  await see('核对 B 站公示')
  assert.equal(await page.locator('.announcements').count(), 0)
  await shot('readme-frozen')
  await snap('public')
  await page.getByText('独立比对评论记录').click()
  await page.getByText('重新读取评论', { exact: true }).click()
  await see('记录一致')
  assert.equal(
    await page.locator('details[open] .row b').first().innerText(),
    '2',
  )
  await page.getByText('返回管理页').click()
  await see('复制置顶评论')
  await page.goto(drawURL(frozen, url))
  await page.waitForURL(drawURL(frozen, url))
  await page.reload()
  await page.locator('nav a.active[href="/draws"]').waitFor()
  assert.equal(page.url(), drawURL(frozen, url))
  await page.getByRole('button', { name: '保存快照' }).waitFor()
  await page.locator('.notice-check summary').click()
  await page.locator('textarea[data-kind=post]').fill(notes.post)
  await page.locator('textarea[data-kind=comment]').fill(notes.comment)
  assert.equal(await page.locator('.notice-check .full').count(), 2)
  await page
    .locator('textarea[data-kind=comment]')
    .fill(notes.comment.replace('人数 2', '人数 3'))
  await see('公示核对未通过')
  await page.goto(url + '/draw/' + frozen.id + '#' + 'a'.repeat(64))
  await see('服务返回的数据与本地承诺不符')
  await page.locator('nav a[href="/draws"]').click()
  await see('冬日观众回馈')
  await page.locator('.event .mine').waitFor()
  await snap('directory')
  await page.locator('nav a[href="/create"]').click()
  await see('活动设置')
  await page.goBack()
  await page.locator('.event .mine').waitFor()
  await page.waitForURL(url + '/draws')
  await page.goForward()
  await see('活动设置')
  const proof = await example()
  await page.route(url + '/api/events/' + proof.id, (route) =>
    route.fulfill({ json: proof }),
  )
  await page.goto(drawURL(proof, url))
  await see('本机已验证签名、名单哈希和中奖排名')
  const downloadProof = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出证明' }).click()
  const exported = await (await downloadProof).path()
  assert.deepEqual(JSON.parse(readFileSync(exported, 'utf8')), proof)
  await see(proof.result.ranking[0])
  await page.getByPlaceholder(/输入 UID/).fill(proof.result.ranking[1])
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await painted()
  await shot('readme-result')
  await snap('example')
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
  await see('本机已验证签名、名单哈希和中奖排名')
  await see(proof.result.ranking[0])
  await page.locator('.drop input').setInputFiles({
    name: 'frozen.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(frozen)),
  })
  await see('快照核对通过')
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
  assert.equal(await page.locator('nav a').count(), 3)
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
  await see('抽取 1 人')
  assert.equal(
    await page.getByText('获取参与名单', { exact: true }).isDisabled(),
    true,
  )
  clock++
  await page.clock.setFixedTime(new Date(clock * 1000))
  await see('等待提交名单')
  await page.locator('.announcements summary').first().click()
  assert.equal(await page.locator('.palette').count(), 0)
  await page.route('https://api.bilibili.com/**', (r) =>
    r.fulfill({
      json: {
        code: 0,
        data: r.request().url().includes('/view?')
          ? { aid: 123 }
          : {
              page: { count: 1, num: 1 },
              replies: [
                { mid: 123, rpid_str: '123456789012345678', ctime: 1700000000 },
              ],
            },
      },
    }),
  )
  await page.getByText('获取参与名单', { exact: true }).click()
  await see('123456789012345678')
  await see('确认名单并开始开奖')
  await fit()
  await snap('extension')
  await page.goto(url + '/create')
  await page.setViewportSize({ width: 320, height: 840 })
  await page.getByPlaceholder(/粘贴/).fill('123456789')
  await page.getByPlaceholder(/例如/).fill('多奖品回馈')
  await page.getByPlaceholder(/输入奖品/).fill('键盘')
  await page.getByText('添加奖品', { exact: true }).click()
  await page.locator('.extra input').first().fill('鼠标')
  await page.locator('.extra input[type=number]').fill('2')
  await page.getByText('添加奖品', { exact: true }).click()
  await page.locator('.extra .remove').last().click()
  await fit()
  await snap('multi-create')
  await page.getByText('下一步').click()
  await see('#2–3')
  await fit()
  await page.locator('form [type=checkbox]').check()
  await page.getByText('锁定规则并创建抽奖').click()
  await see('延期或追加奖品')
  const multi = (await (await fetch(url + '/api/events')).json())[0]
  assert.equal(multi.rules.count, 3)
  clock += 2
  await page.clock.setFixedTime(new Date(clock * 1000))
  await see('等待提交名单')
  await page.getByText('手动导入名单').click()
  await page.locator('.collect input[type=file]').setInputFiles({
    name: 'preview.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'uid,id,time\n11,1,1700000000\n12,2,1700000000\n13,3,1700000000',
    ),
  })
  await see('入选 3')
  await page.locator('.collect [type=checkbox]').check()
  const changeForm = page.locator('.amend')
  await changeForm.locator('summary').click()
  await changeForm.getByLabel(/最早确认/).fill(await localInput(clock + 3600))
  await changeForm.getByLabel(/变更原因/).fill('出差，延后确认')
  await changeForm.getByText('确认并公开变更').click()
  await see('已延期')
  assert.equal(await page.locator('.collect [type=checkbox]').count(), 0)
  await changeForm.locator('summary').click()
  await changeForm.getByText('追加奖品', { exact: true }).click()
  await changeForm.getByLabel(/奖品名称/).fill('贴纸')
  await changeForm.getByLabel(/变更原因/).fill('感谢支持')
  await fit()
  await snap('multi-amend')
  await changeForm.getByText('确认并公开变更').click()
  await see('感谢支持')
  await see('#4')
  await see('当前名单还差 1 条')
  await see('入选 3')
  await page.goto(drawURL(multi, url))
  await see('此链接对应较早的规则')
  await see('出差，延后确认')
  assert.equal(await page.locator('.amend').count(), 0)
  await page.locator('.notice-check summary').click()
  await page.locator('textarea[data-kind=post]').fill(drawURL(multi, url))
  await see('匹配变更前的规则')
  await fit()
  await snap('multi-public')
  await page.setViewportSize({ width: 1200, height: 920 })
  await fit()
  await snap('multi-wide')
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
  await see('核对 B 站公示')
  assert.equal(await page.locator('.announcements').count(), 0)
  await fit()
  await page.waitForURL(url + '/draw/' + draw[0].id)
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
