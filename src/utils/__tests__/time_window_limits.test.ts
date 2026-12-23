import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en'
import zhTW from '@/i18n/locales/zh-TW'
import {
  SCHEDULED_CONSTRAINT_PROBLEMS,
  SCHEDULED_CONSTRAINTS_STATES,
  formatBoundRange,
  formatInterval,
  formatWeekdays,
  isScheduledConstraintProblem,
  isScheduledConstraintsState,
  timeWindowsView,
} from '@/utils/time_window_limits'
import {
  scheduledHasFindings,
  scheduledLocked,
  scheduledLockedWithOverlap,
  scheduledNoFindings,
  scheduledNone,
  scheduledUnreadable,
  scheduledUnrecognised,
} from '@/test-utils/scheduledConstraints'

const EN = en.instanceConfig.timeWindows
const ZH = zhTW.instanceConfig.timeWindows

describe('formatWeekdays', () => {
  it('[] is every day', () => {
    expect(formatWeekdays([], EN)).toBe('Every day')
    expect(formatWeekdays([], ZH)).toBe('每天')
  })

  it('all seven days is every day, in any order and with repeats', () => {
    expect(formatWeekdays([7, 1, 2, 3, 4, 5, 6, 1], EN)).toBe('Every day')
  })

  it('a run of three or more consecutive days is a range', () => {
    expect(formatWeekdays([1, 2, 3, 4, 5], EN)).toBe('Mon–Fri')
    expect(formatWeekdays([1, 2, 3, 4, 5], ZH)).toBe('週一–週五')
    expect(formatWeekdays([5, 6, 7], EN)).toBe('Fri–Sun')
  })

  it('shorter runs are listed', () => {
    expect(formatWeekdays([6, 7], EN)).toBe('Sat, Sun')
    expect(formatWeekdays([1, 3, 5], ZH)).toBe('週一、週三、週五')
  })

  it('mixes ranges and single days, sorted and without repeats', () => {
    expect(formatWeekdays([7, 3, 1, 2, 3, 5], EN)).toBe('Mon–Wed, Fri, Sun')
  })

  it('does not wrap Sunday round to Monday', () => {
    expect(formatWeekdays([6, 7, 1], EN)).toBe('Mon, Sat, Sun')
  })

  it('shows a value outside 1..7 as the number, after the days', () => {
    expect(formatWeekdays([0, 1, 8], EN)).toBe('Mon, 0, 8')
    expect(formatWeekdays([1, 2, 3, 4, 5, 6, 7, 9], EN)).toBe('Mon–Sun, 9')
  })
})

describe('formatInterval', () => {
  it('a same-day interval', () => {
    expect(formatInterval({ start: '08:00', end: '12:00' }, EN)).toBe('08:00–12:00')
  })

  it('drops zero seconds and keeps any other value as written', () => {
    expect(formatInterval({ start: '08:00:00', end: '12:00:30' }, EN)).toBe('08:00–12:00:30')
  })

  it('start after end runs overnight and gets the marker', () => {
    expect(formatInterval({ start: '22:00', end: '06:00' }, EN)).toBe('22:00–06:00 (+1 day)')
    expect(formatInterval({ start: '22:00:00', end: '06:00:00' }, ZH)).toBe('22:00–06:00（隔日）')
  })

  it('compares mixed forms by time, not by text', () => {
    expect(formatInterval({ start: '9:00', end: '10:00:00' }, EN)).toBe('9:00–10:00')
  })

  it('no marker when the ends are equal or a time cannot be read', () => {
    expect(formatInterval({ start: '08:00', end: '08:00' }, EN)).toBe('08:00–08:00')
    expect(formatInterval({ start: '25:xx', end: '06:00' }, EN)).toBe('25:xx–06:00')
  })
})

describe('formatBoundRange', () => {
  it('min ~ max with the unit', () => {
    expect(formatBoundRange({ min: 45, max: 52 }, 'Hz')).toBe('45 ~ 52 Hz')
    expect(formatBoundRange({ min: 40, max: 50.5 }, 'Hz')).toBe('40 ~ 50.5 Hz')
  })

  it('a null bound is a dash', () => {
    expect(formatBoundRange({ min: 30, max: null }, 'Hz')).toBe('30 ~ — Hz')
    expect(formatBoundRange({ min: null, max: null })).toBe('— ~ —')
  })

  it('no unit, no suffix', () => {
    expect(formatBoundRange({ min: 0, max: 1 })).toBe('0 ~ 1')
  })
})

describe('state and problem guards', () => {
  it('know exactly the values Talos PR 262 sends', () => {
    expect([...SCHEDULED_CONSTRAINTS_STATES]).toEqual([
      'none',
      'no_findings',
      'has_findings',
      'locked',
      'unreadable',
    ])
    expect([...SCHEDULED_CONSTRAINT_PROBLEMS]).toEqual([
      'unreadable',
      'not_on_instance',
      'locked_instance',
      'bound_missing',
      'bound_non_finite',
      'bound_inverted',
      'overlap',
      'unknown_target',
    ])
    for (const state of SCHEDULED_CONSTRAINTS_STATES)
      expect(isScheduledConstraintsState(state)).toBe(true)
    for (const problem of SCHEDULED_CONSTRAINT_PROBLEMS) {
      expect(isScheduledConstraintProblem(problem)).toBe(true)
    }
  })

  it('reject anything else, case and whitespace included', () => {
    for (const value of ['', 'Locked', ' locked', 'some_future_state', 'NONE']) {
      expect(isScheduledConstraintsState(value)).toBe(false)
    }
    for (const value of ['', 'Overlap', 'some_future_problem']) {
      expect(isScheduledConstraintProblem(value)).toBe(false)
    }
  })
})

describe('timeWindowsView', () => {
  it('nothing to show: field absent (older Talos) or none', () => {
    expect(timeWindowsView(undefined)).toBeNull()
    expect(timeWindowsView(scheduledNone())).toBeNull()
  })

  it('no_findings / has_findings / locked list the windows', () => {
    expect(timeWindowsView(scheduledNoFindings())?.windows).toHaveLength(2)
    expect(timeWindowsView(scheduledHasFindings())?.windows).toHaveLength(3)
    expect(timeWindowsView(scheduledLocked())?.windows).toHaveLength(2)
  })

  it('locked leaves out locked_instance and keeps every other finding', () => {
    expect(timeWindowsView(scheduledLocked())?.findings).toEqual([])
    const withOverlap = scheduledLockedWithOverlap()
    expect(timeWindowsView(withOverlap)?.findings).toEqual([withOverlap.findings[1]])
    const unknown = { problem: 'some_future_problem', field: 'f', detail: 'd' }
    const locked = scheduledLocked()
    locked.findings.push(unknown)
    expect(timeWindowsView(locked)?.findings).toEqual([unknown])
  })

  it('outside locked, every finding is kept, locked_instance and unknown problems included', () => {
    const scheduled = scheduledHasFindings()
    scheduled.findings.push(scheduledLocked().findings[0]!, {
      problem: 'some_future_problem',
      field: 'f',
      detail: 'd',
    })
    expect(timeWindowsView(scheduled)?.findings).toHaveLength(4)
  })

  it('unreadable lists no windows', () => {
    const view = timeWindowsView(scheduledUnreadable())
    expect(view?.display.tag).toBe('unreadable')
    expect(view?.display.problem).toBe('unreadable')
    expect(view?.windows).toEqual([])
    expect(view?.findings).toHaveLength(1)
  })

  it('a state this build does not know is unrecognised, never shown like no_findings', () => {
    const view = timeWindowsView(scheduledUnrecognised())
    expect(view).not.toBeNull()
    expect(view?.display).toEqual({
      tag: 'unrecognised',
      tagType: 'warning',
      listWindows: false,
      locked: false,
      problem: 'unrecognised',
      problemType: 'warning',
    })
    expect(view?.windows).toEqual([])
    expect(view?.findings).toEqual(scheduledUnrecognised().findings)
    expect(view?.display).not.toEqual(timeWindowsView(scheduledNoFindings())?.display)
  })
})
