import { describe, expect, it } from 'vitest'
import { formatLocalizedDateTime } from '@/utils/formatter'

// 2026-12-18 09:05:07 UTC; timeZone pins the wall clock so the assertions hold on any machine.
const TIMESTAMP = '2026-12-18T09:05:07Z'
const UTC: Intl.DateTimeFormatOptions = { timeZone: 'UTC' }

describe('formatLocalizedDateTime', () => {
  it('formats in English for the en UI, whatever the browser language', () => {
    const text = formatLocalizedDateTime(TIMESTAMP, 'en', UTC)

    expect(text).toContain('AM')
    expect(text).toContain('12/18/2026')
    expect(text).not.toMatch(/[上下]午/)
  })

  it('formats in Traditional Chinese for the zh-TW UI', () => {
    const text = formatLocalizedDateTime(TIMESTAMP, 'zh-TW', UTC)

    expect(text).toContain('上午')
    expect(text).toContain('2026/12/18')
  })

  it('applies the caller options', () => {
    const text = formatLocalizedDateTime(TIMESTAMP, 'en', {
      ...UTC,
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

    expect(text).toBe('12/18, 09:05:07 AM')
  })

  it('accepts a Date as well as an ISO string', () => {
    expect(formatLocalizedDateTime(new Date(TIMESTAMP), 'en', UTC)).toBe(
      formatLocalizedDateTime(TIMESTAMP, 'en', UTC),
    )
  })
})
