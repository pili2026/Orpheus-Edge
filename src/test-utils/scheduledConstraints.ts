/**
 * `scheduled_constraints` as Talos returns it on an instance (Jira AT-853, "Wire rules"):
 * `none` -> windows []; `unreadable` -> windows null, the findings carry the detail;
 * a non-finite bound -> null plus its finding; a lock -> `locked`, with Talos's own
 * `locked_instance` finding. Finding problems and texts follow Talos's
 * `ScheduledConstraintProblem` and `lint_scheduled_constraints`.
 */
import type { ScheduledConstraintsInfo } from '@/stores/instance_config'

/** A weekday window, and an every-day overnight window written with seconds. */
const WINDOWS = (): NonNullable<ScheduledConstraintsInfo['windows']> => [
  {
    weekdays: [1, 2, 3, 4, 5],
    intervals: [{ start: '08:00', end: '12:00' }],
    constraints: { RW_HZ: { min: 45, max: 52 } },
  },
  {
    weekdays: [],
    intervals: [{ start: '22:00:00', end: '06:00:00' }],
    constraints: { RW_HZ: { min: 40, max: 50.5 } },
  },
]

export const scheduledNone = (): ScheduledConstraintsInfo => ({
  state: 'none',
  windows: [],
  findings: [],
})

export const scheduledNoFindings = (): ScheduledConstraintsInfo => ({
  state: 'no_findings',
  windows: WINDOWS(),
  findings: [],
})

export const scheduledHasFindings = (): ScheduledConstraintsInfo => ({
  state: 'has_findings',
  windows: [
    ...WINDOWS(),
    {
      weekdays: [6, 7],
      intervals: [{ start: '09:00', end: '10:00' }],
      constraints: { RW_HZ: { min: 30, max: null } },
    },
  ],
  findings: [
    {
      problem: 'overlap',
      field: 'scheduled_constraints',
      detail: 'entries [0] and [1] overlap on Mon 22:00-24:00',
    },
    {
      problem: 'bound_non_finite',
      field: 'scheduled_constraints[2].constraints.RW_HZ',
      detail: 'max is non-finite (inf)',
    },
  ],
})

export const scheduledLocked = (): ScheduledConstraintsInfo => ({
  state: 'locked',
  windows: WINDOWS(),
  findings: [
    {
      problem: 'locked_instance',
      field: 'scheduled_constraints',
      detail: 'the instance is frequency-locked; a lock overrides every window',
    },
  ],
})

export const scheduledUnreadable = (): ScheduledConstraintsInfo => ({
  state: 'unreadable',
  windows: null,
  findings: [
    {
      problem: 'unreadable',
      field: 'scheduled_constraints[0].intervals[0].start',
      detail: "'25:00' is not a time of day",
    },
  ],
})
