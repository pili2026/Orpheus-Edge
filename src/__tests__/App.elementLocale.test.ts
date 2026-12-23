import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus, { ElMessageBox } from 'element-plus'
import App from '@/App.vue'
import { useUIStore } from '@/stores/ui'
import { useWebSocketStore } from '@/stores/websocket'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// Element Plus's own texts follow the UI language. A message box is rendered outside the
// component tree, so it only follows when ElementPlus is installed without a `locale`.

enableAutoUnmount(afterEach)

let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(1366)
})
afterAll(() => {
  media.uninstall()
})

beforeEach(async () => {
  setActivePinia(createPinia())
  const ws = useWebSocketStore()
  vi.spyOn(ws, 'connect').mockImplementation(() => {})
  vi.spyOn(ws, 'disconnect').mockImplementation(() => {})
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/provision', component: { template: '<div />' } }],
  })
  await router.push('/provision')
  mount(App, { global: { plugins: [ElementPlus, router], stubs: { WiFiSelector: true } } })
  await flushPromises()
})

/** Opens a message box with no button texts of its own, and closes it again. */
async function messageBoxButtons(): Promise<string[]> {
  const closed = ElMessageBox.confirm('text', 'title').catch(() => undefined)
  await flushPromises()
  const buttons = [...document.querySelectorAll<HTMLElement>('.el-message-box__btns button')]
  const texts = buttons.map((button) => button.textContent!.trim())
  buttons[0]!.click()
  await closed
  document.querySelectorAll('.el-overlay').forEach((overlay) => overlay.remove())
  return texts
}

it('a message box opened after a language switch has its buttons in the new language', async () => {
  const ui = useUIStore()
  expect(await messageBoxButtons()).toEqual(['取消', '確定'])

  ui.setLanguage('en')
  await flushPromises()
  expect(await messageBoxButtons()).toEqual(['Cancel', 'OK'])

  ui.setLanguage('zh-TW')
  await flushPromises()
  expect(await messageBoxButtons()).toEqual(['取消', '確定'])
})
