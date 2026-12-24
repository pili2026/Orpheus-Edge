import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import InstanceConfigView from '@/views/config/InstanceConfigView.vue'
import i18n from '@/i18n'
import { useUIStore } from '@/stores/ui'
import type { DriverModelInfo } from '@/stores/instance_config'
import type { InstanceConfigRequest, InstanceConfigResponse } from '@/api/instanceConfig'
import type { PinMappingModelInfo } from '@/api/pinMapping'
import { scheduledHasFindings } from '@/test-utils/scheduledConstraints'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import {
  STUBS,
  DIRECTIVES,
  BackupDialogStub,
  InverterConstraintDialogStub,
  PinConfigDialogStub,
  PinMappingViewDialogStub,
} from './configViewHarness'

// ==================== Instance and Pin Mapping lists on a phone ====================
//
// At xs every list renders as cards (ConfigRecordList), one per row, with the
// row's fields and the same actions as the table; at sm and up the tables return.

const { confirm, message, axiosGet, ioActions } = vi.hoisted(() => ({
  confirm: vi.fn(async (): Promise<unknown> => undefined),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  axiosGet: vi.fn(async (): Promise<unknown> => ({ data: {} })),
  ioActions: { exportConfig: vi.fn(), importConfig: vi.fn(async () => undefined) },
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
const pinMappingState = { models: ref<PinMappingModelInfo[]>([]), isLoading: ref(false) }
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
  useConfigIOStore: () => ({ isImporting: false, ...ioActions }),
}))

// The harness's `el-tag` drops its attributes; this one keeps the test id.
const ElTagStub = defineComponent({
  props: ['type'],
  setup(props, { slots }) {
    return () => h('span', { 'data-type': props.type }, slots.default?.())
  },
})

// One layout tier for the whole file (useBreakpoint is a module singleton): a phone.
let media: MatchMediaStub
beforeAll(() => {
  media = installMatchMedia(390)
})
afterAll(() => {
  media.uninstall()
})

enableAutoUnmount(afterEach)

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

const cards = (wrapper: Wrapper, listId: string) =>
  wrapper.findAll(`[data-testid="${listId}"] > li`)

/** The card's button whose text is exactly `text`, failing loudly if absent. */
const cardButton = (wrapper: Wrapper, listId: string, index: number, text: string) => {
  const button = cards(wrapper, listId)
    [index]!.findAll('button')
    .find((b) => b.text() === text)
  if (!button) throw new Error(`button "${text}" not found on card ${index} of ${listId}`)
  return button
}

describe('InstanceConfigView on a phone', () => {
  const t = computed(() => i18n.global.messages.value[i18n.global.locale.value])

  beforeEach(() => {
    setActivePinia(createPinia())
    useUIStore().setLocale('en')
    vi.clearAllMocks()
    media.setWidth(390)
    instanceState.driverModels.value = [
      { model: 'INV1', device_type: 'inverter', pin_names: [], slave_ids: [1] },
      { model: 'INV2', device_type: 'inverter', pin_names: [], slave_ids: [7] },
    ]
    instanceState.inverterModels.value = ['INV1', 'INV2']
    instanceState.aiModels.value = ['AI1']
    instanceState.diModels.value = ['DI1']
    instanceState.config.value = {
      status: 'ok',
      global_defaults: null,
      devices: {
        INV1: {
          instances: {
            '1': {
              initialization: { startup_frequency: 50, auto_turn_on: true },
              constraints: { RW_HZ: { min: 35, max: 55 } },
              pins: null,
              scheduled_constraints: scheduledHasFindings(),
            },
          },
        },
        INV2: { instances: {} },
        AI1: {
          instances: {
            '2': {
              initialization: null,
              constraints: null,
              pins: { AIn01: { remark: null }, AIn02: { remark: null } },
            },
          },
        },
        DI1: {
          instances: {
            '3': { initialization: null, constraints: null, pins: { DIn01: { remark: 'Pump' } } },
          },
        },
      },
      generation: 1,
      checksum: null,
      modified_at: null,
    }
    pinMappingState.models.value = [{ model: 'INV1', has_override: true, source: 'override' }]
  })

  it('renders every list as cards and no table', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="table"]').exists()).toBe(false)
    expect(cards(wrapper, 'inverter-records')).toHaveLength(2)
    expect(cards(wrapper, 'ai-module-records')).toHaveLength(1)
    expect(cards(wrapper, 'di-module-records')).toHaveLength(1)
    expect(cards(wrapper, 'pin-mapping-records')).toHaveLength(1)
  })

  it('an inverter card shows the row fields, the range and its time-window tags', async () => {
    const wrapper = mountView()
    await flushPromises()

    const card = cards(wrapper, 'inverter-records')[0]!
    const labels = t.value.instanceConfig
    expect(card.find('.config-record-title').text()).toBe('INV1')
    const fields = card.findAll('.config-record-field').map((field) => ({
      label: field.find('dt').text(),
      value: field.find('dd').text(),
    }))
    expect(fields.map((field) => field.label)).toEqual([
      labels.slaveId,
      labels.startupFreq,
      labels.autoTurnOn,
      labels.constraint,
    ])
    expect(fields[0]!.value).toBe('1')
    expect(fields[1]!.value).toBe('50')
    expect(fields[2]!.value).toBe('ON')
    expect(fields[3]!.value).toContain('35 ~ 55 Hz')
    expect(card.find('[data-testid="time-windows-tag"]').text()).toBe('Time-window limits ×3')
    expect(card.find('[data-testid="time-windows-findings-tag"]').text()).toBe('2 issue(s)')
  })

  it('an inverter card edits its instance like the table row', async () => {
    const wrapper = mountView()
    await flushPromises()

    await cardButton(wrapper, 'inverter-records', 0, t.value.instanceConfig.edit).trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(InverterConstraintDialogStub)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('row')).toMatchObject({ model: 'INV1', slaveId: '1' })
  })

  it('a model with no instance shows only its slave id field and an add button', async () => {
    const wrapper = mountView()
    await flushPromises()

    const card = cards(wrapper, 'inverter-records')[1]!
    expect(card.findAll('.config-record-field')).toHaveLength(1)
    expect(card.find('dd').text()).toBe(t.value.instanceConfig.noInstance)

    await cardButton(wrapper, 'inverter-records', 1, t.value.instanceConfig.addInstance).trigger(
      'click',
    )
    await flushPromises()
    expect(instanceActions.updateInstance).toHaveBeenCalledWith('INV2', '7', {
      initialization: null,
      constraints: null,
      pins: null,
    })
  })

  it('AI and DI cards show their pins as the table does and open the pin dialog', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(cards(wrapper, 'ai-module-records')[0]!.text()).toContain('AIn01, AIn02')
    expect(cards(wrapper, 'di-module-records')[0]!.text()).toContain('DIn01: Pump')

    await cardButton(wrapper, 'di-module-records', 0, t.value.instanceConfig.editPins).trigger(
      'click',
    )
    await flushPromises()
    const dialog = wrapper.findComponent(PinConfigDialogStub)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('mode')).toBe('di')
    expect(dialog.props('row')).toMatchObject({ model: 'DI1', slaveId: '3' })
  })

  it('a pin-mapping card shows its source and keeps view, export and import', async () => {
    const wrapper = mountView()
    await flushPromises()

    const card = cards(wrapper, 'pin-mapping-records')[0]!
    expect(card.find('.config-record-title').text()).toBe('INV1')
    expect(card.find('dd').text()).toBe('override')

    await cardButton(wrapper, 'pin-mapping-records', 0, t.value.common.view).trigger('click')
    await flushPromises()
    const viewDialog = wrapper.findComponent(PinMappingViewDialogStub)
    expect(viewDialog.props('visible')).toBe(true)
    expect(viewDialog.props('model')).toBe('INV1')

    await cardButton(wrapper, 'pin-mapping-records', 0, t.value.config.exportConfig).trigger(
      'click',
    )
    expect(ioActions.exportConfig).toHaveBeenCalledWith('pin_mapping', 'INV1')

    await card.get('[data-testid="upload-trigger"]').trigger('click')
    await flushPromises()
    expect(ioActions.importConfig).toHaveBeenCalledWith('pin_mapping', expect.any(File), 'INV1')
  })

  it('moving to a wider screen brings the tables back', async () => {
    const wrapper = mountView()
    await flushPromises()

    media.setWidth(768)
    await flushPromises()

    expect(wrapper.find('[data-testid="inverter-records"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="pin-mapping-records"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="table"]')).toHaveLength(4)
  })
})
