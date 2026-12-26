import { test, expect, type Locator, type Page } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { mqttConfigResponse, provisionConfigResponse, serveGateway } from './fixtures/gateway'
import { iconAndTextShareALine, labelsAboveFields, outsideTheirCard } from './fixtures/geometry'
import { expectPageFits, settle, stubBackend } from './fixtures/pageFit'

// /config/mqtt and /provision with a registered gateway's data, in both languages and at every
// width. Without data their forms and buttons do not render, or render empty.

const LOCALES = [
  { language: 'zh-TW', messages: zhTW },
  { language: 'en', messages: en },
]

/**
 * The narrowest a field's own text area may be: about 20 characters for a text, and 5 digits for a
 * number, which has its buttons beside it.
 */
const MIN_TEXT_WIDTH_PX = 160
const MIN_NUMBER_WIDTH_PX = 50

const isPhone = (projectName: string) => projectName.startsWith('phone')

/** The text areas of the matched fields, inside their padding, that are narrower than `minPx`. */
const narrowerThan = (inputs: Locator, minPx: number) =>
  inputs.evaluateAll(
    (els, min) =>
      els
        .map((el) => {
          const style = getComputedStyle(el)
          const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
          return { value: (el as HTMLInputElement).value, width: el.clientWidth - padding }
        })
        .filter(({ width }) => width < min),
    minPx,
  )

async function expectFormReadable(form: Locator, fields: { texts: number; numbers: number }) {
  const texts = form.locator('.el-input:not(.el-input-number .el-input) .el-input__inner')
  const numbers = form.locator('.el-input-number .el-input__inner')
  await expect(texts).toHaveCount(fields.texts)
  await expect(numbers).toHaveCount(fields.numbers)
  expect.soft(await narrowerThan(texts, MIN_TEXT_WIDTH_PX), 'narrow text fields').toEqual([])
  expect.soft(await narrowerThan(numbers, MIN_NUMBER_WIDTH_PX), 'narrow number fields').toEqual([])
  expect
    .soft(
      await outsideTheirCard(
        form.locator('.el-form-item, .el-input, .el-input-number, .el-switch, .el-button'),
      ),
      'outside the card',
    )
    .toEqual([])
}

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await settle(page)
}

for (const { language, messages } of LOCALES) {
  test.describe(`in ${language}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
      await stubBackend(page)
      await serveGateway(page)
    })

    test('/config/mqtt with data fits, and its form can be read', async ({ page }, testInfo) => {
      await openPage(page, '/config/mqtt')
      const form = page.locator('.mqtt-config-page .el-form')
      await expect(form.locator('.el-input__inner').first()).toHaveValue(
        mqttConfigResponse.broker.host,
      )

      await expectPageFits(page, '/config/mqtt')
      await expectFormReadable(form, { texts: 5, numbers: 2 })
      expect(new Set(await labelsAboveFields(form))).toEqual(
        new Set([isPhone(testInfo.project.name)]),
      )
    })

    test('Runtime Status is one column on a phone, inside its card', async ({ page }, testInfo) => {
      await openPage(page, '/config/mqtt')
      const rows = page.locator('.status-grid > div')
      await expect(rows).toHaveCount(8)
      const lefts = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x))
      expect(new Set(lefts).size).toBe(isPhone(testInfo.project.name) ? 1 : 2)
      expect(await outsideTheirCard(rows)).toEqual([])
    })

    test('/provision with data fits, and its form can be read', async ({ page }, testInfo) => {
      await openPage(page, '/provision')
      const form = page.locator('.provision-settings .el-form')
      await expect(form.locator('.el-input__inner').first()).toHaveValue(
        provisionConfigResponse.hostname,
      )

      await expectPageFits(page, '/provision')
      await expectFormReadable(form, { texts: 1, numbers: 1 })
      expect(new Set(await labelsAboveFields(form))).toEqual(
        new Set([isPhone(testInfo.project.name)]),
      )
      const last = page.getByRole('button', {
        name: messages.provision.mqttRegistration.openMqttConfig,
      })
      await expect(last).toBeVisible()
      expect(await outsideTheirCard(page.locator('.config-card .el-button'))).toEqual([])
    })

    test('/provision fits at 768 px, the narrowest width with labels beside the fields', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 768, height: 1024 })
      await openPage(page, '/provision')
      const form = page.locator('.provision-settings .el-form')
      await expectPageFits(page, '/provision at 768 px')
      await expectFormReadable(form, { texts: 1, numbers: 1 })
      expect(new Set(await labelsAboveFields(form))).toEqual(new Set([false]))
    })

    test('the danger zone tag holds its icon and text on one line', async ({ page }) => {
      await openPage(page, '/provision')
      const tag = page.locator('.reboot-card .el-card__header .el-tag')
      await expect(tag).toHaveText(messages.provision.dangerZone)
      expect(await iconAndTextShareALine(tag)).toBe(true)
    })
  })
}
