import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'
import {
  instanceConfigApi,
  type DeviceConfigRequest,
  type InstanceConfigRequest,
  type InstanceConfigResponse,
} from '@/api/instanceConfig'
import { modbusConfigApi } from '@/api/modbusConfig'
import { modbusDriversApi } from '@/api/modbusDrivers'

// =========================================================================
// Types
// =========================================================================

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
      config.value = await instanceConfigApi.get()
    } catch (err) {
      ElMessage.error(i18n.global.t('instanceConfig.loadFailed'))
      throw err
    } finally {
      isLoading.value = false
    }
  }

  const fetchDriverModels = async (): Promise<void> => {
    try {
      const [{ drivers }, modbusConfig] = await Promise.all([
        modbusDriversApi.list(),
        modbusConfigApi.get(),
      ])

      const slaveIdMap: Record<string, number[]> = {}
      for (const device of modbusConfig.devices ?? []) {
        if (!slaveIdMap[device.model]) {
          slaveIdMap[device.model] = []
        }
        slaveIdMap[device.model]!.push(device.slave_id)
      }

      driverModels.value = drivers.map((m) => ({
        model: m.model,
        device_type: m.type,
        pin_names: m.available_parameters ?? [],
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
      config.value = await instanceConfigApi.saveDevice(model, deviceConfig)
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
      config.value = await instanceConfigApi.saveInstance(model, slaveId, instanceConfig)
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
