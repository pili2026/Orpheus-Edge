import { createI18n } from 'vue-i18n'
import type { Language } from '@/types'
import zhTW from './locales/zh-TW'
import en from './locales/en'

export type MessageSchema = typeof zhTW

export const DEFAULT_LANGUAGE: Language = 'zh-TW'

/**
 * `i18n.global.locale` is the only place that holds the UI language. The UI store
 * (`stores/ui.ts`) is the only writer: it validates, saves and restores the language.
 */
const i18n = createI18n<[MessageSchema], Language, false>({
  legacy: false,
  locale: DEFAULT_LANGUAGE,
  fallbackLocale: DEFAULT_LANGUAGE,
  messages: {
    'zh-TW': zhTW,
    en,
  },
})

export default i18n
