import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { ModbusDevice } from '@/api/modbusConfig'
import i18n from '@/i18n'
import ModbusConfigView from '@/views/config/ModbusConfigView.vue'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import { BackupDialogStub, DIRECTIVES, DeviceDialogStub, STUBS } from './configViewHarness'

// What the device list shows as the bus: the device's own port, else the name of its bus.

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))

enableAutoUnmount(afterEach)

let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(1366)
})
afterAll(() => {
  media.uninstall()
})

const device = (slaveId: number, bus: string | null, port: string | null): ModbusDevice => ({
  model: 'SDM120',
  type: 'power_meter',
  model_file: 'driver/sdm120.yml',
  slave_id: slaveId,
  bus,
  port,
  baudrate: null,
  timeout: null,
  modes: {},
})
const DEVICES = [
  device(1, 'rtu0', null),
  device(2, null, '/dev/ttyUSB1'),
  device(3, 'rtu0', '/dev/ttyUSB1'),
  device(4, null, null),
  device(5, 'rtu9', null),
]
const SHOWN = ['rtu0', '/dev/ttyUSB1', '/dev/ttyUSB1', '', 'rtu9']

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(console, 'log').mockImplementation(() => {})
  get.mockResolvedValue({
    data: {
      metadata: null,
      buses: { rtu0: { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 } },
      devices: DEVICES,
    },
  })
})
afterEach(() => {
  vi.restoreAllMocks()
})

const mountAt = async (width: number) => {
  media.setWidth(width)
  const wrapper = mount(ModbusConfigView, {
    global: {
      stubs: { ...STUBS, DeviceDialog: DeviceDialogStub, BackupDialog: BackupDialogStub },
      directives: DIRECTIVES,
    },
  })
  await flushPromises()
  return wrapper
}
const busLabel = () => i18n.global.t('config.device.bus')

it('shows it in the table', async () => {
  const wrapper = await mountAt(1366)
  const column = wrapper
    .findAllComponents(STUBS['el-table-column'])
    .find((col) => col.props('label') === busLabel())
  expect(column!.findAll('.cell').map((cell) => cell.text())).toEqual(SHOWN)
})

it('shows it on the phone cards', async () => {
  const wrapper = await mountAt(390)
  const shown = wrapper
    .findAll('[data-testid="device-records"] .config-record-field')
    .filter((field) => field.find('dt').text() === busLabel())
    .map((field) => field.find('dd').text())
  expect(shown).toEqual(SHOWN)
})
