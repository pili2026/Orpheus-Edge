/**
 * 格式化工具函數
 */
import i18n from '@/i18n'
import type { Language } from '@/types'

/**
 * 格式化時間戳記為可讀格式
 */
export function formatTimestamp(timestamp: string | number | Date): string {
  try {
    const date = new Date(timestamp)
    if (isNaN(date.getTime())) {
      return i18n.global.t('common.invalidDate')
    }

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const seconds = String(date.getSeconds()).padStart(2, '0')

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
  } catch (error) {
    console.error('Failed to format timestamp:', error)
    return i18n.global.t('common.invalidDate')
  }
}

/**
 * A date and time in the UI language's conventions. Without an explicit locale,
 * toLocaleString follows the browser's language, so an English UI on a zh-TW
 * browser would show 「下午」.
 */
export function formatLocalizedDateTime(
  timestamp: string | number | Date,
  locale: Language,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Date(timestamp).toLocaleString(locale, options)
}
