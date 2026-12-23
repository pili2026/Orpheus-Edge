import { afterEach } from 'vitest'
import { config } from '@vue/test-utils'
import i18n, { DEFAULT_LANGUAGE } from '@/i18n'

/**
 * Vitest setup: every mount gets the real i18n plugin. The instance is shared by all tests
 * of a file, so the language is reset after each one.
 */
config.global.plugins.push(i18n)

afterEach(() => {
  i18n.global.locale.value = DEFAULT_LANGUAGE
})
