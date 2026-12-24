import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import InstanceConfigView from '@/views/config/InstanceConfigView.vue'
import i18n from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { DriverModelInfo } from '@/stores/instance_config'
import type {
  InstanceConfigInfo,
  InstanceConfigRequest,
  InstanceConfigResponse,
  ScheduledConstraintsInfo,
} from '@/api/instanceConfig'
import type { PinMappingModelInfo } from '@/api/pinMapping'
import {
  scheduledHasFindings,
  scheduledLocked,
  scheduledLockedWithOverlap,
  scheduledNoFindings,
  scheduledNone,
  scheduledUnreadable,
  scheduledUnrecognised,
} from '@/test-utils/scheduledConstraints'
import {
  STUBS,
  DIRECTIVES,
  BackupDialogStub,
  InverterConstraintDialogStub,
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

// ==================== Time-window tags in the inverter list ====================
//
// Each instance's constraint cell tags its time-window limits by Talos's state
// (Jira AT-853). An instance without `scheduled_constraints` comes from an older
// Talos and renders exactly as before.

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

// The harness's `el-tag` drops its attributes; this one keeps the test id and type.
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
        BackupDialog: BackupDialogStub,
        InverterConstraintDialog: InverterConstraintDialogStub,
        PinConfigDialog: PinConfigDialogStub,
        PinMappingViewDialog: PinMappingViewDialogStub,
      },
      directives: DIRECTIVES,
    },
  })
type Wrapper = ReturnType<typeof mountView>

/** One inverter, INV1 slave 1, with base limits 35 ~ 55 Hz and the given windows. */
const showInstance = (scheduled?: ScheduledConstraintsInfo) => {
  const instance: InstanceConfigInfo = {
    initialization: { startup_frequency: 50, auto_turn_on: false },
    constraints: { RW_HZ: { min: 35, max: 55 } },
    pins: null,
  }
  if (scheduled) instance.scheduled_constraints = scheduled
  instanceState.config.value = {
    status: 'ok',
    global_defaults: null,
    devices: { INV1: { instances: { '1': instance } } },
    generation: 1,
    checksum: null,
    modified_at: null,
  }
}

const tags = (wrapper: Wrapper) => wrapper.find('[data-testid="time-window-tags"]')
const tag = (wrapper: Wrapper, id: string) => wrapper.find(`[data-testid="${id}"]`)

describe('InstanceConfigView: time-window tags', () => {
  const t = computed(() => i18n.global.messages.value[i18n.global.locale.value])
  const tw = computed(() => t.value.instanceConfig.timeWindows)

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

  it('older Talos (field absent): the cell is exactly as with no windows, no extra text', async () => {
    showInstance()
    const absent = mountView()
    await flushPromises()

    expect(tags(absent).exists()).toBe(false)
    expect(absent.text()).toContain('35 ~ 55 Hz')
    expect(absent.text()).not.toContain(tw.value.title)

    showInstance(scheduledNone())
    const none = mountView()
    await flushPromises()
    expect(none.html()).toBe(absent.html())
  })

  it('none: no tag', async () => {
    showInstance(scheduledNone())
    const wrapper = mountView()
    await flushPromises()
    expect(tags(wrapper).exists()).toBe(false)
  })

  it('no_findings: one tag with the window count', async () => {
    showInstance(scheduledNoFindings())
    const wrapper = mountView()
    await flushPromises()

    expect(tag(wrapper, 'time-windows-tag').text()).toBe('Time-window limits ×2')
    expect(tag(wrapper, 'time-windows-tag').attributes('data-type')).toBe('primary')
    expect(tag(wrapper, 'time-windows-locked-tag').exists()).toBe(false)
    expect(tag(wrapper, 'time-windows-findings-tag').exists()).toBe(false)
    // The base range is still shown beside it.
    expect(wrapper.text()).toContain('35 ~ 55 Hz')
  })

  it('has_findings: a warning tag and the finding count', async () => {
    showInstance(scheduledHasFindings())
    const wrapper = mountView()
    await flushPromises()

    expect(tag(wrapper, 'time-windows-tag').text()).toBe('Time-window limits ×3')
    expect(tag(wrapper, 'time-windows-tag').attributes('data-type')).toBe('warning')
    expect(tag(wrapper, 'time-windows-findings-tag').text()).toBe('2 issue(s)')
  })

  it('locked: the window tag and a locked tag', async () => {
    showInstance(scheduledLocked())
    const wrapper = mountView()
    await flushPromises()

    expect(tag(wrapper, 'time-windows-tag').text()).toBe('Time-window limits ×2')
    expect(tag(wrapper, 'time-windows-locked-tag').text()).toBe(tw.value.lockedTag)
    // Talos's locked_instance finding restates the lock: no count for it.
    expect(tag(wrapper, 'time-windows-findings-tag').exists()).toBe(false)
  })

  it('locked + overlap: the locked tag and a count of 1 for the overlap', async () => {
    showInstance(scheduledLockedWithOverlap())
    const wrapper = mountView()
    await flushPromises()

    expect(tag(wrapper, 'time-windows-tag').text()).toBe('Time-window limits ×3')
    expect(tag(wrapper, 'time-windows-locked-tag').text()).toBe(tw.value.lockedTag)
    expect(tag(wrapper, 'time-windows-findings-tag').text()).toBe('1 issue(s)')
  })

  it('unreadable: one danger tag, no window count', async () => {
    showInstance(scheduledUnreadable())
    const wrapper = mountView()
    await flushPromises()

    expect(tags(wrapper).findAll('span[data-type]')).toHaveLength(1)
    expect(tag(wrapper, 'time-windows-tag').text()).toBe(tw.value.unreadableTag)
    expect(tag(wrapper, 'time-windows-tag').attributes('data-type')).toBe('danger')
  })

  it('a state this build does not know: one warning tag, no window count, no lock', async () => {
    showInstance(scheduledUnrecognised())
    const wrapper = mountView()
    await flushPromises()

    expect(tags(wrapper).findAll('span[data-type]')).toHaveLength(1)
    expect(tag(wrapper, 'time-windows-tag').text()).toBe('Unrecognised time-window limit state')
    expect(tag(wrapper, 'time-windows-tag').attributes('data-type')).toBe('warning')
    expect(wrapper.text()).not.toContain('Time-window limits ×')

    useUIStore().setLocale('zh-TW')
    await flushPromises()
    expect(tag(wrapper, 'time-windows-tag').text()).toBe('時段限制狀態無法辨識')
  })

  it('zh-TW: 時段限制, never 排程', async () => {
    useUIStore().setLocale('zh-TW')
    showInstance(scheduledHasFindings())
    const wrapper = mountView()
    await flushPromises()

    expect(tag(wrapper, 'time-windows-tag').text()).toBe('時段限制 ×3')
    expect(tag(wrapper, 'time-windows-findings-tag').text()).toBe('2 項問題')
    expect(wrapper.text()).not.toContain('排程')
  })

  it('the edit dialog gets the instance with its windows', async () => {
    const scheduled = scheduledLocked()
    showInstance(scheduled)
    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, t.value.instanceConfig.edit).trigger('click')
    await flushPromises()

    const row = wrapper.findComponent(InverterConstraintDialogStub).props('row')
    expect(row.instance.scheduled_constraints).toEqual(scheduled)
    expect(confirm).not.toHaveBeenCalled()
  })

  it('saving from the dialog sends the dialog payload alone, never the row windows (AC4)', async () => {
    showInstance(scheduledLocked())
    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, t.value.instanceConfig.edit).trigger('click')
    await flushPromises()
    // What InverterConstraintDialog emits: the base-limit form alone.
    const payload = {
      initialization: { startup_frequency: 50, auto_turn_on: false },
      constraints: { RW_HZ: { min: 35, max: 55 } },
    }
    wrapper.findComponent(InverterConstraintDialogStub).vm.$emit('save', payload)
    await flushPromises()

    expect(instanceActions.updateInstance).toHaveBeenCalledTimes(1)
    const [model, slaveId, body] = instanceActions.updateInstance.mock.calls[0]!
    expect([model, slaveId]).toEqual(['INV1', '1'])
    expect(body).toStrictEqual(payload)
    expect(Object.keys(body)).not.toContain('scheduled_constraints')
  })
})
