import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import InstanceConfigView from '@/views/config/InstanceConfigView.vue'
import { useUIStore } from '@/stores/ui'
import type { DriverModelInfo } from '@/stores/instance_config'
import type { InstanceConfigResponse } from '@/api/instanceConfig'
import type { PinMappingModelInfo } from '@/api/pinMapping'
import {
  STUBS,
  DIRECTIVES,
  BackupDialogStub,
  InverterConstraintDialogStub,
  PinConfigDialogStub,
  PinMappingViewDialogStub,
} from './configViewHarness'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'

// The settings views pick tables or cards by useBreakpoint, which needs matchMedia.
// Every test here runs at a laptop width, where the tables render.
let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(1366)
})
afterAll(() => {
  media.uninstall()
})

// The metadata card's "last modified" follows the UI language, not the browser's.

vi.mock('@/api/client', () => ({
  default: { get: vi.fn(async () => ({ data: {} })), post: vi.fn(async () => ({ data: {} })) },
}))

const instanceState = {
  config: ref<InstanceConfigResponse | null>(null),
  driverModels: ref<DriverModelInfo[]>([]),
  isLoading: ref(false),
  isSaving: ref(false),
  inverterModels: ref<string[]>([]),
  aiModels: ref<string[]>([]),
  diModels: ref<string[]>([]),
}
const instanceActions = {
  fetchConfig: vi.fn(async () => undefined),
  fetchDriverModels: vi.fn(async () => undefined),
  updateInstance: vi.fn(async () => undefined),
}
const pinMappingState = { models: ref<PinMappingModelInfo[]>([]) }
const pinMappingActions = { fetchModels: vi.fn(async () => undefined) }

vi.mock('@/stores/instance_config', async () => {
  const { reactive } = await import('vue')
  return { useInstanceConfigStore: () => reactive({ ...instanceState, ...instanceActions }) }
})
vi.mock('@/stores/pin_mapping', async () => {
  const { reactive } = await import('vue')
  return { usePinMappingStore: () => reactive({ ...pinMappingState, ...pinMappingActions }) }
})
vi.mock('@/stores/config_io', () => ({
  useConfigIOStore: () => ({
    isImporting: ref(false),
    exportConfig: vi.fn(),
    importConfig: vi.fn(async () => undefined),
  }),
}))

enableAutoUnmount(afterEach)

const MODIFIED_AT = '2026-12-18T09:05:07Z'

const mountView = () =>
  mount(InstanceConfigView, {
    global: {
      stubs: {
        ...STUBS,
        BackupDialog: BackupDialogStub,
        InverterConstraintDialog: InverterConstraintDialogStub,
        PinConfigDialog: PinConfigDialogStub,
        PinMappingViewDialog: PinMappingViewDialogStub,
      },
      directives: DIRECTIVES,
    },
  })

const metadataText = (wrapper: ReturnType<typeof mountView>) => wrapper.get('.metadata-grid').text()

describe('InstanceConfigView last modified', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    instanceState.config.value = {
      status: 'ok',
      global_defaults: null,
      devices: {},
      generation: 1,
      checksum: null,
      modified_at: MODIFIED_AT,
    }
  })

  it('shows the English format under the en UI', async () => {
    useUIStore().setLanguage('en')
    const wrapper = mountView()
    await flushPromises()

    expect(metadataText(wrapper)).toContain(new Date(MODIFIED_AT).toLocaleString('en'))
    expect(metadataText(wrapper)).not.toMatch(/[上下]午/)
  })

  it('shows the Traditional Chinese format under the zh-TW UI', async () => {
    useUIStore().setLanguage('zh-TW')
    const wrapper = mountView()
    await flushPromises()

    expect(metadataText(wrapper)).toContain(new Date(MODIFIED_AT).toLocaleString('zh-TW'))
  })

  it('follows a language switch without a reload', async () => {
    useUIStore().setLanguage('zh-TW')
    const wrapper = mountView()
    await flushPromises()

    useUIStore().setLanguage('en')
    await flushPromises()

    expect(metadataText(wrapper)).toContain(new Date(MODIFIED_AT).toLocaleString('en'))
  })
})
