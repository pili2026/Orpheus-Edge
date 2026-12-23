import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import i18n from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { Language } from '@/types'

// i18n.global.locale is the only place that holds the language: the store derives
// from it, and is the one that validates, saves and marks the document.

describe('ui store language', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = ''
    setActivePinia(createPinia())
  })

  it('setLanguage changes i18n, saves the choice and marks the document', () => {
    useUIStore().setLanguage('en')

    expect(i18n.global.locale.value).toBe('en')
    expect(localStorage.getItem('language')).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('follows i18n.global.locale rather than a copy of its own', async () => {
    const store = useUIStore()
    i18n.global.locale.value = 'en'
    await nextTick()

    expect(store.language).toBe('en')
    expect(store.locale).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('refuses an unsupported language', () => {
    const store = useUIStore()
    store.setLanguage('en')
    store.setLanguage('fr' as Language)

    expect(i18n.global.locale.value).toBe('en')
    expect(localStorage.getItem('language')).toBe('en')
  })

  it.each([['fr'], [null]])('loadLanguage falls back to zh-TW when %s is saved', async (saved) => {
    const store = useUIStore()
    i18n.global.locale.value = 'en'
    if (saved !== null) localStorage.setItem('language', saved)

    store.loadLanguage()
    await nextTick()

    expect(i18n.global.locale.value).toBe('zh-TW')
    expect(document.documentElement.lang).toBe('zh-TW')
  })
})
