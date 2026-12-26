import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElOption } from 'element-plus'
import i18n from '@/i18n'
import DeviceDialog from '@/components/config/DeviceDialog.vue'
import DeviceDetailView from '@/views/DeviceDetailView.vue'
import ModbusConfigView from '@/views/config/ModbusConfigView.vue'
import { useWebSocketStore } from '@/stores/websocket'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The Modbus page, the device dialog and the device page show the same name for a device type.

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))
// jsdom has no canvas for the device page's chart to draw on.
vi.mock('echarts', () => ({
  init: () => ({ setOption: () => {}, clear: () => {}, dispose: () => {} }),
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { deviceId: 'D_7' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

enableAutoUnmount(afterEach)

const CASES = [
  ['inverter', 'zh-TW', '變頻器'],
  ['inverter', 'en', 'Inverter'],
  ['ai_module', 'zh-TW', '類比輸入模組'],
  ['ai_module', 'en', 'AI Module'],
  ['flow_meter', 'zh-TW', '流量計'],
  ['flow_meter', 'en', 'Flow Meter'],
  ['chiller', 'zh-TW', '冰機'],
  ['chiller', 'en', 'Chiller'],
  ['heat_pump', 'zh-TW', 'heat_pump'],
  ['heat_pump', 'en', 'heat_pump'],
] as const

const deviceOf = (type: string) => ({
  model: 'M',
  type,
  model_file: 'driver/m.yml',
  slave_id: 7,
  bus: 'rtu0',
  port: null,
  baudrate: null,
  timeout: null,
  modes: {},
})
const driverOf = (type: string) => ({ model: `M_${type}`, type, description: '', file_path: 'm' })

let media: MatchMediaStub

beforeEach(() => {
  // A phone, where the Modbus page shows devices as cards: jsdom lays out no table rows.
  media = installMatchMedia(390)
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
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

const global = { plugins: [ElementPlus] }
/** The dialog's body in place, without the teleport and the transition. */
const OpenDialog = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.default?.()),
})

async function modbusPageTypes(type: string) {
  get.mockResolvedValue({
    data: { buses: { rtu0: { port: 'p', baudrate: 9600, timeout: 1 } }, devices: [deviceOf(type)] },
  })
  const wrapper = mount(ModbusConfigView, {
    global: { ...global, stubs: { DeviceDialog: true, BackupDialog: true } },
  })
  await flushPromises()
  return wrapper.findAll('.config-record .el-tag').map((tag) => tag.text())
}

async function dialogTypes(type: string) {
  get.mockResolvedValue({ data: { drivers: [driverOf(type)] } })
  const wrapper = mount(DeviceDialog, {
    props: { visible: false, isEdit: true, device: deviceOf(type) },
    global: { ...global, stubs: { ElDialog: OpenDialog } },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  const label = i18n.global.t('config.device.type')
  return wrapper
    .findAll('.el-form-item')
    .filter((item) => item.find('.el-form-item__label').text() === label)
    .map((item) => item.find('.el-tag').text())
}

async function devicePage(type: string) {
  get.mockResolvedValue({ data: { buses: {}, devices: [] } })
  const store = useWebSocketStore()
  store.connect()
  FakeWebSocket.last.serverOpen()
  const wrapper = mount(DeviceDetailView, { global })
  FakeWebSocket.last.serverMessage({
    device_id: 'D_7',
    model: 'M',
    slave_id: 7,
    type,
    is_online: true,
    sampling_datetime: '2026-01-01T00:00:00Z',
    values: { KW: 1 },
  })
  await flushPromises()
  return wrapper
}

describe('one name per device type', () => {
  it.each(CASES)('%s in %s is "%s" on every page', async (type, language, name) => {
    i18n.global.locale.value = language
    expect(await modbusPageTypes(type)).toEqual([name])
    expect(await dialogTypes(type)).toEqual([name])
    const info = (await devicePage(type)).find('.info-card')
    expect(info.findAll('.el-descriptions__content').map((cell) => cell.text())).toContain(name)
  })
})

describe('type list of the device dialog', () => {
  it.each([
    ['zh-TW', ['流量計', '冰機']],
    ['en', ['Flow Meter', 'Chiller']],
  ] as const)('offers flow meters and chillers (%s)', async (language, names) => {
    i18n.global.locale.value = language
    get.mockResolvedValue({ data: { drivers: [driverOf('flow_meter'), driverOf('chiller')] } })
    const wrapper = mount(DeviceDialog, {
      props: { visible: false },
      global: { ...global, stubs: { ElDialog: OpenDialog } },
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    await wrapper.find('.el-select__wrapper').trigger('click')
    await flushPromises()

    const options = wrapper.findAllComponents(ElOption).map((option) => option.props())
    const offered = options.filter(({ value }) => value === 'flow_meter' || value === 'chiller')
    expect(offered.map(({ label }) => label)).toEqual(names)
  })
})

it('the device page has no refresh button', async () => {
  const wrapper = await devicePage('inverter')
  expect(wrapper.find('.params-card').exists()).toBe(true)
  expect(wrapper.find('.params-card button').exists()).toBe(false)
})
