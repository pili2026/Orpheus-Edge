import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import DashboardView from '@/views/DashboardView.vue'
import DeviceCard from '@/components/DeviceCard.vue'
import { useWebSocketStore } from '@/stores/websocket'
import zhTW from '@/i18n/locales/zh-TW'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'

// The dashboard over the real store and a fake socket. The store outlives the page, so the page
// can be opened with devices already present.

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

enableAutoUnmount(afterEach)

const sendDevice = (id: string) =>
  FakeWebSocket.last.serverMessage({
    device_id: id,
    model: id,
    slave_id: 1,
    type: 'inverter',
    is_online: true,
    sampling_datetime: '2026-01-01T00:00:00Z',
    values: { KW: 1 },
  })

const openPage = () => mount(DashboardView, { global: { plugins: [ElementPlus] } })
const shownDevices = (page: ReturnType<typeof openPage>) =>
  page.findAllComponents(DeviceCard).map((card) => card.props('device').deviceId)

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  FakeWebSocket.instances = []
  vi.stubGlobal('WebSocket', FakeWebSocket)
  for (const level of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation(() => {})
  }
  useWebSocketStore().connect()
  FakeWebSocket.last.serverOpen()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('shows the devices that are already there, and logs no error', async () => {
  sendDevice('A')
  sendDevice('B')
  const page = openPage()
  await flushPromises()

  expect(shownDevices(page)).toEqual(['A', 'B'])
  expect(console.error).not.toHaveBeenCalled()
  // Vue reports an error thrown in a watcher as a warning outside production.
  expect(console.warn).not.toHaveBeenCalled()
})

it('shows devices that arrive after the page has opened', async () => {
  const page = openPage()
  await flushPromises()
  expect(shownDevices(page)).toEqual([])

  sendDevice('A')
  await flushPromises()
  sendDevice('B')
  await flushPromises()
  expect(shownDevices(page)).toEqual(['A', 'B'])
})

it('has no refresh button', async () => {
  sendDevice('A')
  const page = openPage()
  await flushPromises()

  expect(page.find('.controls').exists()).toBe(true)
  expect(page.findAll('button').map((b) => b.text())).not.toContain(zhTW.common.refresh)
})
