import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import App from '@/App.vue'
import { FakeWebSocket } from '@/test-utils/fakeWebSocket'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The dashboard connection lives as long as a page that needs it is open, whatever state the
// connection is in when the user leaves.

enableAutoUnmount(afterEach)

const PAST_ANY_DELAY_MS = 20_000
const Page = defineComponent({ template: '<div />' })

let media: MatchMediaStub

beforeEach(() => {
  media = installMatchMedia(1366)
  setActivePinia(createPinia())
  FakeWebSocket.instances = []
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  media.uninstall()
})

async function openAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/dashboard', '/monitor', '/device/:deviceId', '/provision'].map((route) => ({
      path: route,
      component: Page,
    })),
  })
  await router.push(path)
  const wrapper = mount(App, {
    global: { plugins: [ElementPlus, router], stubs: { WiFiSelector: true } },
  })
  await flushPromises()
  const goTo = async (next: string) => {
    await router.push(next)
    await flushPromises()
  }
  return { wrapper, goTo }
}

const LEAVING: [string, () => void][] = [
  ['connecting', () => {}],
  ['connected', () => FakeWebSocket.last.serverOpen()],
  ['waiting for a retry', () => FakeWebSocket.last.serverClose(1006)],
]

/** Lets the last socket's close arrive and any retry run, then says what is left. */
function afterLeaving() {
  const socket = FakeWebSocket.last
  const wasClosed = socket.readyState >= FakeWebSocket.CLOSING
  socket.serverClose(1006)
  vi.advanceTimersByTime(PAST_ANY_DELAY_MS)
  return { wasClosed, socketsOpened: FakeWebSocket.instances.length }
}

describe('dashboard connection', () => {
  it.each(LEAVING)('ends when the user leaves while %s', async (_, arrange) => {
    const { goTo } = await openAt('/dashboard')
    arrange()
    await goTo('/provision')
    expect(afterLeaving()).toEqual({ wasClosed: true, socketsOpened: 1 })
  })

  it.each(LEAVING)('ends when the app unmounts while %s', async (_, arrange) => {
    const { wrapper } = await openAt('/dashboard')
    arrange()
    wrapper.unmount()
    expect(afterLeaving()).toEqual({ wasClosed: true, socketsOpened: 1 })
  })

  it('stays open between pages that need it, and opens again on return', async () => {
    const { goTo } = await openAt('/dashboard')
    FakeWebSocket.last.serverOpen()
    await goTo('/device/VFD_1')
    await goTo('/monitor')
    expect(FakeWebSocket.instances).toHaveLength(1)

    await goTo('/provision')
    await goTo('/dashboard')
    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it('is not opened on a page that does not need it', async () => {
    await openAt('/provision')
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
