import { test, expect, type Locator } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { connectMonitoredDevice, serveDashboard, serveMonitoredDevice } from './fixtures/devices'
import { labelsAboveFields, overlapping, sameLine, spillingOut } from './fixtures/geometry'
import { expectPageFits, settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { serveWifiPage, showConfiguredNetworks, showWifiDetails } from './fixtures/wifi'

// Pages with data, in both languages and at every width: rows that wrap, labels that move above
// their fields on a phone, and the font. Positions are compared with each other, never with a
// pixel width, because the system font differs from machine to machine.

const LOCALES = [
  { language: 'zh-TW', messages: zhTW },
  { language: 'en', messages: en },
]

const isPhone = (projectName: string) => projectName.startsWith('phone')
const boxOf = async (locator: Locator) => (await locator.boundingBox())!

for (const { language, messages } of LOCALES) {
  test.describe(`in ${language}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
      await stubBackend(page)
    })

    test('the dashboard fits in list mode with drag on', async ({ page }) => {
      await serveDashboard(page)
      await page.goto('/dashboard')
      await settle(page)
      await page.locator('.controls').getByText(messages.dashboard.layout.list).click()
      await page.locator('.controls .el-switch').click()
      await expect(
        page.locator('.controls').getByRole('button', { name: messages.dashboard.resetLayout }),
      ).toBeVisible()
      await settleAnimations(page)

      await expectPageFits(page, 'list mode, drag on')
      expect(await overlapping(page.locator('.stats > *, .controls > *'))).toEqual([])
    })

    test('the connection tag holds its icon and text on one line', async ({ page }, testInfo) => {
      await serveDashboard(page)
      await page.goto('/dashboard')
      await settle(page)
      const tag = page.locator('.app-header .connection-status')
      await expect(tag).toBeVisible()

      expect(await spillingOut(tag)).toEqual([])
      await expect(tag).toHaveText(isPhone(testInfo.project.name) ? '' : /\S/)
    })

    test('/config/system places its labels by width', async ({ page }, testInfo) => {
      await page.goto('/config/system')
      await settle(page)
      const above = await labelsAboveFields(page.locator('.settings-card .el-form'))
      expect(above.length).toBeGreaterThan(0)
      expect(new Set(above)).toEqual(new Set([isPhone(testInfo.project.name)]))
    })

    test('/monitor connected fits, with labels and buttons apart', async ({ page }, testInfo) => {
      await serveMonitoredDevice(page)
      await page.goto('/monitor')
      await settle(page)
      await connectMonitoredDevice(page)
      const card = page.locator('.connection-control')
      const { disconnect, reconnect } = messages.connection
      await expect(card.getByRole('button', { name: reconnect, exact: true })).toBeVisible()
      await expect(page.locator('.device-control')).toBeVisible()
      await settleAnimations(page)
      await expectPageFits(page, 'connected')

      const footerTags = page.locator('.data-footer .el-tag')
      await expect(footerTags).toHaveCount(3)
      expect(await spillingOut(footerTags)).toEqual([])

      const form = card.locator('.el-form')
      expect(new Set(await labelsAboveFields(form))).toEqual(
        new Set([isPhone(testInfo.project.name)]),
      )
      // One line of text per label: a wrapped label runs into the row below it.
      const wrapped = await form.locator('.el-form-item__label').evaluateAll(
        (labels) =>
          labels.filter((label) => {
            const range = document.createRange()
            range.selectNodeContents(label)
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1
          }).length,
      )
      expect(wrapped, 'labels on more than one line').toBe(0)

      // Also where they wrap: the narrow card leaves no room for both on one line.
      for (const width of [null, '200px']) {
        await card.evaluate((el, w) => el.style.setProperty('width', w), width)
        const first = await boxOf(card.getByRole('button', { name: disconnect, exact: true }))
        const second = await boxOf(card.getByRole('button', { name: reconnect, exact: true }))
        const gap = Math.max(
          second.x - (first.x + first.width),
          second.y - (first.y + first.height),
        )
        expect(gap, `gap between the buttons, card width ${width}`).toBeGreaterThanOrEqual(4)
      }
    })

    test('/device/:id fits and names the device type', async ({ page }, testInfo) => {
      await serveDashboard(page)
      await page.goto('/device/HITACHI_CH_7')
      await settle(page)
      const info = page.locator('.info-card')
      await expect(info).toContainText(messages.config.device.types.chiller)
      await expectPageFits(page, 'device page')

      const labels = info.locator('.el-descriptions__label')
      expect(await sameLine(labels.nth(0), labels.nth(1))).toBe(!isPhone(testInfo.project.name))
      await expect(page.locator('.params-card .el-card__header button')).toHaveCount(0)
    })

    test('/debug/wifi shows the details in two columns only on a laptop', async ({
      page,
    }, testInfo) => {
      await serveWifiPage(page)
      await page.goto('/debug/wifi')
      await settle(page)
      await showWifiDetails(page)
      const labels = page.locator('.wifi-status-details .el-descriptions__label')
      expect(await sameLine(labels.nth(0), labels.nth(1))).toBe(
        testInfo.project.name.startsWith('laptop'),
      )
    })

    test('/debug/wifi keeps the two list buttons together', async ({ page }) => {
      await serveWifiPage(page)
      await page.goto('/debug/wifi')
      await settle(page)
      await showConfiguredNetworks(page)
      const card = page.locator('.configured-networks-card')
      await expect(card).toBeVisible()
      await settleAnimations(page)
      const buttons = card.locator('.el-card__header button')
      await expect(buttons).toHaveCount(2)
      expect(await sameLine(buttons.nth(0), buttons.nth(1))).toBe(true)
      expect(await overlapping(card.locator('.header-title > *, .el-card__header button'))).toEqual(
        [],
      )
      await expectPageFits(page, 'configured networks')
    })
  })
}

test('text, buttons and fields use the system font; monospace areas keep theirs', async ({
  page,
}) => {
  await stubBackend(page)
  await serveDashboard(page)
  await page.goto('/dashboard')
  await settle(page)
  const fontOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).fontFamily)

  const body = await fontOf(page.locator('body'))
  expect(body).toMatch(/^system-ui,.*"PingFang TC".*"Microsoft JhengHei".*sans-serif$/)
  expect(await fontOf(page.locator('.app-header .page-title'))).toBe(body)
  expect(await fontOf(page.locator('.app-header .el-button').first())).toBe(body)
  const native = await page.evaluate(() =>
    ['button', 'input', 'select', 'textarea'].map((name) => {
      const el = document.body.appendChild(document.createElement(name))
      const font = getComputedStyle(el).fontFamily
      el.remove()
      return font
    }),
  )
  expect(new Set(native)).toEqual(new Set([body]))
  await expect(page.locator('.device-card').first()).toBeVisible()
  const cardFonts = await page
    .locator('.device-card')
    .first()
    .evaluate((card) =>
      [...card.querySelectorAll('*')].map((el) => getComputedStyle(el).fontFamily),
    )
  expect(cardFonts.some((font) => font.includes('monospace'))).toBe(true)
})
