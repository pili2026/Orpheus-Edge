import { test, expect } from '@playwright/test'
import zhTW from '../src/i18n/locales/zh-TW'
import { mqttConfigResponse, serveGateway } from './fixtures/gateway'
import { settle, stubBackend } from './fixtures/pageFit'

test('the MQTT page after a save shows the stored settings and has nothing to save', async ({
  page,
}) => {
  const messages = zhTW.config.mqtt
  await stubBackend(page)
  await serveGateway(page)
  await page.goto('/config/mqtt')
  await settle(page)

  const field = (label: string) =>
    page.locator('.el-form-item').filter({ has: page.getByText(label, { exact: true }) })
  await field(messages.brokerHost).locator('input').fill('mqtt2.example.com')
  const save = page.getByTestId('save-btn')
  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByText(messages.restartRequired)).toBeVisible()

  await expect.soft(save).toBeDisabled()
  await expect.soft(field(messages.brokerHost).locator('input')).toHaveValue('mqtt2.example.com')
  await expect
    .soft(field(messages.username).locator('input'))
    .toHaveValue(mqttConfigResponse.credentials.username!)
  await expect
    .soft(field(messages.passwordConfigured).locator('.el-tag'))
    .toHaveText(messages.configured)
})
