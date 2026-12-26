import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import type { ModbusDevice } from '@/api/modbusConfig'
import DeviceDialog from '@/components/config/DeviceDialog.vue'
import i18n from '@/i18n'
import en from '@/i18n/locales/en'
import { useConfigStore } from '@/stores/modbus_config'

// Editing a device with the real form fields: what can be changed, which bus is selected and
// said so, and what Save sends. Adding, where it has to differ.

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))

enableAutoUnmount(afterEach)

const BUSES = {
  rtu0: { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 },
  fast: { name: 'fast', port: '/dev/ttyUSB0', baudrate: 19200, timeout: 1 },
}
const DRIVERS = [
  { model: 'DAE_PM210', type: 'power_meter', description: '', file_path: 'driver/new_path.yml' },
]
const METADATA = {
  generation: 1,
  source: 'edge',
  last_modified: '',
  last_modified_by: '',
  checksum: '',
  applied_at: null,
  cloud_sync_id: null,
}

const deviceOf = (fields: Partial<ModbusDevice>): ModbusDevice => ({
  model: 'DAE_PM210',
  type: 'power_meter',
  model_file: 'driver/DAE_PM210.yml',
  slave_id: 5,
  bus: null,
  port: null,
  baudrate: null,
  timeout: null,
  modes: { name: 'Main meter' },
  ...fields,
})
const OWN_PORT = { port: '/dev/ttyUSB0' }

/** The dialog's content in place, without the teleport and the transition. */
const OpenDialog = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', [slots.default?.(), slots.footer?.()]),
})

beforeEach(() => {
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  get.mockResolvedValue({ data: { drivers: DRIVERS } })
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
  vi.unstubAllGlobals()
})

const mountClosed = (devices: ModbusDevice[]) => {
  useConfigStore().config = { metadata: METADATA, buses: BUSES, devices }
  return mount(DeviceDialog, {
    props: { visible: false, isEdit: false },
    global: { plugins: [ElementPlus], stubs: { ElDialog: OpenDialog } },
  })
}
type Wrapper = ReturnType<typeof mountClosed>

const openEdit = async (wrapper: Wrapper, device: ModbusDevice) => {
  await wrapper.setProps({ visible: true, isEdit: true, device })
  await flushPromises()
}
const openAdd = async (wrapper: Wrapper) => {
  await wrapper.setProps({ visible: true, isEdit: false, device: undefined })
  await flushPromises()
}
const close = async (wrapper: Wrapper) => {
  await wrapper.setProps({ visible: false, isEdit: false, device: undefined })
}
const mountEdit = async (device: ModbusDevice, others: ModbusDevice[] = []) => {
  const wrapper = mountClosed([device, ...others])
  await openEdit(wrapper, device)
  return wrapper
}

const saveButton = (wrapper: Wrapper) =>
  wrapper.findAll('button').find((button) => button.text() === en.config.common.save)!
const isSaveDisabled = (wrapper: Wrapper) =>
  saveButton(wrapper).attributes('disabled') !== undefined
const save = async (wrapper: Wrapper) => {
  await saveButton(wrapper).trigger('click')
  await flushPromises()
  return wrapper.emitted('submit')?.map(([body]) => body)
}
const alerts = (wrapper: Wrapper) => wrapper.findAll('.el-alert').map((alert) => alert.text())
const isModesVisible = (wrapper: Wrapper) =>
  wrapper.find('.modes-section').attributes('style')?.includes('display: none') !== true
const field = (wrapper: Wrapper, label: string) =>
  wrapper
    .findAll('.el-form-item')
    .find((item) => item.find('.el-form-item__label').text() === label)!
const isFieldDisabled = (wrapper: Wrapper, label: string) =>
  field(wrapper, label).find('.is-disabled').exists()

/** The fields that say which device it is and where it is wired. */
const IDENTITY_LABELS = [
  en.config.device.selectType,
  en.config.device.selectModel,
  en.config.device.bus,
  en.config.device.slaveId,
]

describe('the fields', () => {
  it('that identify the device are read-only when editing, with a hint, and open when adding', async () => {
    const wrapper = await mountEdit(deviceOf({ bus: 'rtu0' }))
    expect(IDENTITY_LABELS.map((label) => isFieldDisabled(wrapper, label))).toEqual(
      IDENTITY_LABELS.map(() => true),
    )
    expect(wrapper.text()).toContain(en.config.device.fixedInEdit)

    await close(wrapper)
    await openAdd(wrapper)
    expect(IDENTITY_LABELS.map((label) => isFieldDisabled(wrapper, label))).toEqual(
      IDENTITY_LABELS.map(() => false),
    )
    expect(wrapper.text()).not.toContain(en.config.device.fixedInEdit)
  })

  it('of the modes are open when editing and closed when adding, also right after an edit', async () => {
    const wrapper = await mountEdit(deviceOf({ bus: 'rtu0' }))
    expect(isModesVisible(wrapper)).toBe(true)
    await close(wrapper)
    await openAdd(wrapper)
    expect(isModesVisible(wrapper)).toBe(false)
  })
})

describe('the bus of an edited device', () => {
  const { device: messages } = en.config
  const fill = (key: string, values: Record<string, unknown>) =>
    i18n.global.t(`config.device.${key}`, values)

  it.each([
    [
      'its own port',
      OWN_PORT,
      'rtu0',
      () => fill('usesBusAfterSave', { port: '/dev/ttyUSB0', bus: 'rtu0' }),
    ],
    [
      'a bus and its own baud rate',
      { bus: 'rtu0', baudrate: 19200 },
      'fast',
      () => fill('changesBusAfterSave', { from: 'rtu0', bus: 'fast' }),
    ],
  ])('with %s is the one with the same settings, with a note', async (_, fields, bus, note) => {
    const wrapper = await mountEdit(deviceOf(fields))
    expect(alerts(wrapper)).toEqual([note()])
    expect(wrapper.find('.el-alert').classes()).toContain('el-alert--info')
    expect(await save(wrapper)).toEqual([
      {
        model: 'DAE_PM210',
        type: 'power_meter',
        model_file: 'driver/DAE_PM210.yml',
        slave_id: 5,
        bus,
        modes: { name: 'Main meter' },
      },
    ])
  })

  it('that it names is kept without a note, unlike one found for its own port', async () => {
    const wrapper = await mountEdit(deviceOf({ bus: 'rtu0' }))
    expect(alerts(wrapper)).toEqual([])
    expect(await save(wrapper)).toMatchObject([{ bus: 'rtu0' }])

    await close(wrapper)
    await openEdit(wrapper, deviceOf(OWN_PORT))
    expect(alerts(wrapper)).toHaveLength(1)
  })

  it.each([
    [
      'other settings than every bus',
      { port: '/dev/ttyUSB1' },
      () => fill('noMatchingBus', { port: '/dev/ttyUSB1', baudrate: 9600, timeout: 1 }),
    ],
    ['an unknown bus', { bus: 'gone' }, () => fill('unknownBus', { bus: 'gone' })],
    ['no port and no bus', {}, () => messages.noSerialSettings],
  ])('with %s: a warning, and no save', async (_, fields, note) => {
    const wrapper = await mountEdit(deviceOf(fields))
    expect(alerts(wrapper)).toEqual([note()])
    expect(wrapper.find('.el-alert').classes()).toContain('el-alert--warning')
    expect(isSaveDisabled(wrapper)).toBe(true)
  })
})

it.each([0, 250])('a stored slave id of %i is shown and sent as it is', async (slaveId) => {
  const wrapper = await mountEdit(deviceOf({ ...OWN_PORT, slave_id: slaveId }))
  const input = field(wrapper, en.config.device.slaveId).find('input')
  expect(input.element.value).toBe(String(slaveId))
  expect(await save(wrapper)).toMatchObject([
    {
      model: 'DAE_PM210',
      type: 'power_meter',
      model_file: 'driver/DAE_PM210.yml',
      slave_id: slaveId,
    },
  ])
})

describe('a slave id used twice on one line', () => {
  const other = (fields: Partial<ModbusDevice>) =>
    deviceOf({ model: 'OTHER', modes: {}, ...fields })

  it('blocks an edit only when Talos refuses it: the other device names the bus', async () => {
    const accepted = await mountEdit(deviceOf(OWN_PORT), [other(OWN_PORT)])
    expect(accepted.text()).not.toContain(en.config.device.duplicateSlaveId)
    expect(isSaveDisabled(accepted)).toBe(false)

    const refused = await mountEdit(deviceOf(OWN_PORT), [other({ bus: 'rtu0' })])
    expect(refused.text()).toContain(en.config.device.duplicateSlaveId)
    expect(isSaveDisabled(refused)).toBe(true)
  })

  it('blocks adding for every device on that line, however its port is set, and for no other', async () => {
    const isBlockedBy = async (fields: Partial<ModbusDevice>) => {
      const wrapper = mountClosed([other({ slave_id: 1, ...fields })])
      await openAdd(wrapper)
      wrapper.findAllComponents({ name: 'ElSelect' }).at(-1)!.vm.$emit('update:modelValue', 'rtu0')
      await flushPromises()
      return wrapper.text().includes(en.config.device.duplicateSlaveId)
    }
    expect({
      namesTheBus: await isBlockedBy({ bus: 'rtu0' }),
      hasItsOwnPort: await isBlockedBy(OWN_PORT),
      namesAnotherBusOnTheLine: await isBlockedBy({ bus: 'fast' }),
      isOnAnotherLine: await isBlockedBy({ port: '/dev/ttyUSB1' }),
    }).toEqual({
      namesTheBus: true,
      hasItsOwnPort: true,
      namesAnotherBusOnTheLine: true,
      isOnAnotherLine: false,
    })
  })
})
