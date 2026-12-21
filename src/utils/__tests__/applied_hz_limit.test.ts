import { describe, expect, it } from 'vitest'
import { appliedHzLimit, fallbackHzLimit } from '@/utils/applied_hz_limit'
import type { InstanceConfigInfo } from '@/stores/instance_config'

// Talos: own limit; else the model default only when use_default_constraints is
// true (absent = true); else no limit, and no floor beneath it.

const OWN = { RW_HZ: { min: 35, max: 55 } }
const MODEL_DEFAULT = { min: 30, max: 50 }

/** An instance without own RW_HZ; `useDefault` 'absent' leaves the key out. */
const instanceWith = (
  useDefault: boolean | null | 'absent',
  constraints: InstanceConfigInfo['constraints'] = null,
): InstanceConfigInfo => {
  const instance: InstanceConfigInfo = { initialization: null, constraints, pins: null }
  if (useDefault !== 'absent') instance.use_default_constraints = useDefault
  return instance
}

describe('appliedHzLimit', () => {
  it.each([true, false, null, 'absent'] as const)(
    'own RW_HZ wins whatever use_default_constraints is (%s)',
    (useDefault) => {
      expect(appliedHzLimit(instanceWith(useDefault, OWN), MODEL_DEFAULT)).toEqual({
        source: 'own',
        min: 35,
        max: 55,
      })
    },
  )

  it.each([
    ['true', true, MODEL_DEFAULT, { source: 'default', min: 30, max: 50 }],
    ['absent (older Talos)', 'absent', MODEL_DEFAULT, { source: 'default', min: 30, max: 50 }],
    ['false', false, MODEL_DEFAULT, { source: 'none' }],
    ['null', null, MODEL_DEFAULT, { source: 'none' }],
    ['true, no model default', true, undefined, { source: 'none' }],
    ['absent, model default null', 'absent', null, { source: 'none' }],
    ['false, no model default', false, undefined, { source: 'none' }],
  ] as const)('no own limit, use_default_constraints %s', (_, useDefault, modelDefault, want) => {
    expect(appliedHzLimit(instanceWith(useDefault), modelDefault)).toEqual(want)
  })

  it('a limit on another register is not an own RW_HZ limit', () => {
    const instance = instanceWith(false, { RW_OTHER: { min: 1, max: 2 } })
    expect(appliedHzLimit(instance, MODEL_DEFAULT)).toEqual({ source: 'none' })
  })
})

describe('fallbackHzLimit', () => {
  it('is what appliedHzLimit gives without an own limit', () => {
    for (const useDefault of [true, false, null, undefined]) {
      for (const modelDefault of [MODEL_DEFAULT, null, undefined]) {
        const instance: InstanceConfigInfo = {
          constraints: null,
          use_default_constraints: useDefault,
        }
        expect(fallbackHzLimit(useDefault, modelDefault)).toEqual(
          appliedHzLimit(instance, modelDefault),
        )
      }
    }
  })
})
