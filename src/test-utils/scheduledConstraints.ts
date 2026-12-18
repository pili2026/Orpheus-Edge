/**
 * `scheduled_constraints` as Talos returns it on an instance (Jira AT-853, "Wire rules"):
 * `none` -> windows []; `unreadable` -> windows null, the findings carry the detail;
 * a non-finite bound -> null plus its finding; a lock -> `locked`, with Talos's own
 * `locked_instance` finding.
 *
 * Each fixture is a GET response body of Talos PR 262 (`GET /api/config/instance/{model}`),
 * copied as Talos returned it for the stored windows named on the fixture: windows, finding
 * order, problems, fields and detail texts. Only `scheduledUnrecognised` is not Talos
 * output: it stands for a state that a newer Talos might add.
 */
import type {
  ScheduledConstraintFindingInfo,
  ScheduledConstraintsInfo,
  ScheduledConstraintWindowInfo,
} from '@/stores/instance_config'
import type {
  ScheduledConstraintProblem,
  ScheduledConstraintsState,
} from '@/utils/time_window_limits'

/** A state and problems this build knows, checked by the type: a typo fails type-check. */
const info = (
  state: ScheduledConstraintsState,
  windows: ScheduledConstraintWindowInfo[] | null,
  findings: ScheduledConstraintFindingInfo[],
): ScheduledConstraintsInfo => ({ state, windows, findings })

const finding = (
  problem: ScheduledConstraintProblem,
  field: string,
  detail: string,
): ScheduledConstraintFindingInfo => ({ problem, field, detail })

/** A weekday window, and an every-day overnight window written with seconds. */
const WINDOWS = (): ScheduledConstraintWindowInfo[] => [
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

/** Fri and Sat 11:00-13:00: overlaps window [0] (Mon-Fri 08:00-12:00) on Fri 11:00-12:00. */
const OVERLAPPING_WINDOW = (max: number | null): ScheduledConstraintWindowInfo => ({
  weekdays: [5, 6],
  intervals: [{ start: '11:00', end: '13:00' }],
  constraints: { RW_HZ: { min: 30, max } },
})

const OVERLAP_FINDING = (): ScheduledConstraintFindingInfo =>
  finding(
    'overlap',
    'scheduled_constraints',
    'entries scheduled_constraints[0] (weekdays [1, 2, 3, 4, 5] 08:00-12:00) and ' +
      'scheduled_constraints[2] (weekdays [5, 6] 11:00-13:00) overlap; both interval ends are inclusive',
  )

const LOCKED_INSTANCE_FINDING = (): ScheduledConstraintFindingInfo =>
  finding(
    'locked_instance',
    'scheduled_constraints',
    'the instance is frequency-locked; a lock overrides every window, ' +
      'remove the windows or release the lock',
  )

/** Stored `scheduled_constraints: []` (absent and null read the same). */
export const scheduledNone = (): ScheduledConstraintsInfo => info('none', [], [])

/** Stored: WINDOWS. */
export const scheduledNoFindings = (): ScheduledConstraintsInfo =>
  info('no_findings', WINDOWS(), [])

/** Stored: WINDOWS, then Fri/Sat 11:00-13:00 with `max: .inf`. Talos lists bounds, then overlaps. */
export const scheduledHasFindings = (): ScheduledConstraintsInfo =>
  info(
    'has_findings',
    [...WINDOWS(), OVERLAPPING_WINDOW(null)],
    [
      finding(
        'bound_non_finite',
        'scheduled_constraints[2].constraints.RW_HZ',
        'max is non-finite (inf)',
      ),
      OVERLAP_FINDING(),
    ],
  )

/** Stored: WINDOWS on a frequency-locked instance. */
export const scheduledLocked = (): ScheduledConstraintsInfo =>
  info('locked', WINDOWS(), [LOCKED_INSTANCE_FINDING()])

/** Stored: WINDOWS, then Fri/Sat 11:00-13:00 (30-50), on a frequency-locked instance. */
export const scheduledLockedWithOverlap = (): ScheduledConstraintsInfo =>
  info(
    'locked',
    [...WINDOWS(), OVERLAPPING_WINDOW(50)],
    [LOCKED_INSTANCE_FINDING(), OVERLAP_FINDING()],
  )

/** Stored: one Mon-Fri window whose interval starts at "25:00". */
export const scheduledUnreadable = (): ScheduledConstraintsInfo =>
  info('unreadable', null, [
    finding(
      'unreadable',
      'scheduled_constraints[0].intervals[0].start',
      "Value error, window time must be exactly HH:MM or HH:MM:SS, zero-padded 24-hour, got '25:00'. " +
        "A UTC offset ('Z', '+08:00') and fractional seconds are rejected. (got '25:00')",
    ),
  ])

/**
 * Not Talos output: a state and a finding problem that this build does not know, as a
 * newer Talos might send them. Typed as the wire (`string`), not as the known unions.
 */
export const scheduledUnrecognised = (): ScheduledConstraintsInfo => ({
  state: 'some_future_state',
  windows: WINDOWS(),
  findings: [
    {
      problem: 'some_future_problem',
      field: 'scheduled_constraints[0]',
      detail: 'a finding this build does not know',
    },
  ],
})
