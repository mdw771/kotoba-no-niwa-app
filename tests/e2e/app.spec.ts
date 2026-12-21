import { test, expect } from '@playwright/test'

test('desktop keyboard, preview and library filters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 980 })
  await page.goto('./')
  await expect(page.getByText('开始复习')).toBeVisible()
  if (process.env.SNAP) await page.screenshot({ path: '/tmp/niwa-wide.png' })
  await page.getByText('起きる：意向形').click()
  await expect(page.getByRole('dialog')).toContainText('起きよう')
  await page.keyboard.press('Escape')
  await page.getByText('查看全部').click()
  await page.getByText('筛选').click()
  await page.getByLabel('所有类型').selectOption('Mistake')
  await expect(page.locator('.row')).toHaveCount(1)
  await page.getByText('清空').click()
  await page.getByLabel('搜索').fill('しんさつ')
  await expect(page.locator('.row')).toHaveCount(1)
  await page.getByRole('navigation').getByText('复习', { exact: true }).click()
  await page.keyboard.press('Space')
  await expect(page.locator('.ratings')).toBeVisible()
  await page.keyboard.press('3')
  await expect(page.locator('progress')).toHaveAttribute('value', '1')
})
for (const [rating, elapsed, revealed] of [
  ['忘记', '01:01', false],
  ['困难', '15:00:00', true],
] as const) {
  test(`a due card after ${rating} waits for the current ${revealed ? 'answer' : 'prompt'}`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-05-10T16:00:00Z') })
    await page.goto('./')
    await page.getByText('开始复习').click()
    const prompt = page.locator('.prompt')
    const reveal = page.getByText('显示答案')
    await expect(prompt).toHaveText('診察券')
    await reveal.click()
    await page.getByText(rating, { exact: true }).click()
    await expect(prompt).toHaveText('起きる → 意向形？')
    if (revealed) await reveal.click()

    await page.clock.fastForward(elapsed)
    // The queue has grown, but the user is still working on card two.
    await expect(page.locator('progress')).toHaveAttribute('max', '6')
    await expect(prompt).toHaveText('起きる → 意向形？')
    if (revealed) await expect(page.locator('.answer')).toContainText('起きよう')
    else await reveal.click()
    await page.getByText('记得', { exact: true }).click()
    await expect(prompt).toHaveText('診察券')
    await expect(reveal).toBeVisible()
    await expect(page.locator('progress')).toHaveAttribute('value', '2')
  })
}
test('mobile offline reload, bilingual UI and persistent rating', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(page.getByText('开始复习')).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  if (process.env.SNAP) await page.screenshot({ path: '/tmp/niwa-mobile.png' })
  await page.getByLabel('切换到 English').click()
  await page.getByText('Start review').click()
  await expect(page.getByText('就诊卡', { exact: false })).toHaveCount(0)
  await expect(page.locator('.answer')).toHaveCount(0)
  await page.getByText('Show answer').click()
  await expect(page.getByText('しんさつけん')).toBeVisible()
  if (process.env.SNAP) await page.screenshot({ path: '/tmp/niwa-review.png' })
  await page.getByText('Good', { exact: true }).dblclick()
  await expect(page.locator('progress')).toHaveAttribute('value', '1')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Start review')).toBeVisible()
  await expect(page.locator('.counts')).toContainText('4New')
  await page.getByText('Start review').click()
  await page.getByText('Show answer').click()
  await page.getByText('Again', { exact: true }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('.counts')).toContainText('3New')
  await page.getByText('Settings', { exact: true }).click()
  await expect(page.getByText('Japanese voice', { exact: false })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

import { schema, enums } from '../../src/data/codec'
test('mock Notion: reload and lost PATCH with minute-precision dates', async ({
  page,
  context,
  browserName,
}) => {
  const id = crypto.randomUUID(),
    source = crypto.randomUUID()
  const now = new Date().toISOString()
  const props = Object.fromEntries(
    Object.entries(schema).map(([name, type]) => [
      name,
      {
        id: name,
        type,
        [type]: type === 'select' ? { options: enums[name].map((name) => ({ name })) } : null,
      },
    ]),
  )
  const values: Record<string, unknown> = {
    Name: '庭',
    Key: 'vocabulary:庭:meaning',
    Front: '庭',
    Back: '庭院',
    Type: { name: 'Vocabulary' },
    Added: now,
    Tags: [],
  }
  const properties = Object.fromEntries(
    Object.entries(schema).map(([key, type]) => [
      key,
      {
        id: key,
        type,
        [type]: ['rich_text', 'title'].includes(type)
          ? values[key]
            ? [{ plain_text: values[key] }]
            : []
          : (values[key] ?? null),
      },
    ]),
  )
  const row = {
    id,
    parent: { data_source_id: source },
    properties,
    created_time: now,
    last_edited_time: now,
  }
  let writes = 0
  const marker = 'fixture-' + crypto.randomUUID()
  function respond(url: string, method: string, body?: string) {
    const path = new URL(url).pathname
    if (path.endsWith('/query')) return { results: [row], has_more: false }
    if (path.endsWith(source)) return { id: source, properties: props }
    if (path.endsWith(id)) {
      if (method === 'PATCH') {
        writes++
        const patch = JSON.parse(body!).properties
        expect(Object.keys(patch)).toHaveLength(8)
        for (const [k, v] of Object.entries(patch)) Object.assign(properties[k], v)
        for (const key of ['Last Reviewed', 'Next Review']) {
          const date = properties[key].date as { start: string }
          date.start = date.start.slice(0, 16) + ':00.000+00:00'
        }
        return null
      }
      return row
    }
    throw Error('Unexpected API route')
  }
  if (browserName === 'webkit') {
    // Playwright WebKit bypasses network routing on SW-controlled reloads.
    await page.exposeFunction('mockResponse', respond)
    await page.addInitScript(() => {
      const native = window.fetch.bind(window)
      window.fetch = async (input, init) => {
        if (!String(input).startsWith('https://api.notion.com/')) return native(input, init)
        const payload = await (
          window as unknown as { mockResponse: (...args: unknown[]) => Promise<unknown> }
        ).mockResponse(input, init?.method, init?.body)
        if (payload === null) throw new TypeError('Lost response')
        return Response.json(payload)
      }
    })
  } else
    await context.route('https://api.notion.com/**', async (route) => {
      const request = route.request()
      const json = respond(request.url(), request.method(), request.postData() ?? undefined)
      if (json === null) return route.abort()
      return route.fulfill({ json })
    })
  await page.goto('./')
  await page.getByText('前往设置').click()
  await page.getByLabel('内部集成令牌').fill(marker)
  await page.getByLabel('ID 类型').selectOption('source')
  await page.getByLabel('UUID').fill(source)
  await page.getByRole('checkbox').check()
  await page.getByText('验证并同步').click()
  await expect(page.getByText('庭', { exact: true })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.getByText('开始复习').click()
  await page.getByText('显示答案').click()
  await page.getByText('记得', { exact: true }).dblclick()
  await expect(page.getByText('本轮完成')).toBeVisible()
  await page.reload()
  await expect(page.getByText('暂无待复习卡片')).toBeVisible()
  await page.getByRole('navigation').getByText('设置').click()
  const download = page.waitForEvent('download')
  await page.getByText('下载 JSON').click()
  const data = await (await download).createReadStream()
  let text = ''
  for await (const chunk of data) text += chunk
  expect(text).not.toContain(marker)
  expect(
    JSON.parse(text).decks.find((d: { source: string }) => d.source === source).pending,
  ).toHaveLength(1)
  expect(writes).toBe(0)
  await context.setOffline(false)
  await expect(page.getByText('已同步', { exact: true })).toBeVisible({ timeout: 12000 })
  expect(writes).toBe(1)
  expect(properties['Review Count'].number).toBe(1)
  await page.getByText('立即同步', { exact: true }).click()
  await expect(page.getByText('已同步', { exact: true })).toBeVisible()
  await expect(page.getByText('放弃本地修改')).toHaveCount(0)
  expect(writes).toBe(1)
  const urls = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (name) =>
        (await (await caches.open(name)).keys()).map((r) => r.url),
      ),
    ),
  )
  expect(urls.flat().some((url) => url.includes('api.notion.com') || url.includes(marker))).toBe(false)
})

test('dark narrow screens, daily limits, reset and touch targets', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./')
  await page.getByLabel('切换到 English').click()
  for (const width of [320, 375, 430, 768, 942, 1080]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.getByText('Start review')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(
      await page.locator('button').evaluateAll((nodes) => nodes.every((n) => n.clientHeight >= 44)),
    ).toBe(true)
    if (process.env.SNAP && [320, 942].includes(width))
      await page.screenshot({ path: '/tmp/niwa-' + width + '.png' })
  }
  await page.setViewportSize({ width: 375, height: 760 })
  await page.getByRole('navigation').getByText('Settings').click()
  await page.getByLabel('Daily new cards').fill('2')
  await page.getByLabel('Session limit').fill('1')
  await page.getByRole('navigation').getByText('Today').click()
  await expect(page.locator('.counts')).toContainText('2New')
  await page.getByText('Start review').click()
  await page.getByText('Show answer').click()
  await page.getByText('Easy', { exact: true }).click()
  await expect(page.getByText('Session complete')).toBeVisible()
  await page.getByRole('navigation').getByText('Settings').click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByText('Reset demo data').click()
  await page.getByRole('navigation').getByText('Today').click()
  await expect(page.locator('.counts')).toContainText('0Reviewed')
})
