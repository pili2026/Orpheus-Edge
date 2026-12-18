/**
 * Display text for an instance's time-window limits (Talos `scheduled_constraints`).
 *
 * Pure functions: every word they put on screen comes in through `TimeWindowLabels`,
 * so the module holds no locale. The values are shown as Talos stored them; nothing
 * here decides whether a window is in force.
 */

import type {
  ScheduledConstraintFindingInfo,
  ScheduledConstraintsInfo,
  ScheduledConstraintWindowInfo,
} from '@/stores/instance_config'

// The known values live here, not in the store module: a spec that mocks the store
// must not lose them, and this module stays free of Pinia at runtime.

/**
 * Talos's config-level reading of an instance's stored time-window limits. It says
 * nothing about whether a window is in force now: Talos reads the file, not the
 * running state. Priority on the Talos side: unreadable > locked > has_findings >
 * no_findings.
 */
export const SCHEDULED_CONSTRAINTS_STATES = [
  'none',
  'no_findings',
  'has_findings',
  'locked',
  'unreadable',
] as const
export type ScheduledConstraintsState = (typeof SCHEDULED_CONSTRAINTS_STATES)[number]

/** Talos's `ScheduledConstraintProblem` values (Talos `scheduled_constraint_lint.py`). */
export const SCHEDULED_CONSTRAINT_PROBLEMS = [
  'unreadable',
  'not_on_instance',
  'locked_instance',
  'bound_missing',
  'bound_non_finite',
  'bound_inverted',
  'overlap',
  'unknown_target',
] as const
export type ScheduledConstraintProblem = (typeof SCHEDULED_CONSTRAINT_PROBLEMS)[number]

export interface TimeWindowLabels {
  /** Monday .. Sunday, ISO weekday 1 .. 7. */
  weekdays: readonly string[]
  /** Shown for `weekdays: []`, and for a list that names all seven days. */
  everyDay: string
  /** Between the parts of a weekday list, e.g. '、' or ', '. */
  listSeparator: string
  /** Appended to an interval whose start is later than its end. */
  overnight: string
}

/** Between the two ends of a weekday run, an interval and a range. */
const RANGE_DASH = '–'
/** Shown for a bound Talos sent as `null` (not set, or a non-finite value). */
const NO_BOUND = '—'
/** A run of at least this many consecutive days is shown as `first–last`. */
const MIN_RUN_AS_RANGE = 3

const isWeekday = (day: number): boolean => Number.isInteger(day) && day >= 1 && day <= 7

/**
 * ISO weekdays as text, in weekday order. `[]` means every day, as does a list of all
 * seven. A run of three or more consecutive days is shown as a range (Mon–Fri); shorter
 * runs are listed. A value outside 1..7 is shown as the number itself, after the days,
 * so a stored mistake stays visible.
 */
export function formatWeekdays(weekdays: readonly number[], labels: TimeWindowLabels): string {
  if (weekdays.length === 0) return labels.everyDay
  const days = [...new Set(weekdays.filter(isWeekday))].sort((a, b) => a - b)
  const others = [...new Set(weekdays.filter((d) => !isWeekday(d)))].map(String)
  if (days.length === 7 && others.length === 0) return labels.everyDay

  const parts: string[] = []
  let i = 0
  while (i < days.length) {
    let j = i
    while (j + 1 < days.length && days[j + 1] === days[j]! + 1) j++
    const name = (k: number) => labels.weekdays[days[k]! - 1]!
    if (j - i + 1 >= MIN_RUN_AS_RANGE) {
      parts.push(`${name(i)}${RANGE_DASH}${name(j)}`)
    } else {
      for (let k = i; k <= j; k++) parts.push(name(k))
    }
    i = j + 1
  }
  return [...parts, ...others].join(labels.listSeparator)
}

/** Seconds since midnight for "HH:MM" or "HH:MM:SS"; null when it is neither. */
const secondsOfDay = (time: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time)
  if (!m) return null
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0)
}

/** "08:00:00" is shown as "08:00"; any other value is shown as written. */
const displayTime = (time: string): string =>
  /^\d{1,2}:\d{2}:00$/.test(time) ? time.slice(0, -3) : time

/**
 * One interval as text. A start later than its end runs past midnight, and the
 * overnight marker is appended: the window belongs to its start weekday.
 */
export function formatInterval(
  interval: { start: string; end: string },
  labels: TimeWindowLabels,
): string {
  const text = `${displayTime(interval.start)}${RANGE_DASH}${displayTime(interval.end)}`
  const start = secondsOfDay(interval.start)
  const end = secondsOfDay(interval.end)
  return start !== null && end !== null && start > end ? `${text}${labels.overnight}` : text
}

/** "45 ~ 52 Hz"; a `null` bound is shown as "—". `unit` is appended when given. */
export function formatBoundRange(
  bound: { min: number | null; max: number | null },
  unit?: string,
): string {
  const text = `${bound.min ?? NO_BOUND} ~ ${bound.max ?? NO_BOUND}`
  return unit ? `${text} ${unit}` : text
}

/** Narrows Talos's `state` to a state this build knows. */
export function isScheduledConstraintsState(value: string): value is ScheduledConstraintsState {
  return SCHEDULED_CONSTRAINTS_STATES.some((state) => state === value)
}

/** Narrows a finding's `problem` to a Talos `ScheduledConstraintProblem` this build knows. */
export function isScheduledConstraintProblem(value: string): value is ScheduledConstraintProblem {
  return SCHEDULED_CONSTRAINT_PROBLEMS.some((problem) => problem === value)
}

/**
 * Talos's finding for a frequency-locked instance (Talos `ScheduledConstraintProblem`).
 * It restates the lock that `state: locked` already shows.
 */
export const LOCKED_INSTANCE_PROBLEM: ScheduledConstraintProblem = 'locked_instance'

/** A finding with an unknown `problem` is never one: it is kept and shown. */
const isLockedInstanceFinding = (finding: ScheduledConstraintFindingInfo): boolean =>
  isScheduledConstraintProblem(finding.problem) && finding.problem === LOCKED_INSTANCE_PROBLEM

/** How the dialog and the instance list show one state. */
export interface TimeWindowsDisplay {
  /** The list's main tag: the window count, or a headline in its place. */
  tag: 'count' | 'unreadable' | 'unrecognised'
  tagType: 'primary' | 'warning' | 'danger'
  /** Whether the windows are listed; an unreadable or unrecognised state lists none. */
  listWindows: boolean
  /** The lock notice (dialog) and lock tag (list); it stands in for `locked_instance`. */
  locked: boolean
  /** The dialog's problem alert: `findings` only when there is a finding to show. */
  problem: 'findings' | 'unreadable' | 'unrecognised'
  problemType: 'warning' | 'error'
}

/** Every state this build knows; `null`: nothing is shown (`none`). */
const STATE_DISPLAY: Record<ScheduledConstraintsState, TimeWindowsDisplay | null> = {
  none: null,
  no_findings: {
    tag: 'count',
    tagType: 'primary',
    listWindows: true,
    locked: false,
    problem: 'findings',
    problemType: 'warning',
  },
  has_findings: {
    tag: 'count',
    tagType: 'warning',
    listWindows: true,
    locked: false,
    problem: 'findings',
    problemType: 'warning',
  },
  locked: {
    tag: 'count',
    tagType: 'primary',
    listWindows: true,
    locked: true,
    problem: 'findings',
    problemType: 'warning',
  },
  unreadable: {
    tag: 'unreadable',
    tagType: 'danger',
    listWindows: false,
    locked: false,
    problem: 'unreadable',
    problemType: 'error',
  },
}

/**
 * A state this build does not know (a newer Talos). It is never read as valid windows:
 * a warning, Talos's findings, and no window list.
 */
const UNRECOGNISED_DISPLAY: TimeWindowsDisplay = {
  tag: 'unrecognised',
  tagType: 'warning',
  listWindows: false,
  locked: false,
  problem: 'unrecognised',
  problemType: 'warning',
}

/** What the dialog and the list show for one instance's time-window limits. */
export interface TimeWindowsView {
  display: TimeWindowsDisplay
  /** The windows to list; `[]` when the state lists none. */
  windows: ScheduledConstraintWindowInfo[]
  /**
   * The findings to count and list. On a locked instance the lock notice stands in for
   * Talos's `locked_instance` finding, so that one is left out; every other finding, an
   * unknown `problem` included, is kept.
   */
  findings: ScheduledConstraintFindingInfo[]
}

/**
 * `null` when there is nothing to show: an older Talos that sends no
 * `scheduled_constraints` (the screen stays as it was), or `state: none`.
 */
export function timeWindowsView(
  info: ScheduledConstraintsInfo | undefined,
): TimeWindowsView | null {
  if (!info) return null
  const display = isScheduledConstraintsState(info.state)
    ? STATE_DISPLAY[info.state]
    : UNRECOGNISED_DISPLAY
  if (!display) return null
  return {
    display,
    windows: display.listWindows ? (info.windows ?? []) : [],
    findings: display.locked
      ? info.findings.filter((f) => !isLockedInstanceFinding(f))
      : info.findings,
  }
}
