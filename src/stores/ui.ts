/**
 * UI Store
 * Sets, validates, saves and restores the UI language.
 */
import { defineStore } from 'pinia'
import { computed, watch } from 'vue'
import i18n, { DEFAULT_LANGUAGE } from '@/i18n'
import type { Language } from '@/types'

const STORAGE_KEY = 'language'

const isLanguage = (value: string | null): value is Language => value === 'zh-TW' || value === 'en'

export const useUIStore = defineStore('ui', () => {
  // ==================== Computed ====================

  /**
   * The UI language, read from `i18n.global.locale`: this store holds no copy of it.
   */
  const language = computed<Language>(() => i18n.global.locale.value)

  /**
   * Current locale
   */
  const locale = computed(() => language.value)

  // ==================== Actions ====================

  /**
   * Set language
   */
  const setLanguage = (lang: Language): void => {
    if (isLanguage(lang)) {
      i18n.global.locale.value = lang
      localStorage.setItem(STORAGE_KEY, lang)
      document.documentElement.lang = lang
    }
  }

  /**
   * Set locale (for i18n)
   */
  const setLocale = (newLocale: Language): void => {
    setLanguage(newLocale)
  }

  /**
   * Load language from localStorage; the default when none, or an unsupported one, is saved
   */
  const loadLanguage = (): void => {
    const saved = localStorage.getItem(STORAGE_KEY)
    i18n.global.locale.value = isLanguage(saved) ? saved : DEFAULT_LANGUAGE
  }

  // ==================== Watchers ====================

  watch(
    language,
    (newLang) => {
      document.documentElement.lang = newLang
    },
    { immediate: true },
  )

  // ==================== Return ====================

  return {
    // Computed
    language,
    locale,

    // Actions
    setLanguage,
    setLocale,
    loadLanguage,
  }
})
