import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'

// DeviceControl shows these messages after its own "write failed" prefix. Edge words the ones
// it raises itself, in the language of the moment; what Talos answers is shown as sent.

class FakeWebSocket {
  static OPEN = 1
  static last: FakeWebSocket

  readyState = FakeWebSocket.OPEN
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  send = vi.fn()
  close = vi.fn()

  constructor() {
    FakeWebSocket.last = this
  }

  answer(body: object) {
    this.onmessage?.({ data: JSON.stringify(body) } as MessageEvent)
  }
}

const LOCALES = [
  ['zh-TW', zhTW],
  ['en', en],
] as const

describe.each(LOCALES)('writeParameter errors in %s', (language, { deviceControl }) => {
  // The composable keeps one socket for the whole app, so each test loads its own copy.
  let ws: Awaited<ReturnType<typeof load>>
  const load = async () => {
    vi.resetModules()
    const { useWebSocket } = await import('@/composables/useWebSocket')
    const { default: freshI18n } = await import('@/i18n')
    freshI18n.global.locale.value = language
    return useWebSocket()
  }
  const connect = async () => {
    await ws.connect({ mode: 'single', deviceId: 'VFD_1', interval: 1 })
    FakeWebSocket.last.onopen?.()
    FakeWebSocket.last.answer({ type: 'connection_status', status: 'connected' })
  }

  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', FakeWebSocket)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    ws = await load()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('no connection', async () => {
    await expect(ws.writeParameter('RW_HZ', 50)).rejects.toThrow(
      deviceControl.writeError.notConnected,
    )
  })

  it('no answer in time', async () => {
    await connect()
    const written = ws.writeParameter('RW_HZ', 50).catch((error: Error) => error.message)
    await vi.advanceTimersByTimeAsync(5000)
    expect(await written).toBe(deviceControl.writeError.timeout)
  })

  it.each([
    ['without a reason', undefined, deviceControl.writeError.noReason],
    ['with a reason, shown as sent', 'RW_HZ out of range', 'RW_HZ out of range'],
  ])('a refusal by Talos %s', async (_, error, expected) => {
    await connect()
    const written = ws.writeParameter('RW_HZ', 50).catch((failure: Error) => failure.message)
    FakeWebSocket.last.answer({ type: 'write_result', parameter: 'RW_HZ', success: false, error })
    expect(await written).toBe(expected)
  })
})
