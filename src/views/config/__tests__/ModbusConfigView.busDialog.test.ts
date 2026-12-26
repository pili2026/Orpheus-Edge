import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import type { ModbusBus } from '@/api/modbusConfig'
import en from '@/i18n/locales/en'
import i18n from '@/i18n'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import ModbusConfigView from '@/views/config/ModbusConfigView.vue'

// The bus dialog with its real number fields: their limits, and what Save sends.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get, post } }))

enableAutoUnmount(afterEach)

/** An open dialog's content in place, without the teleport and the transition. */
const DialogInPlace = defineComponent({
  props: ['modelValue'],
  setup:
    (props, { slots }) =>
    () =>
      props.modelValue
        ? h('div', { 'data-testid': 'dialog' }, [slots.default?.(), slots.footer?.()])
        : null,
})

const BUS: ModbusBus = { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 }
const labels = en.config.bus

let media: MatchMediaStub
beforeEach(() => {
  vi.clearAllMocks()
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  post.mockResolvedValue({ data: { status: 'success' } })
  vi.spyOn(console, 'log').mockImplementation(() => {})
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
  vi.restoreAllMocks()
})

const openEdit = async (bus: ModbusBus) => {
  get.mockResolvedValue({ data: { metadata: null, buses: { [bus.name]: bus }, devices: [] } })
  const wrapper = mount(ModbusConfigView, {
    global: {
      plugins: [ElementPlus],
      stubs: { ElDialog: DialogInPlace, DeviceDialog: true, BackupDialog: true },
    },
  })
  await flushPromises()
  await wrapper
    .findAll('button')
    .find((button) => button.text() === labels.edit)!
    .trigger('click')
  await flushPromises()
  return wrapper.get('[data-testid="dialog"]')
}
type Dialog = Awaited<ReturnType<typeof openEdit>>

const field = (dialog: Dialog, label: string) =>
  dialog
    .findAll('.el-form-item')
    .find((item) => item.find('.el-form-item__label').text() === label)!
const input = (dialog: Dialog, label: string) => field(dialog, label).find('input')
const save = async (dialog: Dialog) => {
  await dialog
    .findAll('button')
    .find((button) => button.text() === en.config.common.save)!
    .trigger('click')
  await flushPromises()
}

it('keeps a stored baud rate of 230400 when only the port is changed', async () => {
  const dialog = await openEdit({ ...BUS, baudrate: 230400 })
  await input(dialog, labels.port).setValue('/dev/ttyUSB1')
  await save(dialog)

  expect(post.mock.calls.map(([url, body]) => [url, body])).toEqual([
    ['/config/modbus/buses/rtu0', { port: '/dev/ttyUSB1', baudrate: 230400, timeout: 1 }],
  ])
})

it.each([
  [labels.timeout, '0', '0.1'],
  [labels.timeout, '0.1', '0.1'],
  [labels.timeout, '2', '2'],
  [labels.timeout, '2.1', '2'],
  [labels.baudrate, '299', '300'],
  [labels.baudrate, '300', '300'],
  [labels.baudrate, '921600', '921600'],
  [labels.baudrate, '921601', '921600'],
])('%s: %s typed becomes %s', async (label, typed, kept) => {
  const dialog = await openEdit(BUS)
  await input(dialog, label).setValue(typed)
  expect(input(dialog, label).element.value).toBe(kept)
})

it('says the timeout limits below the field, and there only', async () => {
  const dialog = await openEdit(BUS)
  expect(field(dialog, labels.timeout).text()).toContain(labels.timeoutHint)
  expect(dialog.text().split(labels.timeoutHint)).toHaveLength(2)
})
