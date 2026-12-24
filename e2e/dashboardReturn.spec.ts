import { test, expect, type Page } from '@playwright/test'
import { DASHBOARD_DEVICES, serveDashboard } from './fixtures/devices'
import { openFromMenu } from './fixtures/navigation'
import { settle, stubBackend } from './fixtures/pageFit'

// The dashboard's connection stays open on /monitor and /device/:id, so coming back opens the
// page with its devices already present.

const PAGES = [
  { path: '/monitor', open: (page: Page) => openFromMenu(page, '/monitor') },
  {
    path: `/device/${DASHBOARD_DEVICES[0]!.device_id}`,
    open: (page: Page) => page.locator('.device-card').first().click(),
  },
]

for (const { path, open } of PAGES) {
  test(`${path} to /dashboard shows the cards and logs no error`, async ({ page }) => {
    await stubBackend(page)
    await serveDashboard(page)
    await page.goto('/dashboard')
    await settle(page)
    const cards = page.locator('.device-card')
    await expect(cards).toHaveCount(DASHBOARD_DEVICES.length)
    await open(page)
    await expect(page).toHaveURL(path)
    await settle(page)

    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await openFromMenu(page, '/dashboard')
    await expect(page).toHaveURL('/dashboard')
    await expect(cards).toHaveCount(DASHBOARD_DEVICES.length)
    await settle(page)
    expect(errors).toEqual([])
  })
}
