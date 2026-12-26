import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import i18n from '@/i18n'
import type { MqttStatus } from '@/api/mqtt'
import MqttConfigView from '@/views/config/MqttConfigView.vue'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import { formatLocalizedDateTime } from '@/utils/formatter'

// The three times of Runtime Status, over the real store, under the names Talos sends.

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useRoute: () => ({ query: {} }),
}))

enableAutoUnmount(afterEach)

let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(1366)
})
afterAll(() => {
  media.uninstall()
})
beforeEach(() => {
  setActivePinia(createPinia())
})

const TIMES = {
  last_connect_at: '2026-01-02T09:12:05.123456+08:00',
  last_disconnect_at: '2026-01-02T09:11:48.000001+08:00',
  last_status_publish_at: '2026-01-02T18:59:30.500000+08:00',
}
const NO_TIMES = { last_connect_at: null, last_disconnect_at: null, last_status_publish_at: null }

async function shownTimes(times: typeof TIMES | typeof NO_TIMES) {
  const status: MqttStatus = {
    registered: true,
    connected: true,
    service_registered: true,
    ...times,
  }
  get.mockImplementation(async (url: string) => {
    if (url === '/mqtt/status') return { data: status }
    throw new Error(`no answer for ${url}`)
  })
  const wrapper = mount(MqttConfigView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  const labels = i18n.global.messages.value[i18n.global.locale.value].config.mqtt
  const rows = wrapper.findAll('.status-grid > div').map((row) => row.text())
  return [labels.lastConnect, labels.lastDisconnect, labels.lastStatusPublish].map((label) => {
    const row = rows.find((text) => text.startsWith(`${label}:`))
    expect(row, `row "${label}"`).toBeDefined()
    return row!.slice(label.length + 1).trim()
  })
}

it.each(['zh-TW', 'en'] as const)('shows each time in the conventions of %s', async (language) => {
  i18n.global.locale.value = language
  expect(await shownTimes(TIMES)).toEqual([
    formatLocalizedDateTime(TIMES.last_connect_at, language),
    formatLocalizedDateTime(TIMES.last_disconnect_at, language),
    formatLocalizedDateTime(TIMES.last_status_publish_at, language),
  ])
})

it('shows "-" for a time that has not happened', async () => {
  expect(await shownTimes(NO_TIMES)).toEqual(['-', '-', '-'])
})
