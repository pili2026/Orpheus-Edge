import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useWebSocketStore } from '@/stores/websocket'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import DeviceDetailView from '@/views/DeviceDetailView.vue'

// The trend chart follows the selected parameters and the size of its container. The chart is
// the real one, drawing to SVG without a page, because jsdom has no canvas.

interface TestChart {
  container: HTMLElement
  resize: ReturnType<typeof vi.fn>
  getOption: () => Record<string, unknown>
}

const { charts } = vi.hoisted(() => ({ charts: [] as TestChart[] }))
vi.mock('@/api/client', () => ({
  default: { get: vi.fn(async () => ({ data: { buses: {}, devices: [] } })) },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { deviceId: 'TECO_VFD_2' } }),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('echarts', async () => {
  const actual = await vi.importActual<typeof import('echarts')>('echarts')
  return {
    init: (container: HTMLElement) => {
      const chart = actual.init(null, null, { renderer: 'svg', ssr: true, width: 600, height: 400 })
      charts.push(Object.assign(chart, { container, resize: vi.fn() }))
      return chart
    },
  }
})

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  targets = new Set<Element>()
  constructor(private readonly callback: () => void) {
    FakeResizeObserver.instances.push(this)
  }
  observe(target: Element) {
    this.targets.add(target)
  }
  unobserve(target: Element) {
    this.targets.delete(target)
  }
  disconnect() {
    this.targets.clear()
  }
  static of(target: Element) {
    return this.instances.filter((observer) => observer.targets.has(target))
  }
  report() {
    this.callback()
  }
}

enableAutoUnmount(afterEach)

let media: MatchMediaStub
beforeEach(() => {
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
  FakeResizeObserver.instances = []
  charts.length = 0
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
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
    values: { HZ: 48, KW: 11, CURRENT: 21, VOLTAGE: 220 },
  })
  await flushPromises()
}
const openPage = async () => {
  const store = connect()
  const wrapper = mount(DeviceDetailView, { global: { plugins: [ElementPlus] } })
  await sendDevice()
  const select = async (names: string[]) => {
    wrapper.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', names)
    await flushPromises()
  }
  return { store, wrapper, select }
}
const lines = () => {
  const { series } = charts.at(-1)!.getOption()
  // A removed series leaves an empty place.
  return Array.isArray(series) ? series.filter(Boolean).map((line) => line.name) : []
}

it('drops the line of a deselected parameter and keeps it away', async () => {
  const { select } = await openPage()
  expect(lines()).toEqual(['HZ', 'KW', 'CURRENT'])

  await select(['KW', 'CURRENT'])
  expect(lines()).toEqual(['KW', 'CURRENT'])
  await sendDevice()
  expect(lines()).toEqual(['KW', 'CURRENT'])
})

it('stays empty when the last parameter is deselected, until the user selects again', async () => {
  const { select } = await openPage()
  await select([])
  await sendDevice()
  expect(lines()).toEqual([])

  await select(['VOLTAGE'])
  expect(lines()).toEqual(['VOLTAGE'])
})

it('follows the size of its container, with one observer that ends with it', async () => {
  const { store, wrapper } = await openPage()
  const first = charts[0]!
  await sendDevice()
  expect(FakeResizeObserver.of(first.container)).toHaveLength(1)
  FakeResizeObserver.of(first.container)[0]!.report()
  expect(first.resize).toHaveBeenCalledTimes(1)

  store.disconnect()
  await flushPromises()
  expect(FakeResizeObserver.of(first.container)).toHaveLength(0)

  connect()
  await sendDevice()
  const second = charts[1]!
  expect(FakeResizeObserver.of(second.container)).toHaveLength(1)
  wrapper.unmount()
  expect(FakeResizeObserver.of(second.container)).toHaveLength(0)
})
