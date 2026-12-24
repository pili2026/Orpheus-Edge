import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElAlert, ElInputNumber, ElTag } from 'element-plus'
import i18n from '@/i18n'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'
import { format } from '@/test-utils/fillMessage'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The monitoring page in each connection state, over the real composable and a fake socket that
// answers as Talos does.

vi.mock('@/api/devices', () => ({
  devicesApi: { list: vi.fn(async () => ({ devices: [] })), getById: vi.fn() },
}))
vi.mock('@/api/constraints', () => ({ constraintsApi: { getByDevice: vi.fn(async () => null) } }))

enableAutoUnmount(afterEach)

const DEVICE = 'VFD_1'
const PAST_ANY_DELAY_MS = 20_000
const MAX_ATTEMPTS = 8
const LOCALES = [
  ['zh-TW', zhTW],
  ['en', en],
] as const

const talos = {
  status: (status: string) =>
    FakeWebSocket.last.serverMessage({ type: 'connection_status', status, device_id: DEVICE }),
  error: (code: string) =>
    FakeWebSocket.last.serverMessage({ type: 'error', code, message: code, device_id: DEVICE }),
  data: () =>
    FakeWebSocket.last.serverMessage({
      type: 'data',
      device_id: DEVICE,
      timestamp: '2026-01-01T00:00:00Z',
      data: { HZ: { value: 50, unit: 'Hz' } },
    }),
  accept: () => {
    FakeWebSocket.last.serverOpen()
    talos.status('connecting')
    talos.status('connected')
  },
}

function useUpRetries() {
  for (let attempt = 0; attempt <= MAX_ATTEMPTS; attempt++) {
    FakeWebSocket.last.serverClose(1006)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
  }
}

let wrapper: VueWrapper
let media: MatchMediaStub

/** The composable keeps its state per module, so each test loads its own copy with the page. */
async function openPage() {
  vi.resetModules()
  const { default: ConnectionControl } = await import('@/components/ConnectionControl.vue')
  wrapper = mount(ConnectionControl, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  setForm({ deviceId: DEVICE })
  await flushPromises()
}

/** The component keeps its form in script-setup state. */
function setForm(values: { deviceId?: string; autoReconnect?: boolean }) {
  const setupState = wrapper.vm as unknown as { form: object }
  Object.assign(setupState.form, values)
}

const button = (text: string) => wrapper.findAll('button').find((b) => b.text() === text)
const press = async (text: string) => {
  await button(text)!.trigger('click')
  await flushPromises()
}
const tags = () => wrapper.findAllComponents(ElTag).map((tag) => [tag.props('type'), tag.text()])
/** The header tag and the one in the status table. */
const twice = (type: string, text: string) => [
  [type, text],
  [type, text],
]
const alert = () => wrapper.findComponent(ElAlert)

beforeEach(async () => {
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  vi.stubGlobal('WebSocket', FakeWebSocket)
  for (const level of ['log', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation(() => {})
  }
  await openPage()
})

afterEach(() => {
  media.uninstall()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const m = zhTW.connection

describe('state table', () => {
  const CONNECT = [m.connect]
  const STOP = [m.disconnect]
  const CONNECTED = { tags: twice('success', m.connected), buttons: [m.disconnect, m.reconnect] }

  const shown = async () => {
    await flushPromises()
    return {
      tags: tags(),
      buttons: [m.connect, m.disconnect, m.reconnect].filter((text) => button(text)),
    }
  }

  it('before the first connect', async () => {
    expect(await shown()).toEqual({ tags: twice('info', m.disconnected), buttons: CONNECT })
  })

  it('shows connected only once Talos has reached the device', async () => {
    const connecting = { tags: twice('warning', m.connecting), buttons: STOP }
    await press(m.connect)
    expect(await shown()).toEqual(connecting)
    FakeWebSocket.last.serverOpen()
    expect(await shown()).toEqual(connecting)
    talos.status('connecting')
    expect(await shown()).toEqual(connecting)
    talos.status('connected')
    expect(await shown()).toEqual(CONNECTED)
  })

  it.each([
    ['1006', () => FakeWebSocket.last.serverClose(1006)],
    [
      '1011 after SERVICE_UNAVAILABLE',
      () => {
        talos.error('SERVICE_UNAVAILABLE')
        FakeWebSocket.last.serverClose(1011)
      },
    ],
  ])('reconnects after a close with %s, until Talos has reached the device', async (_, close) => {
    const reconnecting = { tags: twice('warning', m.reconnecting), buttons: STOP }
    await press(m.connect)
    talos.accept()
    close()
    expect(await shown()).toEqual(reconnecting)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(FakeWebSocket.instances).toHaveLength(2)
    FakeWebSocket.last.serverOpen()
    talos.status('connecting')
    expect(await shown()).toEqual(reconnecting)
    talos.status('connected')
    expect(await shown()).toEqual(CONNECTED)
  })

  it('does not reconnect with auto-reconnect off', async () => {
    setForm({ autoReconnect: false })
    await press(m.connect)
    talos.accept()
    FakeWebSocket.last.serverClose(1006)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)

    expect(await shown()).toEqual({ tags: twice('info', m.disconnected), buttons: CONNECT })
    expect(alert().exists()).toBe(false)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('gets the full retry budget back on data, not on the connected status', async () => {
    await press(m.connect)
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      talos.accept()
      FakeWebSocket.last.serverClose(1006)
      vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    }
    talos.accept()
    talos.data()
    FakeWebSocket.last.serverClose(1006)
    expect(await shown()).toEqual({ tags: twice('warning', m.reconnecting), buttons: STOP })

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
      talos.accept()
      FakeWebSocket.last.serverClose(1006)
    }
    expect(await shown()).toEqual({ tags: twice('danger', m.disconnected), buttons: CONNECT })
  })

  it.each([
    ['connecting', () => {}],
    ['connected', () => talos.accept()],
    ['waiting for a retry', () => FakeWebSocket.last.serverClose(1006)],
  ])('Disconnect while %s ends it without a retry', async (_, arrange) => {
    await press(m.connect)
    arrange()
    await flushPromises()
    await press(m.disconnect)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)

    expect(await shown()).toEqual({ tags: twice('info', m.disconnected), buttons: CONNECT })
    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})

describe.each(LOCALES)('alert in %s', (language, { connection }) => {
  const FAILURES: [
    string,
    { fail: () => void; type: string; tag: string; title: string; advice: string },
  ][] = [
    [
      'device_offline',
      {
        fail: () => {
          talos.status('device_offline')
          FakeWebSocket.last.serverClose(1011)
        },
        type: 'warning',
        tag: connection.deviceOffline,
        title: connection.deviceOffline,
        advice: connection.stopped.deviceOffline,
      },
    ],
    [
      'CONNECTION_LOST',
      {
        fail: () => {
          talos.status('connected')
          talos.error('CONNECTION_LOST')
          FakeWebSocket.last.serverClose(1011)
        },
        type: 'warning',
        tag: connection.deviceOffline,
        title: connection.deviceOffline,
        advice: connection.stopped.connectionLost,
      },
    ],
    [
      'DEVICE_NOT_FOUND',
      {
        fail: () => {
          talos.error('DEVICE_NOT_FOUND')
          FakeWebSocket.last.serverClose(1000)
        },
        type: 'error',
        tag: connection.disconnected,
        title: connection.cannotMonitor,
        advice: format(connection.stopped.deviceNotFound, { device: DEVICE }),
      },
    ],
    [
      'NO_PARAMETERS',
      {
        fail: () => {
          talos.error('NO_PARAMETERS')
          FakeWebSocket.last.serverClose(1000)
        },
        type: 'error',
        tag: connection.disconnected,
        title: connection.cannotMonitor,
        advice: format(connection.stopped.noParameters, { device: DEVICE }),
      },
    ],
    [
      '8 failed attempts',
      {
        fail: useUpRetries,
        type: 'error',
        tag: connection.disconnected,
        title: connection.reconnectStopped,
        advice: connection.stopped.reconnectExhausted,
      },
    ],
  ]

  it.each(FAILURES)('after %s, until Connect is pressed', async (_, expected) => {
    i18n.global.locale.value = language
    await flushPromises()
    await press(connection.connect)
    FakeWebSocket.last.serverOpen()
    expect(alert().exists()).toBe(false)

    expected.fail()
    const socketsAtFailure = FakeWebSocket.instances.length
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    await flushPromises()

    expect(FakeWebSocket.instances, 'no retry').toHaveLength(socketsAtFailure)
    expect(alert().props()).toMatchObject({
      type: expected.type,
      title: expected.title,
      description: expected.advice,
      closable: false,
    })
    expect(tags().map(([, text]) => text)).toEqual([expected.tag, expected.tag])
    expect(button(connection.disconnect)).toBeUndefined()

    await press(connection.connect)
    expect(alert().exists()).toBe(false)
    expect(FakeWebSocket.instances).toHaveLength(socketsAtFailure + 1)
  })
})

describe('leaving the page', () => {
  it.each([
    ['connecting', () => {}],
    ['connected', () => talos.accept()],
    ['waiting for a retry', () => FakeWebSocket.last.serverClose(1006)],
  ])('while %s closes the socket and cancels a retry', async (_, arrange) => {
    await press(m.connect)
    arrange()
    wrapper.unmount()

    expect(FakeWebSocket.last.readyState).toBeGreaterThanOrEqual(FakeWebSocket.CLOSING)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('during the pause of Reconnect does not connect again', async () => {
    await press(m.connect)
    talos.accept()
    await flushPromises()
    await press(m.reconnect)
    wrapper.unmount()
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})

it('Reconnect opens a new connection after the pause', async () => {
  await press(m.connect)
  talos.accept()
  await flushPromises()
  await press(m.reconnect)
  vi.advanceTimersByTime(500)
  await flushPromises()
  expect(FakeWebSocket.instances).toHaveLength(2)
})

it('does not offer an interval below the Talos minimum', () => {
  expect(wrapper.findComponent(ElInputNumber).props('min')).toBe(0.5)
})
