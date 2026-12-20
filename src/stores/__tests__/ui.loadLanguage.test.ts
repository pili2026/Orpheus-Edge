import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useUIStore } from '@/stores/ui'

describe('ui store loadLanguage', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = ''
    setActivePinia(createPinia())
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('restores the saved language and marks the document with it', async () => {
    localStorage.setItem('language', 'en')
    const store = useUIStore()

    store.loadLanguage()
    await nextTick()

    expect(store.locale).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('keeps zh-TW when nothing is saved', () => {
    const store = useUIStore()

    store.loadLanguage()

    expect(store.locale).toBe('zh-TW')
  })

  it('ignores a saved value that is not a supported language', () => {
    localStorage.setItem('language', 'fr')
    const store = useUIStore()

    store.loadLanguage()

    expect(store.locale).toBe('zh-TW')
  })

  it('restores the language that setLanguage saved, in a fresh store', () => {
    useUIStore().setLanguage('en')
    setActivePinia(createPinia())
    const reloaded = useUIStore()

    reloaded.loadLanguage()

    expect(reloaded.locale).toBe('en')
  })
})
