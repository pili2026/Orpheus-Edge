import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import InverterConstraintDialog from '@/components/config/InverterConstraintDialog.vue'
import type { InstanceConfigInfo, InstanceConfigRequest } from '@/stores/instance_config'
import type { I18nMessages } from '@/types/i18n'
import en from '@/locales/en'
import zhTW from '@/locales/zh-TW'

// ==================== use_default_constraints is Talos's to keep ====================
//
// The dialog never sends use_default_constraints: a PUT without it keeps the stored
// value. With the limit switched off it says which limit will apply once saved:
// the model default (only when the instance falls back to it) or none at all.

const { locale } = vi.hoisted(() => ({ locale: { messages: null as unknown } }))

const t = ref<I18nMessages>(en)
locale.messages = t

vi.mock('pinia', () => ({ storeToRefs: (s: unknown) => s }))
vi.mock('@/stores/ui', () => ({
  useUIStore: () => ({ t: locale.messages, locale: ref('en') }),
}))

const PassThroughStub = defineComponent({
  inheritAttrs: false,
  setup(_, { slots }) {
    return () => h('div', [slots.header?.(), slots.default?.(), slots.footer?.()])
  },
})
const ElAlertStub = defineComponent({
  props: ['title', 'type'],
  setup(props) {
    return () => h('div', { 'data-type': props.type }, String(props.title ?? ''))
  },
})
const ElButtonStub = defineComponent({
  emits: ['click'],
  setup(_, { emit, slots }) {
    return () => h('button', { onClick: () => emit('click') }, slots.default?.())
  },
})
// A clickable switch: the tests turn the limit on and off as a user would.
const ElSwitchStub = defineComponent({
  props: ['modelValue'],
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        type: 'checkbox',
        'data-testid': 'constraint-switch',
        checked: props.modelValue,
        onClick: () => emit('update:modelValue', !props.modelValue),
      })
  },
})

const STUBS = {
  'el-dialog': PassThroughStub,
  'el-form': PassThroughStub,
  'el-form-item': PassThroughStub,
  'el-input-number': true,
  'el-switch': ElSwitchStub,
  'el-divider': true,
  'el-alert': ElAlertStub,
  'el-button': ElButtonStub,
}

const MODEL_DEFAULT = { min: 30, max: 50 }
const OWN = { RW_HZ: { min: 35, max: 55 } }

type UseDefault = boolean | null | 'absent'

/** A row as InstanceConfigView builds it. 'absent': an older Talos left the key out. */
const rowWith = (
  useDefault: UseDefault,
  opts: { own?: boolean; modelDefault?: { min: number; max: number } } = {},
) => {
  const instance: InstanceConfigInfo = {
    initialization: { startup_frequency: 50, auto_turn_on: false },
    constraints: opts.own ? OWN : null,
    pins: null,
  }
  if (useDefault !== 'absent') instance.use_default_constraints = useDefault
  return {
    model: 'INV1',
    slaveId: '1',
    instance,
    defaultConstraint: 'modelDefault' in opts ? opts.modelDefault : MODEL_DEFAULT,
    isEmpty: false,
  }
}

const mountDialog = (row: ReturnType<typeof rowWith>) =>
  mount(InverterConstraintDialog, {
    props: { visible: true, isSaving: false, row },
    global: { stubs: STUBS },
  })
type Wrapper = ReturnType<typeof mountDialog>

const hint = (wrapper: Wrapper) => wrapper.find('[data-testid="constraint-hint"]')
/** The 啟用限制 switch: the second one, after 自動啟動. */
const toggle = async (wrapper: Wrapper) => {
  const switches = wrapper.findAll('[data-testid="constraint-switch"]')
  expect(switches).toHaveLength(2)
  await switches[1]!.trigger('click')
  await flushPromises()
}
const save = async (wrapper: Wrapper): Promise<InstanceConfigRequest> => {
  const button = wrapper.findAll('button').find((b) => b.text() === t.value.common.save)
  expect(button, 'save button not found').toBeTruthy()
  await button!.trigger('click')
  const emitted = wrapper.emitted('save')
  expect(emitted).toHaveLength(1)
  return emitted![0]![0] as InstanceConfigRequest
}

const defaultHint = (messages: I18nMessages) =>
  messages.instanceConfig.constraintHintDefault.replace('{min}', '30').replace('{max}', '50')

describe('InverterConstraintDialog: use_default_constraints', () => {
  beforeEach(() => {
    t.value = en
  })

  describe('AC1: the save body never carries use_default_constraints', () => {
    it.each([true, false, null, 'absent'] as const)(
      'switch off (stored %s): no key, constraints null',
      async (useDefault) => {
        const body = await save(mountDialog(rowWith(useDefault)))
        expect(body).not.toHaveProperty('use_default_constraints')
        expect(body.constraints).toBeNull()
      },
    )

    it.each([true, false, null, 'absent'] as const)(
      'switch on (stored %s): no key, own limit sent',
      async (useDefault) => {
        const body = await save(mountDialog(rowWith(useDefault, { own: true })))
        expect(body).not.toHaveProperty('use_default_constraints')
        expect(body.constraints).toEqual(OWN)
      },
    )

    it('switched off by the user: no key', async () => {
      const wrapper = mountDialog(rowWith(false, { own: true }))
      await toggle(wrapper)
      const body = await save(wrapper)
      expect(body).not.toHaveProperty('use_default_constraints')
      expect(body.constraints).toBeNull()
    })

    it('switched on by the user: no key', async () => {
      const wrapper = mountDialog(rowWith(true))
      await toggle(wrapper)
      const body = await save(wrapper)
      expect(body).not.toHaveProperty('use_default_constraints')
      expect(body.constraints).toEqual({ RW_HZ: MODEL_DEFAULT })
    })

    it('the request type rejects the key (checked by npm run type-check)', () => {
      const body: InstanceConfigRequest = {
        constraints: null,
        // @ts-expect-error -- use_default_constraints is read side only.
        use_default_constraints: true,
      }
      expect(body).toBeTruthy()
    })
  })

  describe('AC3: the hint with the limit switched off', () => {
    it.each([
      ['true', true],
      ['absent (older Talos)', 'absent'],
    ] as const)('falls back (%s) with a model default: the default range', (_, useDefault) => {
      const wrapper = mountDialog(rowWith(useDefault))
      expect(hint(wrapper).text()).toBe(defaultHint(en))
      expect(hint(wrapper).attributes('data-type')).toBe('info')
    })

    it.each([
      ['false', false],
      ['null', null],
    ] as const)('no fallback (%s): no limit applies', (_, useDefault) => {
      const wrapper = mountDialog(rowWith(useDefault))
      expect(hint(wrapper).text()).toBe(en.instanceConfig.constraintHintNone)
    })

    it.each([true, false, null, 'absent'] as const)(
      'no model default (stored %s): no limit applies',
      (useDefault) => {
        const wrapper = mountDialog(rowWith(useDefault, { modelDefault: undefined }))
        expect(hint(wrapper).text()).toBe(en.instanceConfig.constraintHintNone)
      },
    )

    it('switch on: no hint; switched off: the hint for what applies once saved', async () => {
      const wrapper = mountDialog(rowWith(false, { own: true }))
      expect(hint(wrapper).exists()).toBe(false)

      await toggle(wrapper)
      expect(hint(wrapper).text()).toBe(en.instanceConfig.constraintHintNone)

      await toggle(wrapper)
      expect(hint(wrapper).exists()).toBe(false)
    })

    it('an own limit switched off on an instance that falls back: the default range', async () => {
      const wrapper = mountDialog(rowWith(true, { own: true }))
      await toggle(wrapper)
      expect(hint(wrapper).text()).toBe(defaultHint(en))
    })

    it('zh-TW wording', () => {
      t.value = zhTW
      expect(hint(mountDialog(rowWith(true))).text()).toBe(
        '未設定個別限制，將套用型號預設 30 ~ 50 Hz。',
      )
      expect(hint(mountDialog(rowWith(false))).text()).toBe(
        '未設定個別限制，且此實例不使用型號預設：不套用任何頻率限制。',
      )
    })
  })
})

// ==================== Locale parity ====================

const NEW_KEYS = [
  'constraintNone',
  'constraintDefaultTag',
  'constraintHintDefault',
  'constraintHintNone',
] as const

describe('instanceConfig constraint-source keys, locale parity', () => {
  it('zh-TW and en both carry every new key, non-empty', () => {
    for (const key of NEW_KEYS) {
      expect(en.instanceConfig[key], `en ${key}`).toBeTruthy()
      expect(zhTW.instanceConfig[key], `zh-TW ${key}`).toBeTruthy()
    }
  })

  it('both keep {min} and {max} in the default hint', () => {
    for (const messages of [en, zhTW]) {
      expect(messages.instanceConfig.constraintHintDefault).toContain('{min}')
      expect(messages.instanceConfig.constraintHintDefault).toContain('{max}')
    }
  })

  it('zh-TW wording as agreed', () => {
    expect(zhTW.instanceConfig.constraintNone).toBe('無頻率限制')
    expect(zhTW.instanceConfig.constraintDefaultTag).toBe('型號預設')
    expect(en.instanceConfig.constraintNone).toBe('No frequency limit')
  })
})
