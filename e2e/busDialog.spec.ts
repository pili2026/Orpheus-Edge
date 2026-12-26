import { test, expect } from '@playwright/test'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { modbusConfigResponse, serveModbusConfig } from './fixtures/settings'
import { expectTextsWhole } from './fixtures/wholeText'

// The bus dialog: the timeout limits below their field, and the highest baud rate in full.

for (const { language, messages } of [
  { language: 'zh-TW', messages: zhTW.config },
  { language: 'en', messages: en.config },
]) {
  test(`the bus dialog is whole and keeps its values, in ${language}`, async ({ page }) => {
    await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
    await stubBackend(page)
    await serveModbusConfig(page)
    const bus = { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 921600, timeout: 1 }
    await page.route(
      (url) => url.pathname === '/api/config/modbus',
      (route) =>
        route.fulfill({ json: { ...modbusConfigResponse, buses: { rtu0: bus }, devices: [] } }),
    )
    const bodies: unknown[] = []
    await page.route(
      (url) => url.pathname === '/api/config/modbus/buses/rtu0',
      (route) => {
        bodies.push(route.request().postDataJSON())
        return route.fulfill({ json: { status: 'success' } })
      },
    )
    await page.goto('/config/modbus')
    await settle(page)
    await page.locator('#pane-buses').getByRole('button', { name: messages.bus.edit }).click()
    const dialog = page.locator('.el-dialog', { hasText: messages.bus.editBus })
    await expect(dialog).toBeVisible()
    await settleAnimations(page)

    const baudrate = dialog.getByRole('spinbutton').first()
    await expect(baudrate).toHaveValue('921600')
    const textRoom = await baudrate.evaluate((input) => input.clientWidth - input.scrollWidth)
    expect.soft(textRoom, 'baud rate cut off').toBeGreaterThanOrEqual(0)

    const hint = dialog.getByText(messages.bus.timeoutHint, { exact: true })
    await expect(hint).toBeVisible()
    const field = await dialog.locator('.el-input-number').last().boundingBox()
    const below = await hint.boundingBox()
    expect.soft(below!.y).toBeGreaterThanOrEqual(field!.y + field!.height)
    expect.soft(below!.x).toBeCloseTo(field!.x, 0)
    await expectTextsWhole(dialog, 'bus dialog')

    await dialog.getByPlaceholder(messages.bus.portPlaceholder).fill('/dev/ttyUSB1')
    await dialog.getByRole('button', { name: messages.common.save }).click()
    await expect(dialog).toBeHidden()
    expect(bodies).toEqual([{ port: '/dev/ttyUSB1', baudrate: 921600, timeout: 1 }])
  })
}
