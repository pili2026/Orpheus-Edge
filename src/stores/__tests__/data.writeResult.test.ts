import { beforeEach, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import zhTW from '@/i18n/locales/zh-TW'
import { useDataStore } from '@/stores/data'

beforeEach(() => {
  setActivePinia(createPinia())
})

it.each([
  ['the reason Talos gave', 'RW_HZ out of range', 'RW_HZ out of range'],
  ['that none was given', undefined, zhTW.deviceControl.writeError.noReason],
])('logs a failed write with %s', (_, error, logged) => {
  const store = useDataStore()
  store.handleWriteResult({
    success: false,
    device_id: 'VFD_1',
    parameter: 'RW_HZ',
    value: 70,
    error,
  })
  expect(store.logs.at(-1)).toMatchObject({
    type: 'error',
    message: `✗ Write failed: RW_HZ - ${logged}`,
  })
})
