import { test, expect, type Page } from '@playwright/test'

// The UI language the user chose is kept across a reload. Runs without a Talos backend,
// as e2e/responsive.spec.ts does: every /api request answers 503.

const PAGE_TITLES = { 'zh-TW': '設備監控', en: 'Device Monitoring' } as const

async function stubBackend(page: Page) {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  )
  await page.routeWebSocket(/\/api\//, (ws) => ws.close())
}

const pageLanguage = (page: Page) => page.locator('html')
const pageTitle = (page: Page) => page.locator('.app-header .page-title')

test.beforeEach(async ({ page }) => {
  await stubBackend(page)
})

test('starts in zh-TW when no language is saved', async ({ page }) => {
  await page.goto('/dashboard')

  await expect(pageLanguage(page)).toHaveAttribute('lang', 'zh-TW')
  await expect(pageTitle(page)).toHaveText(PAGE_TITLES['zh-TW'])
})

test('keeps the saved language across a reload', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(pageLanguage(page)).toHaveAttribute('lang', 'zh-TW')
  await expect(pageTitle(page)).toHaveText(PAGE_TITLES['zh-TW'])

  await page.evaluate(() => localStorage.setItem('language', 'en'))
  await page.reload()

  await expect(pageLanguage(page)).toHaveAttribute('lang', 'en')
  await expect(pageTitle(page)).toHaveText(PAGE_TITLES['en'])
})

test('falls back to zh-TW when the saved language is not supported', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('language', 'fr'))
  await page.goto('/dashboard')

  await expect(pageLanguage(page)).toHaveAttribute('lang', 'zh-TW')
  await expect(pageTitle(page)).toHaveText(PAGE_TITLES['zh-TW'])
})
