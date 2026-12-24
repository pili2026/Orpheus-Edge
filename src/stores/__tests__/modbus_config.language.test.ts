import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import i18n from '@/i18n'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import { useConfigStore } from '@/stores/modbus_config'

// The store words its own failures. It may be created outside any component, where
// vue-i18n's useI18n() throws, and it must use the language at the time of the failure.

const { messageError, axiosGet } = vi.hoisted(() => ({ messageError: vi.fn(), axiosGet: vi.fn() }))

vi.mock('@/api/client', () => ({ default: { get: axiosGet, isAxiosError: () => false } }))
vi.mock('element-plus', () => ({ ElMessage: { error: messageError, success: vi.fn() } }))

describe('modbus config store messages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // Not an Error and without a server message, so the store falls back to its own text.
    axiosGet.mockRejectedValue({})
  })

  it('works when the store is created outside a component', async () => {
    await expect(useConfigStore().fetchConfig()).rejects.toEqual({})

    expect(messageError).toHaveBeenCalledWith(zhTW.config.common.loadFailed)
  })

  it('uses the language selected after the store was created', async () => {
    const store = useConfigStore()
    i18n.global.locale.value = 'en'

    await expect(store.fetchConfig()).rejects.toEqual({})

    expect(messageError).toHaveBeenCalledWith(en.config.common.loadFailed)
    expect(store.error).toBe(en.config.common.loadFailed)
  })
})
