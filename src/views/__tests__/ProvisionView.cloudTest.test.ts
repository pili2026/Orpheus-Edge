import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElAlert } from 'element-plus'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import i18n from '@/i18n'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import ProvisionView from '@/views/ProvisionView.vue'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The view places its form labels by useBreakpoint, which needs matchMedia.
// Every test here runs at a laptop width.
let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(1366)
})
afterAll(() => {
  media.uninstall()
})

// The cloud test on the provisioning page, over the real store. Talos answers it with 200, or
// refuses with 400 or 502 and the same body.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get, post } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

enableAutoUnmount(afterEach)

const LOCALES = [
  ['zh-TW', zhTW],
  ['en', en],
] as const

const answer = (message: string, reachable: boolean) => ({
  ok: reachable,
  orion_reachable: reachable,
  message,
  latency_ms: null,
})

function refusal(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  const response: AxiosResponse = { status, data, statusText: '', headers: {}, config }
  return new AxiosError('refused', AxiosError.ERR_BAD_RESPONSE, config, null, response)
}

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockResolvedValue({ data: {} })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Presses the test button; every alert's title and description after it. */
async function runCloudTest() {
  const wrapper = mount(ProvisionView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  const label = i18n.global.t('provision.mqttRegistration.testOrionConnection')
  await wrapper
    .findAll('button')
    .find((b) => b.text() === label)!
    .trigger('click')
  await flushPromises()
  const alerts = () =>
    wrapper.findAllComponents(ElAlert).map((a) => [a.props('title'), a.props('description')])
  return { alerts }
}

const resultTitle = (messages: typeof zhTW, reachable: boolean) => {
  const m = messages.provision.mqttRegistration
  return m.orionTestTitle.replace('{status}', reachable ? m.reachable : m.unreachable)
}

describe.each(LOCALES)('cloud test (%s)', (language, messages) => {
  const m = messages.provision.mqttRegistration
  const failed = resultTitle(messages, false)

  beforeEach(() => {
    i18n.global.locale.value = language
  })

  it('orion_reachable', async () => {
    post.mockResolvedValueOnce({ data: answer('orion_reachable', true) })
    const { alerts } = await runCloudTest()
    expect(alerts()).toContainEqual([resultTitle(messages, true), m.cloudTestAnswers.reachable])
  })

  it('orion_unreachable, refused with 502', async () => {
    post.mockRejectedValueOnce(refusal(502, answer('orion_unreachable', false)))
    const { alerts } = await runCloudTest()
    expect(alerts()).toContainEqual([failed, m.cloudTestAnswers.unreachable])
    expect(alerts().flat()).not.toContain(m.testError)
  })

  it('orion_base_url_not_configured, refused with 400', async () => {
    post.mockRejectedValueOnce(refusal(400, answer('orion_base_url_not_configured', false)))
    const { alerts } = await runCloudTest()
    expect(alerts()).toContainEqual([failed, m.cloudTestAnswers.baseUrlNotConfigured])
    expect(alerts().flat()).not.toContain(m.testError)
  })

  it('an unknown code is shown as sent', async () => {
    post.mockRejectedValueOnce(refusal(502, answer('orion_certificate_expired', false)))
    const { alerts } = await runCloudTest()
    expect(alerts()).toContainEqual([failed, 'orion_certificate_expired'])
  })

  it.each([
    ['a timeout', new AxiosError('timeout of 10000ms exceeded', AxiosError.ECONNABORTED)],
    ['a 502 from a proxy', refusal(502, '<html>Bad Gateway</html>')],
  ])('%s has no answer: the generic text', async (_, error) => {
    post.mockRejectedValueOnce(error)
    const { alerts } = await runCloudTest()
    expect(alerts()).toContainEqual([failed, m.testError])
    expect(alerts().map(([title]) => title)).toContain(m.testError)
  })
})

it('the answer follows a language switch', async () => {
  post.mockRejectedValueOnce(refusal(502, answer('orion_unreachable', false)))
  const { alerts } = await runCloudTest()
  i18n.global.locale.value = 'en'
  await flushPromises()
  expect(alerts().flat()).toContain(en.provision.mqttRegistration.cloudTestAnswers.unreachable)
})
