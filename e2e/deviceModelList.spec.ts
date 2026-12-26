import { test, expect } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { serveModbusConfig } from './fixtures/settings'

// The model list of the device dialog: as wide as its field, with every description in full.

const LONG_DESCRIPTION =
  'Water-cooled flooded screw chiller with two compressors, '.repeat(6) + 'X'.repeat(120)

const DRIVERS = [
  { model: 'LEADING_LWF126_240SV', type: 'chiller', description: LONG_DESCRIPTION },
  { model: 'EM330', type: 'power_meter', description: '' },
  { model: 'DAE_PM210', type: 'power_meter', description: 'Three-phase power meter' },
].map((driver) => ({ ...driver, file_path: `driver/${driver.model}.yml` }))

for (const { language, messages } of [
  { language: 'zh-TW', messages: zhTW },
  { language: 'en', messages: en },
]) {
  test(`the model list is as wide as its field and cuts no row off, in ${language}`, async ({
    page,
  }) => {
    await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
    await stubBackend(page)
    await serveModbusConfig(page)
    await page.route(
      (url) => url.pathname === '/api/config/modbus_drivers',
      (route) => route.fulfill({ json: { drivers: DRIVERS } }),
    )
    await page.goto('/config/modbus')
    await settle(page)
    await page.locator('#tab-devices').click()
    await page.getByRole('button', { name: messages.config.device.addDevice }).click()
    const field = page
      .locator('.el-dialog .el-form-item', { hasText: messages.config.device.selectModel })
      .locator('.el-select')
    await field.click()
    const list = page.locator('.el-select__popper', { has: page.locator('.driver-option') })
    await expect(list).toBeVisible()
    await settleAnimations(page)

    const [fieldBox, listBox] = [(await field.boundingBox())!, (await list.boundingBox())!]
    expect.soft(Math.abs(listBox.width - fieldBox.width), 'list and field width').toBeLessThan(1)
    expect.soft(Math.abs(listBox.x - fieldBox.x), 'list and field left edge').toBeLessThan(1)

    const rows = await list.locator('.el-select-dropdown__item').evaluateAll((items) =>
      items.map((item) => {
        const row = item.getBoundingClientRect()
        const model = item.querySelector('.driver-model')!.getBoundingClientRect()
        return {
          isCut: item.scrollHeight > item.clientHeight || item.scrollWidth > item.clientWidth,
          text: item.textContent!.replace(/\s+/g, ' ').trim(),
          spaceAbove: model.top - row.top,
          spaceBelow: row.bottom - model.bottom,
        }
      }),
    )
    expect(rows).toHaveLength(DRIVERS.length)
    expect.soft(rows.map((row) => row.isCut)).toEqual([false, false, false])
    expect.soft(rows[0]!.text).toContain(LONG_DESCRIPTION)
    // An empty description leaves the model alone in the middle of its row.
    expect.soft(Math.abs(rows[1]!.spaceBelow - rows[1]!.spaceAbove)).toBeLessThan(1.5)
  })
}
