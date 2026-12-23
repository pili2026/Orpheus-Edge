import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'

// =========================================================================
// Types
// =========================================================================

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

export interface DriverModelInfo {
  model: string
  device_type: string // 'inverter', 'vfd', 'ai_module', 'di_module', 'io_module', etc.
  pin_names: string[] // pin list from driver, used in PinConfigDialog
  slave_ids: number[]
}

// =========================================================================
// Store
// =========================================================================

export const useInstanceConfigStore = defineStore('instanceConfig', () => {
  // -----------------------------------------------------------------------
  // State
  // -----------------------------------------------------------------------
  const config = ref<InstanceConfigResponse | null>(null)
  const driverModels = ref<DriverModelInfo[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)

  // -----------------------------------------------------------------------
  // Computed — device type classification from driver list
  // -----------------------------------------------------------------------
  const inverterModels = computed(() =>
    driverModels.value
      .filter((m) => ['inverter', 'vfd'].includes(m.device_type))
      .map((m) => m.model),
  )

  const aiModels = computed(() =>
    driverModels.value.filter((m) => m.device_type === 'ai_module').map((m) => m.model),
  )

  const diModels = computed(() =>
    driverModels.value
      .filter((m) => ['di_module', 'io_module'].includes(m.device_type))
      .map((m) => m.model),
  )

  // -----------------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------------

  /**
   * Get pin names for a model from driver definitions.
   * Used by PinConfigDialog to render all available pins.
   */
  const getPinNames = (model: string): string[] => {
    return driverModels.value.find((m) => m.model === model)?.pin_names ?? []
  }

  /**
   * Get device_type for a model from driver definitions.
   */
  const getDeviceType = (model: string): string => {
    return driverModels.value.find((m) => m.model === model)?.device_type ?? 'unknown'
  }

  // -----------------------------------------------------------------------
  // Actions — Fetch
  // -----------------------------------------------------------------------

  const fetchConfig = async (): Promise<void> => {
    isLoading.value = true
    try {
      const res = await axios.get<InstanceConfigResponse>('/api/config/instance')
      config.value = res.data
    } catch (err) {
      ElMessage.error(i18n.global.t('instanceConfig.loadFailed'))
      throw err
    } finally {
      isLoading.value = false
    }
  }

  const fetchDriverModels = async (): Promise<void> => {
    try {
      const [driversRes, modbusRes] = await Promise.all([
        axios.get('/api/config/modbus_drivers'),
        axios.get('/api/config/modbus'),
      ])

      const slaveIdMap: Record<string, number[]> = {}
      for (const device of modbusRes.data.devices ?? []) {
        if (!slaveIdMap[device.model]) {
          slaveIdMap[device.model] = []
        }
        slaveIdMap[device.model]!.push(device.slave_id)
      }

      driverModels.value = (driversRes.data.drivers as any[]).map((m) => ({
        model: m.model,
        device_type: m.type,
        pin_names: (m.available_parameters ?? []) as string[],
        slave_ids: slaveIdMap[m.model] ?? [],
      }))
    } catch (err) {
      ElMessage.error(i18n.global.t('instanceConfig.loadDriversFailed'))
      throw err
    }
  }

  // -----------------------------------------------------------------------
  // Actions — Write
  // -----------------------------------------------------------------------

  /**
   * Update the full config for a device model.
   * Replaces all instances under that model.
   */
  const updateDevice = async (model: string, deviceConfig: DeviceConfigRequest): Promise<void> => {
    isSaving.value = true
    try {
      const res = await axios.put<InstanceConfigResponse>(`/api/config/instance/${model}`, {
        config: deviceConfig,
      })
      config.value = res.data
    } catch (err) {
      ElMessage.error(i18n.global.t('instanceConfig.saveFailed'))
      throw err
    } finally {
      isSaving.value = false
    }
  }

  /**
   * Update config for a specific device instance (model + slave_id).
   * Only updates the target instance, other instances remain unchanged.
   */
  const updateInstance = async (
    model: string,
    slaveId: string,
    instanceConfig: InstanceConfigRequest,
  ): Promise<void> => {
    isSaving.value = true
    try {
      const res = await axios.put<InstanceConfigResponse>(
        `/api/config/instance/${model}/${slaveId}`,
        instanceConfig,
      )
      config.value = res.data
    } catch (err) {
      ElMessage.error(i18n.global.t('instanceConfig.saveFailed'))
      throw err
    } finally {
      isSaving.value = false
    }
  }

  // -----------------------------------------------------------------------
  // Return
  // -----------------------------------------------------------------------
  return {
    // State
    config,
    driverModels,
    isLoading,
    isSaving,
    // Computed
    inverterModels,
    aiModels,
    diModels,
    // Helpers
    getPinNames,
    getDeviceType,
    // Actions
    fetchConfig,
    fetchDriverModels,
    updateDevice,
    updateInstance,
  }
})
