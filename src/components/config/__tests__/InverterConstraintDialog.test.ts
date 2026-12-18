import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import InverterConstraintDialog from '@/components/config/InverterConstraintDialog.vue'
import type { InstanceConfigInfo, ScheduledConstraintsInfo } from '@/stores/instance_config'
import type { I18nMessages } from '@/types/i18n'
import en from '@/locales/en'
import zhTW from '@/locales/zh-TW'
import {
  scheduledHasFindings,
  scheduledLocked,
  scheduledLockedWithOverlap,
  scheduledNoFindings,
  scheduledNone,
  scheduledUnreadable,
  scheduledUnrecognised,
} from '@/test-utils/scheduledConstraints'

// ==================== Time-window limits, read-only ====================
//
// Talos returns an instance's time-window limits with a config-level state (Jira
// AT-853). The dialog shows them and never sends them back: its save payload is
// built from the base-limit form alone, and Talos keeps the stored windows.

const { confirm, locale } = vi.hoisted(() => ({
  confirm: vi.fn(),
  locale: { messages: null as unknown },
}))

const t = ref<I18nMessages>(en)
locale.messages = t

vi.mock('pinia', () => ({ storeToRefs: (s: unknown) => s }))
vi.mock('@/stores/ui', () => ({
  useUIStore: () => ({ t: locale.messages, locale: ref('en') }),
}))
vi.mock('element-plus', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('element-plus')
  return { ...actual, ElMessageBox: { confirm } }
})

const PassThroughStub = defineComponent({
  inheritAttrs: false,
  setup(_, { slots }) {
    return () => h('div', [slots.header?.(), slots.default?.(), slots.footer?.()])
  },
})
// Keeps the alert's title, type and test id, and its description slot.
const ElAlertStub = defineComponent({
  props: ['title', 'type'],
  setup(props, { slots }) {
    return () =>
      h('div', { 'data-type': props.type }, [
        h('span', { 'data-part': 'title' }, String(props.title ?? '')),
        slots.default?.(),
      ])
  },
})
const ElButtonStub = defineComponent({
  emits: ['click'],
  setup(_, { emit, slots }) {
    return () => h('button', { onClick: () => emit('click') }, slots.default?.())
  },
})
const ElFormItemStub = defineComponent({
  props: ['label'],
  setup(props, { slots }) {
    return () => h('div', [String(props.label ?? ''), slots.default?.()])
  },
})

const STUBS = {
  'el-dialog': PassThroughStub,
  'el-form': PassThroughStub,
  'el-form-item': ElFormItemStub,
  'el-input-number': true,
  'el-switch': true,
  'el-divider': true,
  'el-alert': ElAlertStub,
  'el-button': ElButtonStub,
}

const rowWith = (scheduled?: ScheduledConstraintsInfo) => {
  const instance: InstanceConfigInfo = {
    initialization: { startup_frequency: 50, auto_turn_on: true },
    constraints: { RW_HZ: { min: 35, max: 55 } },
    pins: null,
  }
  if (scheduled) instance.scheduled_constraints = scheduled
  return { model: 'INV1', slaveId: '1', instance, isEmpty: false }
}

const mountDialog = (scheduled?: ScheduledConstraintsInfo) =>
  mount(InverterConstraintDialog, {
    props: { visible: true, isSaving: false, row: rowWith(scheduled) },
    global: { stubs: STUBS },
  })
type Wrapper = ReturnType<typeof mountDialog>

const byTestId = (wrapper: Wrapper, id: string) => wrapper.find(`[data-testid="${id}"]`)
const alertTitle = (wrapper: Wrapper, id: string) =>
  byTestId(wrapper, id).find('[data-part="title"]').text()
const windowTexts = (wrapper: Wrapper) =>
  wrapper.findAll('[data-testid="time-window"]').map((w) => w.text())
const findingTexts = (wrapper: Wrapper) =>
  wrapper.findAll('[data-testid="time-windows-finding"]').map((f) => f.text())

const EN = en.instanceConfig.timeWindows
const ZH = zhTW.instanceConfig.timeWindows

const findingLine = (f: { field: string; detail: string }) => `${f.field}: ${f.detail}`

describe('InverterConstraintDialog: time-window limits', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    t.value = en
  })

  describe('nothing to show', () => {
    it('older Talos (no scheduled_constraints): no notice, no section, no wording', () => {
      const wrapper = mountDialog()
      expect(byTestId(wrapper, 'time-windows-notice').exists()).toBe(false)
      expect(byTestId(wrapper, 'time-windows').exists()).toBe(false)
      expect(wrapper.text()).not.toContain(EN.title)
    })

    it('state none: no notice, no section', () => {
      const wrapper = mountDialog(scheduledNone())
      expect(byTestId(wrapper, 'time-windows-notice').exists()).toBe(false)
      expect(byTestId(wrapper, 'time-windows').exists()).toBe(false)
    })
  })

  describe('each state', () => {
    it('no_findings: the notice and every window, no warning', () => {
      const wrapper = mountDialog(scheduledNoFindings())

      expect(alertTitle(wrapper, 'time-windows-notice')).toBe(EN.managedNotice)
      expect(byTestId(wrapper, 'time-windows').text()).toContain(EN.title)
      expect(windowTexts(wrapper)).toEqual([
        'Window 1Mon–Fri 08:00–12:00RW_HZ: 45 ~ 52 Hz',
        'Window 2Every day 22:00–06:00 (+1 day)RW_HZ: 40 ~ 50.5 Hz',
      ])
      expect(byTestId(wrapper, 'time-windows-locked').exists()).toBe(false)
      expect(byTestId(wrapper, 'time-windows-problem').exists()).toBe(false)
    })

    it('has_findings: the windows, and a warning with the count over Talos details', () => {
      const wrapper = mountDialog(scheduledHasFindings())

      expect(windowTexts(wrapper)).toHaveLength(3)
      expect(windowTexts(wrapper)[2]).toBe('Window 3Fri, Sat 11:00–13:00RW_HZ: 30 ~ — Hz')
      const problem = byTestId(wrapper, 'time-windows-problem')
      expect(problem.attributes('data-type')).toBe('warning')
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(
        'Time-window limit settings have 2 issue(s)',
      )
      // Talos's order: bound findings, then overlaps.
      expect(findingTexts(wrapper)).toEqual([
        'scheduled_constraints[2].constraints.RW_HZ: max is non-finite (inf)',
        'scheduled_constraints: entries scheduled_constraints[0] (weekdays [1, 2, 3, 4, 5] ' +
          '08:00-12:00) and scheduled_constraints[2] (weekdays [5, 6] 11:00-13:00) overlap; ' +
          'both interval ends are inclusive',
      ])
      expect(byTestId(wrapper, 'time-windows-locked').exists()).toBe(false)
    })

    it("locked: the windows, and the lock notice in place of Talos's locked_instance finding", () => {
      const wrapper = mountDialog(scheduledLocked())

      expect(alertTitle(wrapper, 'time-windows-locked')).toBe(EN.locked)
      expect(windowTexts(wrapper)).toHaveLength(2)
      // No count and no repeated line for the lock.
      expect(byTestId(wrapper, 'time-windows-problem').exists()).toBe(false)
      expect(findingTexts(wrapper)).toEqual([])
      expect(wrapper.text()).not.toContain('frequency-locked')
    })

    it('locked + overlap: the overlap is still counted and listed, the lock is not', () => {
      const scheduled = scheduledLockedWithOverlap()
      const wrapper = mountDialog(scheduled)

      expect(alertTitle(wrapper, 'time-windows-locked')).toBe(EN.locked)
      expect(windowTexts(wrapper)).toHaveLength(3)
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(
        'Time-window limit settings have 1 issue(s)',
      )
      expect(findingTexts(wrapper)).toEqual([findingLine(scheduled.findings[1]!)])
    })

    it('a finding whose problem this build does not know is still counted and listed', () => {
      const unknown = {
        problem: 'some_future_problem',
        field: 'scheduled_constraints',
        detail: 'x',
      }
      for (const scheduled of [scheduledHasFindings(), scheduledLocked()]) {
        scheduled.findings.push(unknown)
        const wrapper = mountDialog(scheduled)
        expect(findingTexts(wrapper)).toContain(findingLine(unknown))
      }
    })

    it('outside locked, a locked_instance finding is counted like any other', () => {
      const scheduled = scheduledHasFindings()
      scheduled.findings.push(scheduledLocked().findings[0]!)
      const wrapper = mountDialog(scheduled)

      expect(byTestId(wrapper, 'time-windows-locked').exists()).toBe(false)
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(
        'Time-window limit settings have 3 issue(s)',
      )
      expect(findingTexts(wrapper)).toHaveLength(3)
    })

    it('unreadable: an error with Talos details, and no windows', () => {
      const wrapper = mountDialog(scheduledUnreadable())

      const problem = byTestId(wrapper, 'time-windows-problem')
      expect(problem.attributes('data-type')).toBe('error')
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(EN.unreadable)
      expect(findingTexts(wrapper)).toEqual([findingLine(scheduledUnreadable().findings[0]!)])
      expect(findingTexts(wrapper)[0]).toContain("(got '25:00')")
      expect(windowTexts(wrapper)).toEqual([])
      expect(alertTitle(wrapper, 'time-windows-notice')).toBe(EN.managedNotice)
    })

    it('a state this build does not know: a warning, Talos details, and no windows', () => {
      const scheduled = scheduledUnrecognised()
      const wrapper = mountDialog(scheduled)

      const problem = byTestId(wrapper, 'time-windows-problem')
      expect(problem.attributes('data-type')).toBe('warning')
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(EN.unrecognisedState)
      expect(alertTitle(wrapper, 'time-windows-problem')).toBe(
        'Unrecognised time-window limit state',
      )
      // Talos sent windows, but they are not read as valid windows.
      expect(scheduled.windows).toHaveLength(2)
      expect(windowTexts(wrapper)).toEqual([])
      expect(findingTexts(wrapper)).toEqual([findingLine(scheduled.findings[0]!)])
      expect(byTestId(wrapper, 'time-windows-locked').exists()).toBe(false)
      expect(alertTitle(wrapper, 'time-windows-notice')).toBe(EN.managedNotice)
    })

    it('never says a window is in force now, in en or zh-TW', async () => {
      const states = [
        scheduledNoFindings,
        scheduledHasFindings,
        scheduledLocked,
        scheduledLockedWithOverlap,
        scheduledUnreadable,
        scheduledUnrecognised,
      ]
      for (const [messages, forbidden] of [
        [en, /in effect|active|now\b|currently/i],
        [zhTW, /目前|生效中|正在|現在|當前/],
      ] as const) {
        t.value = messages
        for (const scheduled of states) {
          const wrapper = mountDialog(scheduled())
          await flushPromises()
          expect(
            wrapper.text(),
            `${messages === en ? 'en' : 'zh-TW'} ${scheduled.name}`,
          ).not.toMatch(forbidden)
        }
      }
    })
  })

  it('zh-TW wording', async () => {
    t.value = zhTW
    const wrapper = mountDialog(scheduledLocked())
    await flushPromises()

    expect(alertTitle(wrapper, 'time-windows-notice')).toBe(ZH.managedNotice)
    expect(alertTitle(wrapper, 'time-windows-locked')).toBe('頻率鎖定中，時段限制不生效')
    expect(windowTexts(wrapper)).toEqual([
      '時段 1週一–週五 08:00–12:00RW_HZ: 45 ~ 52 Hz',
      '時段 2每天 22:00–06:00（隔日）RW_HZ: 40 ~ 50.5 Hz',
    ])
    expect(wrapper.text()).not.toContain('排程')
  })

  it('zh-TW wording for a state this build does not know', async () => {
    t.value = zhTW
    const wrapper = mountDialog(scheduledUnrecognised())
    await flushPromises()

    expect(alertTitle(wrapper, 'time-windows-problem')).toBe('時段限制狀態無法辨識')
    expect(windowTexts(wrapper)).toEqual([])
  })

  describe('save', () => {
    it('sends the base limits only: no scheduled_constraints, the row untouched', async () => {
      const scheduled = scheduledHasFindings()
      const before = JSON.parse(JSON.stringify(scheduled))
      const wrapper = mountDialog(scheduled)

      const save = wrapper.findAll('button').find((b) => b.text() === en.common.save)
      expect(save, 'save button not found').toBeTruthy()
      await save!.trigger('click')

      const emitted = wrapper.emitted('save')
      expect(emitted).toHaveLength(1)
      expect(emitted![0]![0]).toEqual({
        initialization: { startup_frequency: 50, auto_turn_on: true },
        constraints: { RW_HZ: { min: 35, max: 55 } },
        use_default_constraints: false,
      })
      expect(Object.keys(emitted![0]![0] as object)).not.toContain('scheduled_constraints')
      expect(scheduled).toEqual(before)
      expect(confirm).not.toHaveBeenCalled()
    })
  })
})

// ==================== Locale parity ====================

describe('instanceConfig.timeWindows locale parity', () => {
  it('zh-TW and en carry the same keys', () => {
    expect(Object.keys(zhTW.instanceConfig.timeWindows).sort()).toEqual(
      Object.keys(en.instanceConfig.timeWindows).sort(),
    )
    expect(Object.keys(en.instanceConfig.timeWindows).length).toBeGreaterThan(0)
  })

  it('both name seven weekdays and keep every {n} placeholder', () => {
    expect(ZH.weekdays).toHaveLength(7)
    expect(EN.weekdays).toHaveLength(7)
    for (const key of ['tag', 'findingsTag', 'window', 'findings'] as const) {
      expect(ZH[key], `zh-TW ${key}`).toContain('{n}')
      expect(EN[key], `en ${key}`).toContain('{n}')
    }
  })

  it('zh-TW says 時段限制, never 排程 (a different cloud Orpheus feature)', () => {
    const values = Object.values(ZH).flat().join('\n')
    expect(values).toContain('時段限制')
    expect(values).not.toContain('排程')
  })
})
