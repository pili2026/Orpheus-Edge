/** A WebSocket that the test drives from the server side. Stub it with `vi.stubGlobal`. */
export class FakeWebSocket {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  static instances: FakeWebSocket[] = []

  static get last(): FakeWebSocket {
    const socket = FakeWebSocket.instances.at(-1)
    if (!socket) throw new Error('no WebSocket was opened')
    return socket
  }

  readonly url: string
  readyState = FakeWebSocket.CONNECTING
  readonly sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(JSON.parse(data))
  }

  /** As in a browser, the close event comes later: the test sends it with `serverClose`. */
  close() {
    this.readyState = FakeWebSocket.CLOSING
  }

  serverOpen() {
    this.readyState = FakeWebSocket.OPEN
    this.onopen?.(new Event('open'))
  }

  serverMessage(body: object) {
    this.serverFrame(JSON.stringify(body))
  }

  serverFrame(data: string) {
    this.onmessage?.(new MessageEvent('message', { data }))
  }

  serverClose(code: number, reason = '') {
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.(new CloseEvent('close', { code, reason }))
  }
}
