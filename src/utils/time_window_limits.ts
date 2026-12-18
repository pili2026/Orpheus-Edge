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
} from '@/stores/instance_config'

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

/**
 * Talos's finding for a frequency-locked instance (Talos `ScheduledConstraintProblem`).
 * It restates the lock that `state: locked` already shows.
 */
export const LOCKED_INSTANCE_PROBLEM = 'locked_instance' as const

/**
 * The findings to count and list. On a locked instance the lock notice stands in for
 * Talos's `locked_instance` finding, so that one is left out; every other finding, and
 * every finding in any other state, is kept.
 */
export function findingsToShow(info: ScheduledConstraintsInfo): ScheduledConstraintFindingInfo[] {
  if (info.state !== 'locked') return info.findings
  return info.findings.filter((f) => f.problem !== LOCKED_INSTANCE_PROBLEM)
}
