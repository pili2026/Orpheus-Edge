import api from '@/api/client'

export interface ConstraintConfigRequest {
  min: number
  max: number
}

export interface PinConfig {
  remark?: string | null
  formula?: number[] | null // [N1, N2, N3]
}

export interface InstanceConfigRequest {
  initialization?: Record<string, unknown> | null
  constraints?: Record<string, ConstraintConfigRequest> | null
  pins?: Record<string, PinConfig> | null
}

export interface DeviceConfigRequest {
  initialization?: Record<string, unknown> | null
  default_constraints?: Record<string, ConstraintConfigRequest> | null
  instances: Record<string, InstanceConfigRequest>
}

// ----- Read side only (GET and PUT responses); never part of a PUT body -----

export interface ScheduledConstraintBoundInfo {
  /** `null`: not set, or a non-finite stored value (Talos reports that as a finding). */
  min: number | null
  max: number | null
}

export interface ScheduledConstraintWindowInfo {
  /** ISO 1..7; `[]` = every day. */
  weekdays: number[]
  /** Times as stored ("08:00" or "08:00:00"); start > end runs overnight. */
  intervals: { start: string; end: string }[]
  constraints: Record<string, ScheduledConstraintBoundInfo>
}

export interface ScheduledConstraintFindingInfo {
  /**
   * On the wire: a `ScheduledConstraintProblem`, or a value a newer Talos added.
   * Narrow it with `isScheduledConstraintProblem` (`@/utils/time_window_limits`);
   * a finding with an unknown value is still shown.
   */
  problem: string
  field: string
  /** Talos's own English text. */
  detail: string
}

export interface ScheduledConstraintsInfo {
  /**
   * On the wire: a `ScheduledConstraintsState`, or a value a newer Talos added.
   * Narrow it with `isScheduledConstraintsState` (`@/utils/time_window_limits`);
   * an unknown value is shown as unrecognised.
   */
  state: string
  /** `[]` for `none`; `null` for `unreadable`. */
  windows: ScheduledConstraintWindowInfo[] | null
  findings: ScheduledConstraintFindingInfo[]
}

/** An instance as Talos returns it. Absent `scheduled_constraints`: older Talos. */
export interface InstanceConfigInfo extends InstanceConfigRequest {
  /**
   * Read side only: the Edge never sends it, and Talos keeps the stored value on a
   * PUT without it. true = falls back to the model default when the instance has no
   * own limit; false or null = no fallback; absent (older Talos) = treat as true,
   * which is what Talos reports for an absent key.
   */
  use_default_constraints?: boolean | null
  scheduled_constraints?: ScheduledConstraintsInfo
}

export interface DeviceConfigInfo extends DeviceConfigRequest {
  instances: Record<string, InstanceConfigInfo>
}

export interface InstanceConfigResponse {
  status: string
  global_defaults: Record<string, unknown> | null
  devices: Record<string, DeviceConfigInfo>
  generation: number
  checksum: string | null
  modified_at: string | null
}

const BASE = '/config/instance'

export const instanceConfigApi = {
  async get(): Promise<InstanceConfigResponse> {
    const { data } = await api.get<InstanceConfigResponse>(BASE)
    return data
  },

  /** Replaces every instance of the model. */
  async saveDevice(model: string, config: DeviceConfigRequest): Promise<InstanceConfigResponse> {
    const { data } = await api.put<InstanceConfigResponse>(
      `${BASE}/${model}`,
      { config },
      // No limit: a write that timed out may still have been applied.
      { timeout: 0 },
    )
    return data
  },

  /** Replaces one instance; the model's other instances stay as they are. */
  async saveInstance(
    model: string,
    slaveId: string,
    config: InstanceConfigRequest,
  ): Promise<InstanceConfigResponse> {
    const { data } = await api.put<InstanceConfigResponse>(
      `${BASE}/${model}/${slaveId}`,
      config,
      // No limit: a write that timed out may still have been applied.
      { timeout: 0 },
    )
    return data
  },
}
