import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LiveSocketClient,
  type LiveConnectionState,
  type LiveSocketOptions,
} from '@/services/liveSocket'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'

const URL_A = 'ws://host/a'
const URL_B = 'ws://host/b'
const PAST_ANY_DELAY_MS = 20_000
const MAX_ATTEMPTS = 8

let states: LiveConnectionState[]
let frames: string[]

function createClient(options: Partial<LiveSocketOptions> = {}): LiveSocketClient {
  return new LiveSocketClient({
    onMessage: (data) => frames.push(data),
    onStateChange: (state) => states.push(state),
    terminalCloseCodes: [1000, 1013],
    ...options,
  })
}

const opened = () => FakeWebSocket.instances.length

/** Closes the current socket and returns how long the client waits before the next one. */
function delayAfterClose(): number {
  const before = opened()
  FakeWebSocket.last.serverClose(1006)
  let waitedMs = 0
  while (opened() === before && waitedMs <= PAST_ANY_DELAY_MS) {
    vi.advanceTimersByTime(1)
    waitedMs++
  }
  return waitedMs
}

beforeEach(() => {
  states = []
  frames = []
  FakeWebSocket.instances = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeWebSocket)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('backoff', () => {
  it.each([
    ['no jitter', 0.5, 1],
    ['the lower bound', 0, 0.75],
    ['the upper bound', 1, 1.25],
  ])('doubles from 1 s to 15 s, at %s', (_, random, factor) => {
    vi.spyOn(Math, 'random').mockReturnValue(random)
    createClient().connect(URL_A)

    const delays = Array.from({ length: MAX_ATTEMPTS }, delayAfterClose)

    expect(delays).toEqual(
      [1000, 2000, 4000, 8000, 15000, 15000, 15000, 15000].map((ms) => ms * factor),
    )
  })

  it('takes its values from the options', () => {
    createClient({
      reconnectBaseMs: 10,
      reconnectMaxMs: 30,
      maxReconnectAttempts: 3,
      reconnectJitterRatio: 0,
    }).connect(URL_A)

    expect([delayAfterClose(), delayAfterClose(), delayAfterClose()]).toEqual([10, 20, 30])
    FakeWebSocket.last.serverClose(1006)
    expect(states.at(-1)).toBe('failed')
  })
})

describe('attempt limit', () => {
  function closeUntilFailed() {
    while (states.at(-1) !== 'failed' && opened() < 50) {
      FakeWebSocket.last.serverOpen()
      FakeWebSocket.last.serverClose(1006)
      vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    }
  }

  it('stops as failed after 8 attempts, although each one opened', () => {
    createClient().connect(URL_A)
    closeUntilFailed()

    expect(opened()).toBe(1 + MAX_ATTEMPTS)
    expect(states.at(-1)).toBe('failed')
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS * 10)
    expect(opened()).toBe(1 + MAX_ATTEMPTS)
  })

  it('does not reset the counter on a message; only markHealthy does', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const client = createClient()
    client.connect(URL_A)
    expect(delayAfterClose()).toBe(1000)

    FakeWebSocket.last.serverOpen()
    FakeWebSocket.last.serverFrame('anything')
    expect(delayAfterClose()).toBe(2000)

    FakeWebSocket.last.serverOpen()
    client.markHealthy()
    expect(delayAfterClose()).toBe(1000)
  })

  it('gives an explicit connect the full budget again', () => {
    const client = createClient()
    client.connect(URL_A)
    closeUntilFailed()

    client.connect(URL_A)
    closeUntilFailed()

    expect(opened()).toBe(2 * (1 + MAX_ATTEMPTS))
  })
})

describe('states', () => {
  it('goes connecting, connected, reconnecting, connected', () => {
    createClient().connect(URL_A)
    FakeWebSocket.last.serverOpen()
    FakeWebSocket.last.serverClose(1006)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    FakeWebSocket.last.serverOpen()

    expect(states).toEqual(['connecting', 'connected', 'reconnecting', 'connected'])
  })

  it.each<[number, LiveConnectionState]>([
    [1000, 'disconnected'],
    [1013, 'failed'],
  ])('does not retry the terminal close code %i: %s', (code, state) => {
    createClient().connect(URL_A)
    FakeWebSocket.last.serverOpen()
    FakeWebSocket.last.serverClose(code)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)

    expect(states.at(-1)).toBe(state)
    expect(opened()).toBe(1)
  })

  it('does not retry with auto-reconnect off', () => {
    createClient().connect(URL_A, { autoReconnect: false })
    FakeWebSocket.last.serverClose(1006)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)

    expect(states.at(-1)).toBe('disconnected')
    expect(opened()).toBe(1)
  })

  it('reports a close with its reason before the state that follows from it', () => {
    const events: string[] = []
    createClient({
      onStateChange: (state) => events.push(state),
      onClose: ({ code, reason }) => events.push(`${code} ${reason}`),
    }).connect(URL_A)
    FakeWebSocket.last.serverClose(1013, 'standalone')

    expect(events).toEqual(['connecting', '1013 standalone', 'failed'])
  })

  it('is failed, and throws, when the browser refuses the URL', () => {
    vi.stubGlobal(
      'WebSocket',
      class {
        constructor() {
          throw new SyntaxError('bad URL')
        }
      },
    )
    expect(() => createClient().connect('nonsense')).toThrow('bad URL')
    expect(states).toEqual(['connecting', 'failed'])
  })
})

describe('connect', () => {
  it.each([
    ['opening', () => {}],
    ['open', () => FakeWebSocket.last.serverOpen()],
  ])('does nothing for the same URL while %s', (_, arrange) => {
    const client = createClient()
    client.connect(URL_A)
    arrange()
    const before = [...states]
    client.connect(URL_A)

    expect(opened()).toBe(1)
    expect(states).toEqual(before)
  })

  it('replaces the socket for another URL', () => {
    const client = createClient()
    client.connect(URL_A)
    const first = FakeWebSocket.last
    first.serverOpen()
    client.connect(URL_B)

    expect(first.readyState).toBe(FakeWebSocket.CLOSING)
    expect(FakeWebSocket.last.url).toBe(URL_B)
    expect(states.at(-1)).toBe('connecting')
  })

  it('during a retry wait opens at once and cancels the retry', () => {
    const client = createClient()
    client.connect(URL_A)
    FakeWebSocket.last.serverClose(1006)
    client.connect(URL_A)

    expect(opened()).toBe(2)
    expect(states.at(-1)).toBe('connecting')
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(opened()).toBe(2)
  })
})

describe.each([
  ['disconnect', 'disconnected'],
  ['stop', 'failed'],
] as const)('%s', (method, endState) => {
  it.each<[string, () => void]>([
    ['connecting', () => {}],
    ['connected', () => FakeWebSocket.last.serverOpen()],
    ['waiting for a retry', () => FakeWebSocket.last.serverClose(1006)],
    [
      'reconnecting',
      () => {
        FakeWebSocket.last.serverClose(1006)
        vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
      },
    ],
    ['ended', () => FakeWebSocket.last.serverClose(1000)],
  ])(`while %s ends as ${endState}, without a retry`, (_, arrange) => {
    const client = createClient()
    client.connect(URL_A)
    arrange()
    const socket = FakeWebSocket.last
    const before = opened()

    client[method]()
    expect(states.at(-1)).toBe(endState)
    expect(socket.readyState).toBeGreaterThanOrEqual(FakeWebSocket.CLOSING)

    socket.serverClose(1006)
    vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
    expect(opened()).toBe(before)
    expect(states.at(-1)).toBe(endState)
  })
})

it('ignores every callback of a replaced socket', () => {
  const onClose = vi.fn()
  const client = createClient({ onClose })
  client.connect(URL_A)
  const old = FakeWebSocket.last
  client.connect(URL_B)
  const before = [...states]

  old.serverOpen()
  old.serverFrame('late')
  old.serverClose(1006)
  vi.advanceTimersByTime(PAST_ANY_DELAY_MS)

  expect(states).toEqual(before)
  expect(frames).toEqual([])
  expect(onClose).not.toHaveBeenCalled()
  expect(opened()).toBe(2)
})

it('sends only while the socket is open, and says so', () => {
  const client = createClient()
  expect(client.send({ a: 1 })).toBe(false)
  client.connect(URL_A)
  expect(client.send({ a: 1 })).toBe(false)
  FakeWebSocket.last.serverOpen()
  expect(client.send({ a: 1 })).toBe(true)
  expect(FakeWebSocket.last.sent).toEqual([{ a: 1 }])
})
