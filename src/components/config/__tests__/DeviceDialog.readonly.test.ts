import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import type { ModbusDevice } from '@/api/modbusConfig'
import DeviceDialog from '@/components/config/DeviceDialog.vue'
import i18n from '@/i18n'
import en from '@/i18n/locales/en'

// The model and the driver file are text, not fields: a long name can wrap, and a screen reader
// reads it with its label.

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))

enableAutoUnmount(afterEach)

const DEVICE: ModbusDevice = {
  model: 'LEADING_LWF126_240SV',
  type: 'chiller',
  model_file: 'driver/LEADING_LWF126_240SV.yml',
  slave_id: 51,
  bus: 'rtu0',
  port: null,
  baudrate: null,
  timeout: null,
  modes: {},
}

const DialogInPlace = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', [slots.default?.(), slots.footer?.()]),
})

beforeEach(() => {
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  get.mockResolvedValue({ data: { drivers: [] } })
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

const open = async (device?: ModbusDevice) => {
  const wrapper = mount(DeviceDialog, {
    props: { visible: false, isEdit: false },
    global: { plugins: [ElementPlus], stubs: { ElDialog: DialogInPlace } },
  })
  await wrapper.setProps({ visible: true, isEdit: device !== undefined, device })
  await flushPromises()
  return wrapper
}
const field = (wrapper: Awaited<ReturnType<typeof open>>, label: string) =>
  wrapper
    .findAll('.el-form-item')
    .find((item) => item.find('.el-form-item__label').text() === label)!

const { model, driverFile, willAutoFill } = en.config.device

it.each([
  [model, DEVICE.model],
  [driverFile, DEVICE.model_file],
])('%s is text in a group that its label names', async (label, value) => {
  const item = field(await open(DEVICE), label)
  expect(item.find('input').exists()).toBe(false)
  expect(item.find('.el-form-item__content').text()).toBe(value)
  expect(item.attributes('role')).toBe('group')
  expect(item.attributes('aria-labelledby')).toBe(
    item.find('.el-form-item__label').attributes('id'),
  )
})

it.each([model, driverFile])('%s says that it fills itself when adding', async (label) => {
  const item = field(await open(), label)
  expect(item.find('.el-form-item__content').text()).toBe(willAutoFill)
})
