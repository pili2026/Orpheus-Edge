import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import zhTW from '@/i18n/locales/zh-TW'
import { useWebSocketStore } from '@/stores/websocket'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'

// What the dashboard shows in each connection state: loading, cards, or the error box.

const PAST_ANY_DELAY_MS = 20_000
const MAX_ATTEMPTS = 8

const shown = (store: ReturnType<typeof useWebSocketStore>) => ({
  isConnected: store.isConnected,
  isConnecting: store.isConnecting,
  error: store.error,
})
const LOADING = { isConnected: false, isConnecting: true, error: null }
const ENDED = { isConnected: false, isConnecting: false }

beforeEach(() => {
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('dashboard connection', () => {
  it('connects to the dashboard stream', () => {
    useWebSocketStore().connect()
    expect(FakeWebSocket.last.url).toBe(
      `ws://${window.location.host}/api/monitoring/subscribe/dashboard`,
    )
  })

  it.each<[string, number, string, string | null]>([
    ['1000: nothing to report', 1000, '', null],
    ['1013 with a reason, shown as sent', 1013, 'needs unified mode', 'needs unified mode'],
    ['1013 without a reason', 1013, '', zhTW.dashboard.monitoringUnavailable],
  ])('ends on %s', (_, code, reason, error) => {
    const store = useWebSocketStore()
    store.connect()
    FakeWebSocket.last.serverOpen()
    FakeWebSocket.last.serverClose(code, reason)

    expect(shown(store)).toEqual({ ...ENDED, error })
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('shows loading, never the error box, between retries; then that it gave up', () => {
    const store = useWebSocketStore()
    store.connect()

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      FakeWebSocket.last.onerror?.(new Event('error'))
      expect(shown(store)).toEqual(LOADING)
      FakeWebSocket.last.serverClose(1006)
      expect(shown(store)).toEqual(LOADING)
      vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
      expect(shown(store)).toEqual(LOADING)
    }
    FakeWebSocket.last.serverClose(1006)

    expect(shown(store)).toEqual({ ...ENDED, error: zhTW.dashboard.reconnectExhausted })
  })

  it('clears an earlier error on connect', () => {
    const store = useWebSocketStore()
    store.connect()
    FakeWebSocket.last.serverClose(1013, 'refused')
    store.connect()
    expect(shown(store)).toEqual(LOADING)
  })

  it('says so when the socket cannot be created', () => {
    vi.stubGlobal(
      'WebSocket',
      class {
        constructor() {
          throw new Error('blocked')
        }
      },
    )
    const store = useWebSocketStore()
    store.connect()
    expect(shown(store)).toEqual({ ...ENDED, error: zhTW.dashboard.socketOpenFailed })
  })
})
