import type { Page } from '@playwright/test'
import type { MqttStatus } from '../../src/api/mqtt'
import { answerMqttPatch, mqttConfigAnswer } from '../../src/test-utils/mqttConfigAnswer'
import type { ProvisionCurrentConfig } from '../../src/types/provision'

// The gateway's own settings, which /config/mqtt and /provision show, for e2e runs without a
// Talos backend. Register them after the blanket 503 stub: Playwright tries the newest route first.

export const mqttConfigResponse = mqttConfigAnswer

export const mqttStatusResponse: MqttStatus = {
  registered: true,
  connected: true,
  service_registered: true,
  last_connect_at: '2026-12-18T09:12:05.123456+08:00',
  last_disconnect_at: '2026-12-18T09:11:48.000001+08:00',
  last_status_publish_at: '2026-12-18T18:59:30.500000+08:00',
  last_status_publish_error: null,
  last_connection_error: null,
}

export const provisionConfigResponse: ProvisionCurrentConfig = {
  hostname: '00000000001',
  reverse_port: 8619,
  port_source: 'service',
}

/**
 * GET /api/mqtt/config, /api/mqtt/status and /api/provision/config of a registered gateway, and
 * PATCH /api/mqtt/config, which answers with the configuration after the change, or refuses a
 * field that Talos refuses.
 */
export async function serveGateway(page: Page) {
  for (const [path, json] of [
    ['/api/mqtt/config', mqttConfigResponse],
    ['/api/mqtt/status', mqttStatusResponse],
    ['/api/provision/config', provisionConfigResponse],
  ] as const) {
    await page.route(
      (url) => url.pathname === path,
      (route) => (route.request().method() === 'GET' ? route.fulfill({ json }) : route.fallback()),
    )
  }
  await page.route(
    (url) => url.pathname === '/api/mqtt/config',
    (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback()
      const { status, body } = answerMqttPatch(mqttConfigResponse, route.request().postDataJSON())
      return route.fulfill({ status, json: body })
    },
  )
}
