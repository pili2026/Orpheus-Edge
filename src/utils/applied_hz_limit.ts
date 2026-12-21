/**
 * The RW_HZ limit Talos applies to an inverter instance, as far as the instance
 * config API shows it. The list and the constraint dialog both read it from here.
 *
 * Talos's rule (config_manager.py): the instance's own limit; else the model
 * default, only when `use_default_constraints` is true; else no limit. Talos has
 * no floor beneath that: with no limit for a register its write gate allows any
 * value. An absent key (older Talos) is read as true, which is what Talos reports
 * for it.
 */

import type { ConstraintConfigRequest, InstanceConfigInfo } from '@/stores/instance_config'

/** The register the base limits edit; its range is in Hz. */
const HZ_TARGET = 'RW_HZ'

export type FallbackHzLimit = { source: 'default'; min: number; max: number } | { source: 'none' }

export type AppliedHzLimit = { source: 'own'; min: number; max: number } | FallbackHzLimit

/**
 * What applies to an instance with no own limit.
 *
 * @param useDefault    the instance's `use_default_constraints` as Talos returned it.
 * @param modelDefault  the model's `default_constraints.RW_HZ`, if any.
 */
export const fallbackHzLimit = (
  useDefault: boolean | null | undefined,
  modelDefault: ConstraintConfigRequest | null | undefined,
): FallbackHzLimit => {
  // true or absent: falls back; false or null: no fallback.
  const fallsBack = useDefault === true || useDefault === undefined
  if (fallsBack && modelDefault) {
    return { source: 'default', min: modelDefault.min, max: modelDefault.max }
  }
  return { source: 'none' }
}

/**
 * @param instance      the instance as Talos returned it.
 * @param modelDefault  the model's `default_constraints.RW_HZ`, if any.
 */
export const appliedHzLimit = (
  instance: Pick<InstanceConfigInfo, 'constraints' | 'use_default_constraints'>,
  modelDefault: ConstraintConfigRequest | null | undefined,
): AppliedHzLimit => {
  const own = instance.constraints?.[HZ_TARGET]
  if (own) return { source: 'own', min: own.min, max: own.max }
  return fallbackHzLimit(instance.use_default_constraints, modelDefault)
}
