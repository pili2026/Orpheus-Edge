/**
 * One self-reconnecting WebSocket. Each stream has its own instance: the dashboard's is in
 * stores/websocket.ts, the monitoring page's in composables/useWebSocket.ts.
 */

export type LiveConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'failed'

export interface LiveSocketOptions {
  /** Raw frame. Parsing and storing stay with the caller. */
  onMessage: (data: string) => void
  onStateChange: (state: LiveConnectionState) => void
  /** Every close of the current socket, before the retry decision. */
  onClose?: (close: { code: number; reason: string }) => void
  /** Close codes that are never retried: 1000 ends as `disconnected`, any other as `failed`. */
  terminalCloseCodes: readonly number[]
  reconnectBaseMs?: number
  reconnectMaxMs?: number
  maxReconnectAttempts?: number
  /** 0.25 spreads each delay by up to 25 % either way. */
  reconnectJitterRatio?: number
}

const NORMAL_CLOSURE = 1000

export class LiveSocketClient {
  private ws: WebSocket | null = null
  private url = ''
  private shouldAutoReconnect = true
  private reconnectAttempts = 0
  private reconnectTimer: number | null = null

  private readonly options: LiveSocketOptions
  private readonly reconnectBaseMs: number
  private readonly reconnectMaxMs: number
  private readonly maxReconnectAttempts: number
  private readonly reconnectJitterRatio: number

  constructor(options: LiveSocketOptions) {
    this.options = options
    this.reconnectBaseMs = options.reconnectBaseMs ?? 1000
    this.reconnectMaxMs = options.reconnectMaxMs ?? 15000
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? 8
    this.reconnectJitterRatio = options.reconnectJitterRatio ?? 0.25
  }

  // Connect to WebSocket. Explicit (external) calls grant a fresh retry
  // budget; the internal auto-reconnect timer passes resetBudget = false so
  // its scheduled retries stay bounded by MAX_RECONNECT_ATTEMPTS.
  //
  // EXCEPTION: there is no resetBudget argument. The timer calls open(), which leaves the
  // counter alone, and the bound is the maxReconnectAttempts option.
  /** Same URL while open or opening: no-op. Throws when the browser refuses the URL. */
  connect(url: string, { autoReconnect = true }: { autoReconnect?: boolean } = {}): void {
    this.shouldAutoReconnect = autoReconnect
    if (url === this.url && this.isOpenOrOpening()) return

    this.closeSocket()
    this.url = url
    this.reconnectAttempts = 0
    this.options.onStateChange('connecting')
    this.open()
  }

  /** The user or the page ends it. */
  disconnect(): void {
    this.closeSocket()
    this.options.onStateChange('disconnected')
  }

  /** The server said not to retry. */
  stop(): void {
    this.closeSocket()
    this.options.onStateChange('failed')
  }

  /** The caller saw a message that proves the connection works: the full retry budget is back. */
  markHealthy(): void {
    this.reconnectAttempts = 0
  }

  /** false when the socket is not open; nothing was sent then. */
  send(message: object): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false
    this.ws.send(JSON.stringify(message))
    return true
  }

  private isOpenOrOpening(): boolean {
    const readyState = this.ws?.readyState
    return readyState === WebSocket.OPEN || readyState === WebSocket.CONNECTING
  }

  private open(): void {
    const socket = this.createSocket()
    // Each callback below belongs to this specific socket. If disconnect()
    // or a fresh connect() has replaced `ws` by the time a callback fires,
    // the callback is stale and must not touch shared store state.
    this.ws = socket

    socket.onopen = () => {
      if (socket !== this.ws) return
      this.options.onStateChange('connected')
    }

    socket.onmessage = (event: MessageEvent) => {
      if (socket !== this.ws) return
      this.options.onMessage(String(event.data))
    }

    // There is no onerror: the browser logs the error and always follows it with a close.
    socket.onclose = (event: CloseEvent) => {
      if (socket !== this.ws) return
      this.ws = null
      this.options.onClose?.({ code: event.code, reason: event.reason })
      this.settleClose(event.code)
    }
  }

  private createSocket(): WebSocket {
    try {
      return new WebSocket(this.url)
    } catch (error) {
      this.options.onStateChange('failed')
      throw error
    }
  }

  private settleClose(code: number): void {
    if (this.options.terminalCloseCodes.includes(code)) {
      this.options.onStateChange(code === NORMAL_CLOSURE ? 'disconnected' : 'failed')
    } else if (!this.shouldAutoReconnect) {
      this.options.onStateChange('disconnected')
    } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.options.onStateChange('failed')
    } else {
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    this.reconnectAttempts++
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      this.open()
    }, this.reconnectDelayMs())
    this.options.onStateChange('reconnecting')
  }

  private reconnectDelayMs(): number {
    const delayMs = Math.min(
      this.reconnectBaseMs * 2 ** (this.reconnectAttempts - 1),
      this.reconnectMaxMs,
    )
    // Jitter spreads reconnects out so multiple clients do not retry in
    // lockstep against a struggling backend.
    const jitter = (Math.random() * 2 - 1) * this.reconnectJitterRatio * delayMs
    return Math.round(delayMs + jitter)
  }

  private closeSocket(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    // Cleared before close(), so that the close event finds the socket already replaced.
    const socket = this.ws
    this.ws = null
    socket?.close()
  }
}
