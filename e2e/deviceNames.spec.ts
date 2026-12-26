import { test, expect } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { modbusConfigResponse, serveModbusConfig } from './fixtures/settings'
import { expectTextsWhole } from './fixtures/wholeText'

// The device dialog shows a long model and driver file name whole, read with their labels.

const DEVICE = {
  model: 'LEADING_LWF126_240SV',
  type: 'chiller',
  model_file: 'driver/LEADING_LWF126_240SV.yml',
  slave_id: 51,
  bus: 'rtu0',
  port: null,
  baudrate: null,
  timeout: null,
  modes: {},
}

for (const { language, messages } of [
  { language: 'zh-TW', messages: zhTW.config },
  { language: 'en', messages: en.config },
]) {
  test(`the model and driver file are whole, in ${language}`, async ({ page }) => {
    await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
    await stubBackend(page)
    await serveModbusConfig(page)
    await page.route(
      (url) => url.pathname === '/api/config/modbus',
      (route) => route.fulfill({ json: { ...modbusConfigResponse, devices: [DEVICE] } }),
    )
    await page.goto('/config/modbus')
    await settle(page)
    await page.locator('#tab-devices').click()
    await page.locator('#pane-devices').getByRole('button', { name: messages.bus.edit }).click()
    const dialog = page.locator('.el-dialog', { has: page.locator('.modes-section') })
    await expect(dialog).toBeVisible()
    await settleAnimations(page)

    for (const [label, value] of [
      [messages.device.model, DEVICE.model],
      [messages.device.driverFile, DEVICE.model_file],
    ] as const) {
      const group = dialog.getByRole('group', { name: label, exact: true })
      await expect.soft(group.getByText(value, { exact: true }), label).toBeVisible()
    }
    await expectTextsWhole(dialog, 'device dialog')
  })
}
