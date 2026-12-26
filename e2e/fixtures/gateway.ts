import type { Page } from '@playwright/test'
import type { MqttConfig, MqttConfigPatchResult, MqttStatus } from '../../src/api/mqtt'
import type { ProvisionCurrentConfig } from '../../src/types/provision'

// The gateway's own settings, which /config/mqtt and /provision show, for e2e runs without a
// Talos backend. Register them after the blanket 503 stub: Playwright tries the newest route first.

export const mqttConfigResponse: MqttConfig = {
  enabled: true,
  broker: {
    host: 'mqtt.example.com',
    port: 8883,
    tls: {
      enabled: true,
      ca_cert_path: '/etc/ssl/certs/mqtt_ca.crt',
      insecure_skip_verify: false,
    },
  },
  credentials: {
    username: 'gateway-demo-01',
    password_configured: true,
    gateway_id: 'gateway-demo-01',
    registered: true,
  },
  client: { client_id: 'gateway-demo-01', clean_session: false, keepalive_sec: 60 },
  reconnect: {},
  qos: {},
  topics: { base_prefix: 'talos' },
  outbox: {},
  status: {},
  event: { enabled: true },
  telemetry: { enabled: true },
}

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
 * PATCH /api/mqtt/config, which answers with the configuration after the change.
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
      const json: MqttConfigPatchResult = {
        success: true,
        requires_restart: true,
        effective_config: { ...mqttConfigResponse, ...route.request().postDataJSON() },
      }
      return route.fulfill({ json })
    },
  )
}
