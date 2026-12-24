import { test, expect, type Page } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'

// The monitoring page when Talos reports the device as offline: the alert says so and fits at
// every width, and Edge does not retry. Runs without a Talos backend.

const DEVICE = 'TECO_VFD_1'

const LOCALES = [
  { language: 'zh-TW', messages: zhTW },
  { language: 'en', messages: en },
]

async function serveOfflineDevice(page: Page) {
  const connections: string[] = []
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  )
  await page.route(
    (url) => url.pathname === '/api/devices/',
    (route) => route.fulfill({ json: { devices: [{ device_id: DEVICE }] } }),
  )
  await page.routeWebSocket(/\/api\/monitoring\/subscribe\/dashboard/, () => {})
  await page.routeWebSocket(/\/api\/monitoring\/device\//, async (ws) => {
    connections.push(ws.url())
    ws.send(JSON.stringify({ type: 'connection_status', status: 'connecting' }))
    ws.send(JSON.stringify({ type: 'connection_status', status: 'device_offline' }))
    await ws.close({ code: 1011 })
  })
  return connections
}

/** The card body, the alert and its parts, where wider inside than out or off the viewport. */
function cardOverflow(page: Page) {
  return page.locator('.connection-control > .el-card__body').evaluate((body) =>
    [body, ...body.querySelectorAll('.stopped-alert, .stopped-alert *')]
      .filter((el) => {
        const { left, right } = el.getBoundingClientRect()
        return el.scrollWidth > el.clientWidth + 1 || left < 0 || right > window.innerWidth
      })
      // An inline element has no client width to compare with.
      .filter((el) => getComputedStyle(el).display !== 'inline')
      .map((el) => el.outerHTML.slice(0, 120)),
  )
}

for (const { language, messages } of LOCALES) {
  const { connection } = messages

  test(`an offline device is reported without a retry (${language})`, async ({ page }) => {
    await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
    await page.clock.install()
    const connections = await serveOfflineDevice(page)
    await page.goto('/monitor')

    const card = page.locator('.connection-control')
    await card.locator('.el-select').first().click()
    await page.getByRole('option', { name: DEVICE }).click()
    await card.getByRole('button', { name: connection.connect, exact: true }).click()

    const alert = page.locator('.stopped-alert')
    await expect(alert).toContainText(connection.deviceOffline)
    await expect(alert).toContainText(connection.stopped.deviceOffline)
    await expect(card.locator('.el-tag', { hasText: connection.deviceOffline })).toHaveCount(2)
    await expect(alert.locator('.el-alert__close-btn')).toHaveCount(0)
    await expect(card.getByRole('button', { name: connection.connect, exact: true })).toBeVisible()

    expect(await cardOverflow(page)).toEqual([])
    const widths = await page.evaluate(() => {
      const content = document.querySelector('.app-content')!
      return {
        document: document.documentElement.scrollWidth - window.innerWidth,
        content: content.scrollWidth - content.clientWidth,
      }
    })
    expect(widths.document).toBeLessThanOrEqual(0)
    expect(widths.content).toBeLessThanOrEqual(0)

    // Longer than any retry delay with its jitter.
    await page.clock.fastForward(20_000)
    expect(connections).toHaveLength(1)
  })
}
