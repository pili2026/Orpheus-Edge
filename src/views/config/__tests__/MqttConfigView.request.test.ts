import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { AxiosError } from '@/api/errors'
import en from '@/i18n/locales/en'
import i18n from '@/i18n'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import { answerMqttPatch, mqttConfigAnswer } from '@/test-utils/mqttConfigAnswer'
import MqttConfigView from '@/views/config/MqttConfigView.vue'

// What a save sends, over the real store and against the fields Talos accepts, and the page
// after it.

const { get, patch } = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get, patch } }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: vi.fn() }),
}))

enableAutoUnmount(afterEach)

let media: MatchMediaStub
beforeEach(() => {
  vi.clearAllMocks()
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  get.mockImplementation(async (url: string) => ({
    data: url === '/mqtt/config' ? mqttConfigAnswer : {},
  }))
  patch.mockImplementation(async (_url: string, body: Record<string, unknown>) => {
    const answer = answerMqttPatch(mqttConfigAnswer, body)
    if (answer.status === 200) return { data: answer.body }
    throw Object.assign(new AxiosError('refused'), {
      response: { status: answer.status, data: answer.body },
    })
  })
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
})

const openPage = async () => {
  const wrapper = mount(MqttConfigView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof openPage>>

const labels = en.config.mqtt
const field = (wrapper: Wrapper, label: string) =>
  wrapper
    .findAll('.el-form-item')
    .find((item) => item.find('.el-form-item__label').text() === label)!
const saveButton = (wrapper: Wrapper) => wrapper.get('[data-testid="save-btn"]')
const isSaveDisabled = (wrapper: Wrapper) =>
  saveButton(wrapper).attributes('disabled') !== undefined

const type = (label: string, value: string) => (wrapper: Wrapper) =>
  field(wrapper, label).find('input').setValue(value)
const toggle = (label: string) => (wrapper: Wrapper) =>
  field(wrapper, label).find('.el-switch').trigger('click')

/** The sections the page shows, with the stored values. */
const SHOWN = {
  enabled: true,
  broker: {
    host: 'mqtt.example.com',
    port: 8883,
    tls: {
      enabled: true,
      ca_cert_path: '/etc/ssl/certs/mqtt_ca.crt',
      insecure_skip_verify: false,
    },
  },
  client: { client_id: 'gateway-demo-01', clean_session: false, keepalive_sec: 60 },
  topics: { base_prefix: 'talos' },
  event: { enabled: true },
  telemetry: { enabled: true },
}

describe('a save after a change', () => {
  it.each([
    ['enabled', toggle(labels.mqttEnabled), { enabled: false }],
    [
      'broker',
      type(labels.brokerHost, 'mqtt2.example.com'),
      { broker: { ...SHOWN.broker, host: 'mqtt2.example.com' } },
    ],
    [
      'client',
      type(labels.keepaliveSeconds, '61'),
      { client: { ...SHOWN.client, keepalive_sec: 61 } },
    ],
    ['topics', type(labels.baseTopicPrefix, 'site-a'), { topics: { base_prefix: 'site-a' } }],
    ['event', toggle(labels.eventEnabled), { event: { enabled: false } }],
    ['telemetry', toggle(labels.telemetryEnabled), { telemetry: { enabled: false } }],
  ])('in %s sends the shown sections only, and is accepted', async (_, change, changed) => {
    const wrapper = await openPage()
    await change(wrapper)
    await saveButton(wrapper).trigger('click')
    await flushPromises()

    expect(patch.mock.calls).toEqual([['/mqtt/config', { ...SHOWN, ...changed }]])
    expect(isSaveDisabled(wrapper)).toBe(true)
    expect(field(wrapper, labels.username).find('input').element.value).toBe('gateway-demo-01')
    expect(field(wrapper, labels.passwordConfigured).find('.el-tag').text()).toBe(labels.configured)
    expect(wrapper.text()).toContain(labels.restartRequired)
  })
})

it('a refused save keeps the change on the page, and Save open', async () => {
  patch.mockRejectedValue(
    Object.assign(new AxiosError('refused'), { response: { status: 400, data: { detail: 'No' } } }),
  )
  const wrapper = await openPage()
  await type(labels.brokerHost, 'mqtt2.example.com')(wrapper)
  await saveButton(wrapper).trigger('click')
  await flushPromises()

  expect(field(wrapper, labels.brokerHost).find('input').element.value).toBe('mqtt2.example.com')
  expect(isSaveDisabled(wrapper)).toBe(false)
  expect(wrapper.text()).not.toContain(labels.restartRequired)
})

it('the keepalive field raises a value under the 5 s that Talos accepts', async () => {
  const wrapper = await openPage()
  const input = field(wrapper, labels.keepaliveSeconds).find('input')
  await input.setValue('4')
  expect(input.element.value).toBe('5')
  await input.setValue('5')
  expect(input.element.value).toBe('5')
})
