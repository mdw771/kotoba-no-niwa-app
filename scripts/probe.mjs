// A browser-only CORS probe. No workspace identifiers or real credentials.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
const server = createServer((_, response) => response.end('<title>Origin probe</title>'))
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL })
try {
  const page = await browser.newPage()
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  session.on('Network.responseReceived', ({ type, response }) => {
    if (type === 'Preflight')
      console.log(type, response.status, response.headers['access-control-allow-methods'])
  })
  session.on('Network.loadingFailed', (event) =>
    console.log(event.errorText, event.corsErrorStatus?.corsError),
  )
  await page.goto('http://127.0.0.1:' + server.address().port)
  const result = await page.evaluate(async () => {
    const response = await fetch('https://api.notion.com/v1/users/me', {
      credentials: 'omit',
      redirect: 'error',
      headers: {
        'Notion-Version': '2026-12-01',
        Authorization: 'Bearer invalid',
        'Content-Type': 'application/json',
      },
    })
    return [response.status, (await response.json()).code]
  })
  console.log('Browser read:', ...result)
  if (result[0] !== 401) process.exitCode = 1
} finally {
  await browser.close()
  server.close()
}
