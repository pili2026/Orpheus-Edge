import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import en from '@/i18n/locales/en'
import i18n from '@/i18n'
import DeviceDetailView from '@/views/DeviceDetailView.vue'
import { useWebSocketStore } from '@/stores/websocket'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The device page over the real dashboard store: its chart, which lives as long as its container,
// and the serial port, which comes from the Modbus configuration.

interface FakeChart {
  container: HTMLElement
  isDisposed: boolean
  setOption: ReturnType<typeof vi.fn>
}

const { get, charts } = vi.hoisted(() => ({ get: vi.fn(), charts: [] as FakeChart[] }))
vi.mock('@/api/client', () => ({ default: { get } }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { deviceId: 'TECO_VFD_2' } }),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('echarts', () => ({
  init: (container: HTMLElement) => {
    const chart = {
      container,
      isDisposed: false,
      setOption: vi.fn(),
      clear: vi.fn(),
      dispose: () => {
        chart.isDisposed = true
      },
    }
    charts.push(chart)
    return chart
  },
}))

enableAutoUnmount(afterEach)

let media: MatchMediaStub

beforeEach(() => {
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  FakeWebSocket.instances = []
  charts.length = 0
  get.mockReset()
  get.mockResolvedValue({ data: { buses: {}, devices: [] } })
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  media.uninstall()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const connect = () => {
  const store = useWebSocketStore()
  store.connect()
  FakeWebSocket.last.serverOpen()
  return store
}
const sendDevice = async () => {
  FakeWebSocket.last.serverMessage({
    device_id: 'TECO_VFD_2',
    model: 'TECO_VFD',
    slave_id: 2,
    type: 'inverter',
    is_online: true,
    sampling_datetime: '2026-01-01T00:00:00Z',
    values: { HZ: 48 },
  })
  await flushPromises()
}
const mountPage = async () => {
  const wrapper = mount(DeviceDetailView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}
const liveCharts = () => charts.filter((chart) => !chart.isDisposed)

describe('the trend chart', () => {
  it('appears with a device that arrives after the page opened', async () => {
    connect()
    const wrapper = await mountPage()
    expect(charts).toHaveLength(0)

    await sendDevice()
    expect(charts).toHaveLength(1)
    expect(wrapper.element.contains(charts[0]!.container)).toBe(true)
    expect(charts[0]!.setOption).toHaveBeenCalled()

    await sendDevice()
    expect(charts).toHaveLength(1)
  })

  it('is created once for a device that is there when the page opens', async () => {
    connect()
    await sendDevice()
    await mountPage()
    expect(charts).toHaveLength(1)
    expect(liveCharts()).toHaveLength(1)
  })

  it('is replaced when the device goes away and comes back', async () => {
    const store = connect()
    await sendDevice()
    const wrapper = await mountPage()

    store.disconnect()
    await flushPromises()
    expect(wrapper.find('.chart-card').exists()).toBe(false)
    expect(liveCharts()).toHaveLength(0)

    connect()
    await sendDevice()
    expect(charts).toHaveLength(2)
    expect(liveCharts()).toEqual([charts[1]])
    expect(wrapper.element.contains(charts[1]!.container)).toBe(true)
  })

  it('is disposed of with the page', async () => {
    connect()
    const wrapper = await mountPage()
    await sendDevice()
    expect(liveCharts()).toHaveLength(1)
    wrapper.unmount()
    expect(liveCharts()).toHaveLength(0)
  })
})

describe('the serial port', () => {
  const BUSES = { rtu0: { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 } }
  const configOf = (bus: string | null, port: string | null) => ({
    data: { buses: BUSES, devices: [{ model: 'TECO_VFD', slave_id: 2, bus, port }] },
  })

  const shownPort = async () => {
    connect()
    const wrapper = await mountPage()
    await sendDevice()
    const info = wrapper.find('.info-card')
    const labels = info.findAll('.el-descriptions__label').map((cell) => cell.text())
    return info.findAll('.el-descriptions__content')[labels.indexOf(en.config.bus.port)]!.text()
  }

  it.each([
    ['on a bus', 'rtu0', null, '/dev/ttyUSB0'],
    ['with its own port', null, '/dev/ttyUSB1', '/dev/ttyUSB1'],
    ['with both, where its own port wins', 'rtu0', '/dev/ttyUSB1', '/dev/ttyUSB1'],
    ['with neither', null, null, en.common.notAvailable],
  ])('of a device %s', async (_, bus, port, shown) => {
    get.mockResolvedValue(configOf(bus, port))
    expect(await shownPort()).toBe(shown)
  })

  it('is not available when the configuration cannot be read, without a message', async () => {
    const toast = vi.spyOn(ElMessage, 'error')
    get.mockRejectedValue(new Error('503'))
    expect(await shownPort()).toBe(en.common.notAvailable)
    expect(get).toHaveBeenCalledTimes(1)
    expect(toast).not.toHaveBeenCalled()
  })
})
