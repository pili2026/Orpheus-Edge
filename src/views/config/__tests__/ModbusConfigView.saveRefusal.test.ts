import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError } from '@/api/errors'
import en from '@/i18n/locales/en'
import i18n from '@/i18n'
import { useRestartStore } from '@/stores/restart'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import ModbusConfigView from '@/views/config/ModbusConfigView.vue'
import { BackupDialogStub, DIRECTIVES, DeviceDialogStub, STUBS } from './configViewHarness'

// A refused device save over the real store: one message, with the reason Talos gives.

const { get, post, message } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}))
vi.mock('@/api/client', () => ({ default: { get, post } }))
vi.mock('element-plus', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('element-plus')),
  ElMessage: message,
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
  vi.clearAllMocks()
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  get.mockResolvedValue({ data: { metadata: null, buses: {}, devices: [] } })
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

const refusal = (status: number, data: unknown) => {
  const error = new AxiosError('refused')
  return Object.assign(error, { response: { status, data } })
}

const DUPLICATE = {
  error: 'duplicate_slave_id',
  message: "Slave ID 5 already exists on bus 'rtu0'",
  bus: 'rtu0',
  slave_id: 5,
  existing_device: { model: 'SD400', display_name: 'SD400_5' },
}

it.each([
  ['a text', refusal(400, { detail: "Bus 'rtu9' not found" }), "Bus 'rtu9' not found"],
  ['an object', refusal(400, { detail: DUPLICATE }), DUPLICATE.message],
  [
    'no detail',
    refusal(422, { status: 'error', message: 'Request validation failed', errors: [] }),
    en.config.device.saveFailed,
  ],
  [
    'an object without a text',
    refusal(400, { detail: { message: ' ' } }),
    en.config.device.saveFailed,
  ],
  ['no answer at all', new Error('network'), en.config.device.saveFailed],
])('a refusal with %s shows one message', async (_, error, shown) => {
  post.mockRejectedValue(error)
  const wrapper = mount(ModbusConfigView, {
    global: {
      stubs: { ...STUBS, DeviceDialog: DeviceDialogStub, BackupDialog: BackupDialogStub },
      directives: DIRECTIVES,
    },
  })
  await flushPromises()
  const dialog = wrapper.findComponent(DeviceDialogStub)
  dialog.vm.$emit('submit', { model: 'M', slave_id: 5, bus: 'rtu0' })
  await flushPromises()

  expect(message.error.mock.calls).toEqual([[shown]])
  expect(message.success).not.toHaveBeenCalled()
  expect(useRestartStore().hasPending).toBe(false)
})
