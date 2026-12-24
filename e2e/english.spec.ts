import { test, expect } from '@playwright/test'
import { serveInstanceConfig, serveModbusConfig } from './fixtures/settings'
import { serveWifiPage } from './fixtures/wifi'
import {
  ROUTES,
  expectPageFits,
  expectRouteFits,
  settle,
  settleAnimations,
  stubBackend,
} from './fixtures/pageFit'

// The English UI at every width, with the rules responsive.spec.ts holds the Chinese one to.
// English texts are longer, so a row that fits in Chinese can run out of the page here.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('language', 'en'))
  await stubBackend(page)
})

for (const path of ROUTES) {
  test(`fits the viewport in English: ${path}`, async ({ page }, testInfo) => {
    await page.goto(path)
    await settle(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expectRouteFits(page, path, testInfo.project.name)
  })
}

for (const { path, serve, tabs } of [
  { path: '/config/modbus', serve: serveModbusConfig, tabs: ['buses', 'devices'] },
  { path: '/config/instance', serve: serveInstanceConfig, tabs: ['instance', 'pin_mapping'] },
]) {
  test(`${path} with data fits in English on every tab`, async ({ page }) => {
    await serve(page)
    await page.goto(path)
    await settle(page)
    for (const tab of tabs) {
      await page.locator(`#tab-${tab}`).click()
      await expect(page.locator(`#pane-${tab}`)).toBeVisible()
      await settleAnimations(page)
      await expectPageFits(page, `${path}, ${tab} tab`)
    }
  })
}

test('/debug/wifi with data fits in English', async ({ page }) => {
  await serveWifiPage(page)
  await page.goto('/debug/wifi')
  await settle(page)
  await expect(page.locator('.app-content')).toContainText('Cafe-Guest')
  await expectPageFits(page, '/debug/wifi')
})
