import type { Page } from '@playwright/test'
import type { DeviceSnapshot } from '../../src/stores/websocket'

// Devices for e2e runs without a Talos backend: what the dashboard's socket sends, and one
// connected device for the monitoring page. Register them after the stub that closes sockets.

const snapshot = (
  model: string,
  slaveId: number,
  type: string,
  values: Record<string, number>,
): DeviceSnapshot => ({
  device_id: `${model}_${slaveId}`,
  model,
  slave_id: slaveId,
  type,
  is_online: true,
  sampling_datetime: '2026-12-18T09:30:00+08:00',
  values,
})

export const DASHBOARD_DEVICES = [
  snapshot('TECO_VFD', 2, 'inverter', { HZ: 48, KW: 11.2, VOLTAGE: 380, CURRENT: 21.4 }),
  snapshot('HITACHI_CH', 7, 'chiller', { KW: 85, TEMP_IN: 12.1, TEMP_OUT: 7.2 }),
  snapshot('DAE_PM210', 5, 'power_meter', { KW: 33.1, KWH: 120345, VOLTAGE: 381, CURRENT: 52 }),
]

export async function serveDashboard(page: Page) {
  await page.routeWebSocket(/\/api\/monitoring\/subscribe\/dashboard/, (ws) => {
    for (const device of DASHBOARD_DEVICES) ws.send(JSON.stringify(device))
  })
}

export const MONITORED_DEVICE = 'TECO_VFD_2'

/** /monitor can connect to MONITORED_DEVICE, an inverter that takes writes. */
export async function serveMonitoredDevice(page: Page) {
  await page.route(
    (url) => url.pathname === '/api/devices/',
    (route) => route.fulfill({ json: { devices: [{ device_id: MONITORED_DEVICE }] } }),
  )
  await page.routeWebSocket(/\/api\/monitoring\/device\//, (ws) => {
    ws.send(JSON.stringify({ type: 'connection_status', status: 'connected' }))
    ws.send(
      JSON.stringify({
        type: 'data',
        device_id: MONITORED_DEVICE,
        timestamp: '2026-12-18T09:30:00+08:00',
        data: { RW_HZ: { value: 48, unit: 'Hz' }, KW: { value: 11.2 }, RW_ON_OFF: { value: 1 } },
      }),
    )
  })
}

/** Picks MONITORED_DEVICE on /monitor and connects, whatever the language. */
export async function connectMonitoredDevice(page: Page) {
  const form = page.locator('.connection-control .el-form')
  await form.locator('.el-select').first().click()
  await page.getByRole('option', { name: MONITORED_DEVICE }).click()
  await form.locator('.el-button--primary').click()
}
