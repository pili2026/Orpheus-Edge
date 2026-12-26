import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ModbusConfigView from '@/views/config/ModbusConfigView.vue'
import i18n from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { ModbusDevice } from '@/api/modbusConfig'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import { STUBS, DIRECTIVES, DeviceDialogStub, BackupDialogStub } from './configViewHarness'

// ==================== Bus and device lists on a phone ====================
//
// At xs both lists render as cards (ConfigRecordList), one per row, with the
// row's fields and the same edit and delete actions as the table; at sm and up
// the tables return.

const { confirm, message, axiosGet, axiosPost } = vi.hoisted(() => ({
  confirm: vi.fn(async (): Promise<unknown> => undefined),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  axiosGet: vi.fn(async (): Promise<unknown> => ({ data: {} })),
  axiosPost: vi.fn(async (): Promise<unknown> => ({ data: { success: true } })),
}))

vi.mock('@/api/client', () => ({ default: { get: axiosGet, post: axiosPost } }))
vi.mock('element-plus', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('element-plus')
  return { ...actual, ElMessage: message, ElMessageBox: { confirm } }
})

const configState = {
  config: ref<unknown>(null),
  metadata: ref<unknown>(null),
  devices: ref<ModbusDevice[]>([]),
  busList: ref<Array<{ name: string; port: string; baudrate: number; timeout: number }>>([]),
  isLoading: ref(false),
  error: ref<string | null>(null),
}
const configActions = {
  fetchConfig: vi.fn(async () => undefined),
  createOrUpdateBus: vi.fn(async () => undefined),
  deleteBus: vi.fn(async () => undefined),
  createOrUpdateDevice: vi.fn(async () => undefined),
  deleteDevice: vi.fn(async () => undefined),
  getDeviceDisplayName: (d: ModbusDevice) => `${d.model} #${d.slave_id}`,
}
const instanceActions = { fetchConfig: vi.fn(async () => undefined) }

vi.mock('@/stores/modbus_config', () => ({
  useConfigStore: () => ({ ...configState, ...configActions }),
}))
vi.mock('@/stores/config_io', () => ({
  useConfigIOStore: () => ({
    isImporting: ref(false),
    exportConfig: vi.fn(),
    importConfig: vi.fn(async () => undefined),
  }),
}))
vi.mock('@/stores/instance_config', () => ({
  useInstanceConfigStore: () => instanceActions,
}))

// One layout tier for the whole file (useBreakpoint is a module singleton): a phone.
let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(390)
})
afterAll(() => {
  media.uninstall()
})

enableAutoUnmount(afterEach)

const device: ModbusDevice = {
  model: 'SDM120',
  type: 'power_meter',
  model_file: 'sdm120.yaml',
  slave_id: 3,
  bus: 'bus1',
  port: null,
  baudrate: null,
  timeout: null,
  modes: {},
}

const mountView = () =>
  mount(ModbusConfigView, {
    global: {
      stubs: { ...STUBS, DeviceDialog: DeviceDialogStub, BackupDialog: BackupDialogStub },
      directives: DIRECTIVES,
    },
  })
type Wrapper = ReturnType<typeof mountView>

const card = (wrapper: Wrapper, listId: string) => {
  const cards = wrapper.findAll(`[data-testid="${listId}"] > li`)
  expect(cards).toHaveLength(1)
  return cards[0]!
}

const fieldValues = (wrapper: Wrapper, listId: string) =>
  Object.fromEntries(
    card(wrapper, listId)
      .findAll('.config-record-field')
      .map((field) => [field.find('dt').text(), field.find('dd').text()]),
  )

describe('ModbusConfigView on a phone', () => {
  const t = computed(() => i18n.global.messages.value[i18n.global.locale.value])

  beforeEach(() => {
    setActivePinia(createPinia())
    useUIStore().setLocale('en')
    vi.clearAllMocks()
    media.setWidth(390)
    configState.busList.value = [{ name: 'bus1', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 }]
    configState.devices.value = [device]
  })

  it('renders the bus and device lists as cards and no table', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="table"]').exists()).toBe(false)
    const bus = t.value.config.bus
    expect(card(wrapper, 'bus-records').find('.config-record-title').text()).toBe('bus1')
    expect(fieldValues(wrapper, 'bus-records')).toEqual({
      [bus.port]: '/dev/ttyUSB0',
      [bus.baudrate]: '9600',
      [bus.timeout]: '1',
      [bus.devices]: '1',
    })

    const labels = t.value.config.device
    expect(card(wrapper, 'device-records').find('.config-record-title').text()).toBe('SDM120 #3')
    expect(fieldValues(wrapper, 'device-records')).toMatchObject({
      [labels.model]: 'SDM120',
      [labels.slaveId]: '3',
      [labels.bus]: 'bus1',
    })
  })

  it('a device card edits and deletes its device like the table row', async () => {
    const wrapper = mountView()
    await flushPromises()

    const deviceCard = card(wrapper, 'device-records')
    const edit = deviceCard.findAll('button').find((b) => b.text() === t.value.config.bus.edit)
    await edit!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(DeviceDialogStub)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('device')).toEqual(device)

    await deviceCard.get('[data-testid="popconfirm-confirm"]').trigger('click')
    await flushPromises()
    expect(configActions.deleteDevice).toHaveBeenCalledWith('SDM120', 3, 'web-user')
  })

  it('a bus card edits and deletes its bus like the table row', async () => {
    const wrapper = mountView()
    await flushPromises()

    const busCard = card(wrapper, 'bus-records')
    const edit = busCard.findAll('button').find((b) => b.text() === t.value.config.bus.edit)
    await edit!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="dialog"]').attributes('data-title')).toBe(
      t.value.config.bus.editBus,
    )

    await busCard.get('[data-testid="popconfirm-confirm"]').trigger('click')
    await flushPromises()
    expect(configActions.deleteBus).toHaveBeenCalledWith('bus1', 'web-user')
  })

  it('moving to a wider screen brings the tables back', async () => {
    const wrapper = mountView()
    await flushPromises()

    media.setWidth(768)
    await flushPromises()

    expect(wrapper.find('[data-testid="bus-records"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="device-records"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="table"]')).toHaveLength(2)
  })
})
