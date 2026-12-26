import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from '@/api/errors'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import i18n from '@/i18n'
import { useMqttStore } from '@/stores/mqtt'
import { format } from '@/test-utils/fillMessage'

// A save that failed shows one message, with the reason Talos gives, as sent.

const { patch, message } = vi.hoisted(() => ({
  patch: vi.fn(),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))
vi.mock('@/api/client', () => ({ default: { patch } }))
vi.mock('element-plus', () => ({ ElMessage: message }))

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
})

const refusal = (status: number, data: unknown) =>
  Object.assign(new AxiosError('refused'), { response: { status, data } })
const invalid = (errors: unknown) =>
  refusal(400, { detail: { message: 'Invalid MQTT configuration', errors } })

const HOST = 'Value error, broker.host must be a non-blank string'
const PORT = 'Input should be a valid integer'

const failSave = async (error: unknown) => {
  patch.mockRejectedValue(error)
  await expect(useMqttStore().saveConfig({ enabled: true })).rejects.toBe(error)
}

describe.each([
  ['zh-TW', zhTW],
  ['en', en],
] as const)('a refused save in %s', (language, messages) => {
  it.each([
    [
      'an error with a field',
      invalid([{ field: 'broker.port', message: PORT, type: 'int_type' }]),
      `broker.port: ${PORT}`,
    ],
    [
      'an error without a field',
      invalid([{ field: '', message: HOST, type: 'value_error' }]),
      HOST,
    ],
    [
      'several errors',
      invalid([
        { field: 'broker.port', message: PORT, type: 'int_type' },
        { field: '', message: HOST, type: 'value_error' },
      ]),
      `broker.port: ${PORT}; ${HOST}`,
    ],
    ['a message only', refusal(400, { detail: { message: 'Not editable' } }), 'Not editable'],
    ['an empty error list', invalid([]), 'Invalid MQTT configuration'],
    ['errors without a text', invalid([{ field: 'broker' }, null]), 'Invalid MQTT configuration'],
    [
      'a text',
      refusal(400, { detail: 'Patch body must not be empty' }),
      'Patch body must not be empty',
    ],
  ])('shows the reason from %s, once, for 8 s and closable', async (_, error, reason) => {
    i18n.global.locale.value = language
    await failSave(error)

    expect(message.error.mock.calls).toEqual([
      [
        {
          message: format(messages.config.mqtt.saveRefused, { reason }),
          duration: 8000,
          showClose: true,
          customClass: 'refusal-message',
        },
      ],
    ])
    expect(message.success).not.toHaveBeenCalled()
  })
})

it.each([
  [
    'an answer without detail',
    refusal(400, { status: 'error', message: '2 validation errors for MQTTConfig' }),
  ],
  ['a blank detail', refusal(400, { detail: ' ' })],
  ['an answer that is no object', refusal(502, '<html></html>')],
  ['a request that got no answer', new AxiosError('Network Error', AxiosError.ERR_NETWORK)],
  ['a timeout', new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED)],
])('shows the general text once for %s', async (_, error) => {
  await failSave(error)
  expect(message.error.mock.calls).toEqual([[zhTW.config.mqtt.saveFailed]])
  expect(message.success).not.toHaveBeenCalled()
})
