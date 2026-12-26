import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import type { MqttConfig } from '@/api/mqtt'
import en from '@/i18n/locales/en'
import i18n from '@/i18n'
import { useMqttStore } from '@/stores/mqtt'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import MqttConfigView from '@/views/config/MqttConfigView.vue'

// Saving the MQTT settings over the real store, with the answer Talos gives.

const { get, patch } = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get, patch } }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: vi.fn() }),
}))

enableAutoUnmount(afterEach)

const configOf = (host: string): MqttConfig => ({
  enabled: true,
  broker: {
    host,
    port: 8883,
    tls: { enabled: true, ca_cert_path: '/ca.crt', insecure_skip_verify: false },
  },
  credentials: {
    username: 'gateway-01',
    password_configured: true,
    gateway_id: 'gateway-01',
    registered: true,
  },
  client: { client_id: 'gateway-01', clean_session: false, keepalive_sec: 60 },
  reconnect: {},
  qos: {},
  topics: { base_prefix: 'talos' },
  outbox: {},
  status: {},
  event: { enabled: true },
  telemetry: { enabled: true },
})
const answer = (requiresRestart: boolean) => ({
  data: {
    success: true,
    requires_restart: requiresRestart,
    effective_config: configOf('stored.example.com'),
  },
})

let media: MatchMediaStub
beforeEach(() => {
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  get.mockImplementation(async (url: string) => ({
    data: url === '/mqtt/config' ? configOf('old.example.com') : {},
  }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  media.uninstall()
  vi.unstubAllGlobals()
})

it('keeps the password state and the user name, shows what was stored and disables Save', async () => {
  patch.mockResolvedValue(answer(true))
  const wrapper = mount(MqttConfigView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  const field = (label: string) =>
    wrapper
      .findAll('.el-form-item')
      .find((item) => item.find('.el-form-item__label').text() === label)!
  const isSaveDisabled = () =>
    wrapper.get('[data-testid="save-btn"]').attributes('disabled') !== undefined

  await field(en.config.mqtt.brokerHost).find('input').setValue('new.example.com')
  expect(isSaveDisabled()).toBe(false)
  await wrapper.get('[data-testid="save-btn"]').trigger('click')
  await flushPromises()

  expect(patch).toHaveBeenCalledTimes(1)
  expect(field(en.config.mqtt.passwordConfigured).find('.el-tag').text()).toBe(
    en.config.mqtt.configured,
  )
  expect(field(en.config.mqtt.username).find('input').element.value).toBe('gateway-01')
  expect(field(en.config.mqtt.brokerHost).find('input').element.value).toBe('stored.example.com')
  expect(isSaveDisabled()).toBe(true)
  expect(wrapper.text()).toContain(en.config.mqtt.restartRequired)
})

it('asks for a restart when the answer does, and a later save does not take that back', async () => {
  const store = useMqttStore()
  patch.mockResolvedValue(answer(false))
  await store.saveConfig({ enabled: true })
  expect(store.config).toEqual(configOf('stored.example.com'))
  expect(store.restartRequired).toBe(false)

  patch.mockResolvedValue(answer(true))
  await store.saveConfig({ enabled: true })
  expect(store.restartRequired).toBe(true)

  patch.mockResolvedValue(answer(false))
  await store.saveConfig({ enabled: true })
  expect(store.restartRequired).toBe(true)
})
