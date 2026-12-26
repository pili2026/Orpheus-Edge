/// <reference lib="dom" />
import { test, expect, type Locator, type Page } from '@playwright/test'
import type { ModbusConfig, ModbusDevice } from '../src/api/modbusConfig'
import en from '../src/i18n/locales/en'
import zhTW from '../src/i18n/locales/zh-TW'
import { settle, settleAnimations, stubBackend } from './fixtures/pageFit'
import { LONG_PORT, modbusConfigResponse, serveModbusConfig } from './fixtures/settings'

// Editing a device: every note is shown whole at every width, the buttons below it can be
// reached, and Save sends the selected bus.

const deviceOf = (name: string, slaveId: number, serial: Partial<ModbusDevice>): ModbusDevice => ({
  model: 'DAE_PM210',
  type: 'power_meter',
  model_file: 'driver/DAE_PM210.yml',
  slave_id: slaveId,
  bus: null,
  port: null,
  baudrate: null,
  timeout: null,
  modes: { name },
  ...serial,
})

const OWN_PORT = deviceOf('Own port', 1, { port: LONG_PORT, baudrate: 115200, timeout: 0.5 })

const CASES = [
  { device: OWN_PORT, note: 'usesBusAfterSave', canSave: true },
  {
    device: deviceOf('Own baud rate', 2, { bus: 'rtu0', baudrate: 19200 }),
    note: 'changesBusAfterSave',
    canSave: true,
  },
  {
    device: deviceOf('No match', 3, { port: LONG_PORT, baudrate: 4800 }),
    note: 'noMatchingBus',
    canSave: false,
  },
  { device: deviceOf('Unknown bus', 4, { bus: 'gone' }), note: 'unknownBus', canSave: false },
  { device: deviceOf('Neither', 5, {}), note: 'noSerialSettings', canSave: false },
  { device: deviceOf('Named bus', 6, { bus: 'rtu0' }), note: null, canSave: true },
] as const

const CONFIG: ModbusConfig = {
  ...modbusConfigResponse,
  buses: {
    ...modbusConfigResponse.buses,
    fast: { name: 'fast', port: '/dev/ttyUSB0', baudrate: 19200, timeout: 1 },
  },
  devices: CASES.map(({ device }) => device),
}

async function openDevices(page: Page, language: string) {
  await page.addInitScript((saved) => localStorage.setItem('language', saved), language)
  await stubBackend(page)
  await serveModbusConfig(page)
  await page.route(
    (url) => url.pathname === '/api/config/modbus',
    (route) => route.fulfill({ json: CONFIG }),
  )
  await page.goto('/config/modbus')
  await settle(page)
  await page.locator('#tab-devices').click()
}

async function openEdit(page: Page, name: string, edit: string) {
  await page
    .locator('#pane-devices .config-record, #pane-devices .el-table__body-wrapper tbody tr')
    .filter({ hasText: name })
    .getByRole('button', { name: edit })
    .click()
  const dialog = page.locator('.el-dialog', { has: page.locator('.modes-section') })
  await expect(dialog).toBeVisible()
  await settleAnimations(page)
  return dialog
}

/** Texts below the root that reach out of it, or that an element between cuts off. */
const cutOffTexts = (root: Locator) =>
  root.evaluate((dialog) => {
    const problems: string[] = []
    const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(node)
      const text = range.getBoundingClientRect()
      if (text.width === 0) continue
      for (let el = node.parentElement; el; el = el === dialog ? null : el.parentElement) {
        const style = getComputedStyle(el)
        const cuts = el === dialog || style.overflowX !== 'visible' || style.overflowY !== 'visible'
        const box = el.getBoundingClientRect()
        const isInside =
          text.left >= box.left - 0.5 &&
          text.right <= box.right + 0.5 &&
          text.top >= box.top - 0.5 &&
          text.bottom <= box.bottom + 0.5
        // One-line truncation is a decision, as for the selected bus; it ends the search upwards.
        if (style.textOverflow === 'ellipsis') break
        if (cuts && !isInside) {
          problems.push(`"${node.textContent!.trim()}" in .${el.className}`)
        }
      }
    }
    return problems
  })

/** After scrolling to it, the middle of the button is the button and not something above it. */
async function expectReachable(button: Locator, name: string) {
  await button.scrollIntoViewIfNeeded()
  await expect.soft(button, name).toBeInViewport({ ratio: 1 })
  const isOnTop = await button.evaluate((el) => {
    const box = el.getBoundingClientRect()
    return el.contains(
      document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
    )
  })
  expect.soft(isOnTop, `${name} is not covered`).toBe(true)
}

/** The one note with this message, its values filled in; no note for null. */
async function expectNote(dialog: Locator, message: string | null, name: string) {
  const notes = dialog.locator('.el-alert')
  await expect.soft(notes, `${name}: notes`).toHaveCount(message === null ? 0 : 1)
  if (message === null) return
  const shown = squeeze(await notes.textContent())
  // The fixed start of the message; the rest carries values.
  expect.soft(shown.startsWith(squeeze(message.split('{')[0]!)), `${name}: ${shown}`).toBe(true)
  expect.soft(shown, `${name}: every value is filled in`).not.toMatch(/[{}]/)
}

const squeeze = (text: string | null) => text!.replace(/\s+/g, ' ').trim()

for (const { language, messages } of [
  { language: 'zh-TW', messages: zhTW },
  { language: 'en', messages: en },
]) {
  test(`every note is whole and the buttons can be reached, in ${language}`, async ({ page }) => {
    await openDevices(page, language)

    for (const { device, note, canSave } of CASES) {
      const name = String(device.modes.name)
      const dialog = await openEdit(page, name, messages.config.bus.edit)

      await expectNote(dialog, note && messages.config.device[note], name)
      await expect
        .soft(dialog.getByText(messages.config.device.fixedInEdit), `${name}: hint`)
        .toBeVisible()
      expect.soft(await cutOffTexts(dialog), `${name}: texts cut off`).toEqual([])

      const save = dialog.getByRole('button', { name: messages.config.common.save })
      const cancel = dialog.getByRole('button', { name: messages.config.common.cancel })
      await expect.soft(save, `${name}: Save`).toBeEnabled({ enabled: canSave })
      await expectReachable(save, `${name}: Save`)
      await expectReachable(cancel, `${name}: Cancel`)
      await cancel.click()
      await expect(dialog).toBeHidden()
    }
  })
}

test('saving a device with its own port sends the selected bus and the new name', async ({
  page,
}) => {
  await openDevices(page, 'en')
  const bodies: unknown[] = []
  await page.route(
    (url) => url.pathname === '/api/config/modbus/devices',
    (route) => {
      bodies.push(route.request().postDataJSON())
      return route.fulfill({ json: { status: 'success' } })
    },
  )

  const dialog = await openEdit(page, 'Own port', en.config.bus.edit)
  await dialog.getByPlaceholder(en.config.device.modes.namePlaceholder).fill('Main meter')
  await dialog.getByRole('button', { name: en.config.common.save }).click()
  await expect(dialog).toBeHidden()

  expect(bodies).toEqual([
    {
      model: OWN_PORT.model,
      type: OWN_PORT.type,
      model_file: OWN_PORT.model_file,
      slave_id: OWN_PORT.slave_id,
      bus: 'rtu1',
      modes: { name: 'Main meter' },
    },
  ])
})
