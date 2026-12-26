/// <reference lib="dom" />
import { test, expect, type Page } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { serveGateway } from './fixtures/gateway'
import { expectPageFits, settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { expectTextsWhole } from './fixtures/wholeText'

// Saving the MQTT settings against the fields Talos accepts, and the message of a refusal.

const REASON =
  'Value error, broker.host must be a non-blank string when enabled=true and registered=true'

async function openPage(page: Page, language: string) {
  await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
  await stubBackend(page)
  await serveGateway(page)
  await page.goto('/config/mqtt')
  await settle(page)
}

const fieldOf = (page: Page, label: string) =>
  page
    .locator('.el-form-item')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('input')

for (const { language, messages } of [
  { language: 'zh-TW', messages: zhTW.config.mqtt },
  { language: 'en', messages: en.config.mqtt },
]) {
  test(`a changed keepalive is saved, in ${language}`, async ({ page }) => {
    await openPage(page, language)
    const keepalive = fieldOf(page, messages.keepaliveSeconds)
    await keepalive.fill('61')
    await keepalive.blur()
    await page.getByTestId('save-btn').click()

    await expect(page.locator('.el-message')).toHaveText([messages.saveSuccess])
    await expect(page.getByText(messages.restartRequired)).toBeVisible()
    await expect(page.getByTestId('save-btn')).toBeDisabled()
    await expect(keepalive).toHaveValue('61')
    await expectPageFits(page, 'after a save')
  })

  test(`a refused save says why, whole, until it is closed, in ${language}`, async ({ page }) => {
    await openPage(page, language)
    await page.route(
      (url) => url.pathname === '/api/mqtt/config',
      (route) =>
        route.fulfill({
          status: 400,
          json: {
            detail: {
              message: 'Invalid MQTT configuration',
              errors: [{ field: '', message: REASON, type: 'value_error' }],
            },
          },
        }),
    )
    await fieldOf(page, messages.brokerHost).fill('')
    await page.getByTestId('save-btn').click()

    const shown = page.locator('.el-message')
    await expect(shown).toHaveText([messages.saveRefused.replace('{reason}', REASON)])
    await settleAnimations(page)
    await expect.soft(shown).toBeInViewport({ ratio: 1 })
    await expectTextsWhole(shown, 'refusal')
    const lineHeight = await shown.locator('.el-message__content').evaluate((content) => {
      const style = getComputedStyle(content)
      return parseFloat(style.lineHeight) / parseFloat(style.fontSize)
    })
    expect.soft(lineHeight, 'space between the lines').toBeGreaterThanOrEqual(1.4)
    await expect.soft(page.getByTestId('save-btn')).toBeEnabled()

    await shown.locator('.el-message__closeBtn').click()
    await expect(shown).toHaveCount(0)
  })
}
