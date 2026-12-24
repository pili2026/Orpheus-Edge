import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import zhTW from '@/i18n/locales/zh-TW'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'

// Which write a result belongs to. Talos answers in the order the writes were sent.

const { writeError } = zhTW.deviceControl
const WRITE_TIMEOUT_MS = 5000

let ws: Awaited<ReturnType<typeof load>>

/** The composable keeps its state per module, so each test loads its own copy. */
async function load() {
  vi.resetModules()
  const { useWebSocket } = await import('@/composables/useWebSocket')
  return useWebSocket()
}

/** Follows a write: 'pending', 'ok', or the message it failed with. */
function write(parameter: string, value: number): { outcome: string } {
  const followed = { outcome: 'pending' }
  ws.writeParameter(parameter, value).then(
    () => (followed.outcome = 'ok'),
    (error: Error) => (followed.outcome = error.message),
  )
  return followed
}

const answer = async (parameter: string, result: { success: boolean; error?: string }) => {
  FakeWebSocket.last.serverMessage({
    type: 'write_result',
    device_id: 'VFD_1',
    parameter,
    value: 1,
    ...result,
  })
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(async () => {
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  ws = await load()
  await ws.connect({ mode: 'single', deviceId: 'VFD_1', interval: 1, autoReconnect: true })
  FakeWebSocket.last.serverOpen()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('refuses a write while Talos is still testing the device', async () => {
  await expect(ws.writeParameter('RW_HZ', 50)).rejects.toThrow(writeError.notConnected)
  expect(FakeWebSocket.last.sent).toEqual([])
})

describe('with the device connected', () => {
  beforeEach(() => {
    FakeWebSocket.last.serverMessage({ type: 'connection_status', status: 'connected' })
  })

  it('sends the write as Talos expects it', () => {
    write('RW_HZ', 50)
    expect(FakeWebSocket.last.sent).toEqual([
      { action: 'write', parameter: 'RW_HZ', value: 50, force: false },
    ])
  })

  it('gives each of two writes to one parameter its own result', async () => {
    const first = write('RW_HZ', 50)
    const second = write('RW_HZ', 70)

    await answer('RW_HZ', { success: true })
    expect([first.outcome, second.outcome]).toEqual(['ok', 'pending'])
    await answer('RW_HZ', { success: false, error: 'out of range' })
    expect([first.outcome, second.outcome]).toEqual(['ok', 'out of range'])
  })

  it('matches a result by its parameter', async () => {
    const hz = write('RW_HZ', 50)
    const onOff = write('RW_ON_OFF', 1)
    await answer('RW_ON_OFF', { success: true })
    expect([hz.outcome, onOff.outcome]).toEqual(['pending', 'ok'])
  })

  it('does not settle the next write with the late result of one that timed out', async () => {
    const first = write('RW_HZ', 50)
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS)
    expect(first.outcome).toBe(writeError.timeout)

    const second = write('RW_HZ', 55)
    await answer('RW_HZ', { success: false, error: 'late reason of the first' })
    expect([first.outcome, second.outcome]).toEqual([writeError.timeout, 'pending'])
    await answer('RW_HZ', { success: true })
    expect(second.outcome).toBe('ok')
  })

  it('ignores a result that no write waits for', async () => {
    await answer('RW_HZ', { success: true })
    const next = write('RW_HZ', 50)
    await vi.advanceTimersByTimeAsync(0)
    expect(next.outcome).toBe('pending')
  })

  it.each([
    ['the connection drops', () => FakeWebSocket.last.serverClose(1006)],
    ['the user disconnects', () => ws.disconnect()],
    [
      'the device stops answering',
      () => FakeWebSocket.last.serverMessage({ type: 'error', code: 'CONNECTION_LOST' }),
    ],
  ])('fails every pending write as unknown when %s', async (_, end) => {
    const writes = [write('RW_HZ', 50), write('RW_ON_OFF', 1)]
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await end()
    await vi.advanceTimersByTimeAsync(0)
    expect(writes.map(({ outcome }) => outcome)).toEqual([
      writeError.connectionClosed,
      writeError.connectionClosed,
    ])
  })
})
