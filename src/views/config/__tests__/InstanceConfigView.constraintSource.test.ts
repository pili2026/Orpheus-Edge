import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import InstanceConfigView from '@/views/config/InstanceConfigView.vue'
import i18n from '@/i18n'
import { useUIStore } from '@/stores/ui'
import { useRestartStore } from '@/stores/restart'
import type { DriverModelInfo } from '@/stores/instance_config'
import type {
  InstanceConfigInfo,
  InstanceConfigRequest,
  InstanceConfigResponse,
} from '@/api/instanceConfig'
import type { PinMappingModelInfo } from '@/api/pinMapping'
import {
  STUBS,
  DIRECTIVES,
  BackupDialogStub,
  PinConfigDialogStub,
  PinMappingViewDialogStub,
  buttonByText,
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

// ==================== The limit that applies, in the inverter list ====================
//
// The constraint cell shows the RW_HZ limit Talos applies: the instance's own; else
// the model default, only when use_default_constraints is true (or absent, older
// Talos); else none, and Talos has no floor beneath it. The real
// InverterConstraintDialog is mounted, so adding an instance shows its hint.

const { confirm, message, axiosGet } = vi.hoisted(() => ({
  confirm: vi.fn(async (): Promise<unknown> => undefined),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  axiosGet: vi.fn(async (): Promise<unknown> => ({ data: {} })),
}))

vi.mock('@/api/client', () => ({ default: { get: axiosGet } }))
vi.mock('element-plus', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('element-plus')
  return { ...actual, ElMessage: message, ElMessageBox: { confirm } }
})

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
  updateInstance: vi.fn<
    (model: string, slaveId: string, body: InstanceConfigRequest) => Promise<void>
  >(async () => undefined),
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
  useConfigIOStore: () => ({ isImporting: false, exportConfig: vi.fn(), importConfig: vi.fn() }),
}))

// The harness's `el-tag` drops its attributes; this one keeps the type.
const ElTagStub = defineComponent({
  props: ['type'],
  setup(props, { slots }) {
    return () => h('span', { 'data-type': props.type }, slots.default?.())
  },
})

enableAutoUnmount(afterEach)
afterEach(() => localStorage.removeItem('language'))

const mountView = () =>
  mount(InstanceConfigView, {
    global: {
      stubs: {
        ...STUBS,
        'el-tag': ElTagStub,
        'el-switch': true,
        BackupDialog: BackupDialogStub,
        PinConfigDialog: PinConfigDialogStub,
        PinMappingViewDialog: PinMappingViewDialogStub,
      },
      directives: DIRECTIVES,
    },
  })
type Wrapper = ReturnType<typeof mountView>

const MODEL_DEFAULT = { min: 30, max: 50 }
type UseDefault = boolean | null | 'absent'

/** INV1 slave 1. 'absent': an older Talos left the key out. */
const showInstance = (
  useDefault: UseDefault,
  opts: { own?: boolean; modelDefault?: boolean } = {},
) => {
  const instance: InstanceConfigInfo = {
    initialization: { startup_frequency: 50, auto_turn_on: false },
    constraints: opts.own ? { RW_HZ: { min: 35, max: 55 } } : null,
    pins: null,
  }
  if (useDefault !== 'absent') instance.use_default_constraints = useDefault
  instanceState.config.value = {
    status: 'ok',
    global_defaults: null,
    devices: {
      INV1: {
        default_constraints: (opts.modelDefault ?? true) ? { RW_HZ: MODEL_DEFAULT } : null,
        instances: { '1': instance },
      },
    },
    generation: 1,
    checksum: null,
    modified_at: null,
  }
}

const cell = (wrapper: Wrapper, source: 'own' | 'default' | 'none') =>
  wrapper.find(`[data-testid="constraint-${source}"]`)
const sources = (wrapper: Wrapper) =>
  (['own', 'default', 'none'] as const).filter((s) => cell(wrapper, s).exists())

describe('InstanceConfigView: the limit that applies (AC2)', () => {
  const t = computed(() => i18n.global.messages.value[i18n.global.locale.value])

  beforeEach(() => {
    setActivePinia(createPinia())
    useUIStore().setLocale('en')
    vi.clearAllMocks()
    instanceState.driverModels.value = [
      { model: 'INV1', device_type: 'inverter', pin_names: [], slave_ids: [1] },
    ]
    instanceState.inverterModels.value = ['INV1']
    instanceState.aiModels.value = []
    instanceState.diModels.value = []
    pinMappingState.models.value = []
  })

  it.each([true, false, null, 'absent'] as const)(
    'own RW_HZ (stored %s): its own range, no tag',
    async (useDefault) => {
      showInstance(useDefault, { own: true })
      const wrapper = mountView()
      await flushPromises()

      expect(sources(wrapper)).toEqual(['own'])
      expect(cell(wrapper, 'own').text()).toBe('35 ~ 55 Hz')
    },
  )

  it.each([
    ['true', true],
    ['absent (older Talos)', 'absent'],
  ] as const)('none + %s + model default: the default and its tag', async (_, useDefault) => {
    showInstance(useDefault)
    const wrapper = mountView()
    await flushPromises()

    expect(sources(wrapper)).toEqual(['default'])
    expect(cell(wrapper, 'default').text()).toBe(
      `30 ~ 50 Hz ${t.value.instanceConfig.constraintDefaultTag}`,
    )
  })

  it.each([
    ['false', false],
    ['null', null],
  ] as const)('none + %s: no frequency limit, though the model has a default', async (_, ud) => {
    showInstance(ud)
    const wrapper = mountView()
    await flushPromises()

    expect(sources(wrapper)).toEqual(['none'])
    expect(cell(wrapper, 'none').text()).toBe('No frequency limit')
    expect(wrapper.text()).not.toContain('30 ~ 50 Hz')
  })

  it.each([true, false, null, 'absent'] as const)(
    'no model default (stored %s): no frequency limit',
    async (useDefault) => {
      showInstance(useDefault, { modelDefault: false })
      const wrapper = mountView()
      await flushPromises()

      expect(sources(wrapper)).toEqual(['none'])
    },
  )

  it('never shows the old "60 Hz (system)" label', async () => {
    showInstance(false, { modelDefault: false })
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).not.toContain('60 Hz')
    expect(wrapper.text()).not.toContain('system')
  })

  it('zh-TW wording', async () => {
    useUIStore().setLocale('zh-TW')
    showInstance(true)
    const withDefault = mountView()
    await flushPromises()
    expect(cell(withDefault, 'default').text()).toBe('30 ~ 50 Hz 型號預設')

    showInstance(false)
    const none = mountView()
    await flushPromises()
    expect(cell(none, 'none').text()).toBe('無頻率限制')
  })
})

describe('InstanceConfigView: adding an instance opens the dialog on the refetched row (AC3)', () => {
  const t = computed(() => i18n.global.messages.value[i18n.global.locale.value])

  beforeEach(() => {
    setActivePinia(createPinia())
    useUIStore().setLocale('en')
    vi.clearAllMocks()
    // INV2 has a model default and no instance yet; one slave id, so it is added directly.
    instanceState.driverModels.value = [
      { model: 'INV2', device_type: 'inverter', pin_names: [], slave_ids: [5] },
    ]
    instanceState.inverterModels.value = ['INV2']
    instanceState.aiModels.value = []
    instanceState.diModels.value = []
    pinMappingState.models.value = []
    instanceState.config.value = {
      status: 'ok',
      global_defaults: null,
      devices: { INV2: { default_constraints: { RW_HZ: MODEL_DEFAULT }, instances: {} } },
      generation: 1,
      checksum: null,
      modified_at: null,
    }
  })

  const addWithStored = (useDefault: UseDefault) =>
    instanceActions.fetchConfig.mockImplementationOnce(async () => {
      const instance: InstanceConfigInfo = { initialization: null, constraints: null, pins: null }
      if (useDefault !== 'absent') instance.use_default_constraints = useDefault
      instanceState.config.value!.devices.INV2!.instances['5'] = instance
    })

  const hint = (wrapper: Wrapper) => wrapper.find('[data-testid="constraint-hint"]')

  it('Talos stores true for a new instance: the hint names the model default', async () => {
    const wrapper = mountView()
    await flushPromises()
    addWithStored(true) // after the mount's own fetchConfig

    await buttonByText(wrapper, t.value.instanceConfig.addInstance).trigger('click')
    await flushPromises()

    expect(instanceActions.updateInstance).toHaveBeenCalledWith('INV2', '5', {
      initialization: null,
      constraints: null,
      pins: null,
    })
    expect(hint(wrapper).text()).toContain(
      'No instance limit; the model default 30 ~ 50 Hz applies.',
    )
    expect(message.error).not.toHaveBeenCalled()
  })

  it('a stored false is what the dialog reads: no limit applies', async () => {
    const wrapper = mountView()
    await flushPromises()
    addWithStored(false) // after the mount's own fetchConfig

    await buttonByText(wrapper, t.value.instanceConfig.addInstance).trigger('click')
    await flushPromises()

    expect(hint(wrapper).text()).toContain(t.value.instanceConfig.constraintHintNone)
  })

  it('the instance missing after the refetch: no dialog, a loud error, still pending', async () => {
    // fetchConfig leaves the store without INV2/5.
    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, t.value.instanceConfig.addInstance).trigger('click')
    await flushPromises()

    expect(instanceActions.updateInstance).toHaveBeenCalledTimes(1)
    expect(hint(wrapper).exists()).toBe(false)
    expect(message.error).toHaveBeenCalledWith(t.value.instanceConfig.saveFailed)
    // The PUT landed, so a restart is still due.
    expect(useRestartStore().pendingScopes.has('instance')).toBe(true)
  })
})
