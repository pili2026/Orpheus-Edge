import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'
import { isAxiosError } from '@/api/errors'
import {
  modbusConfigApi,
  type ModbusConfig,
  type ModbusDevice,
  type ModbusDeviceRequest,
} from '@/api/modbusConfig'

// ===== Internal Helpers =====

type ApiErrorResponse = { detail?: unknown }

/**
 * The reason Talos gives in `detail`: a text, or an object with the text in `message`, as for a
 * duplicate slave id. Null when it gives none.
 */
const getRefusalReason = (detail: unknown): string | null => {
  const reason =
    typeof detail === 'object' && detail !== null && 'message' in detail ? detail.message : detail
  return typeof reason === 'string' && reason.trim() ? reason : null
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError<ApiErrorResponse>(err)) {
    return getRefusalReason(err.response?.data?.detail) ?? fallback
  }
  return fallback
}

// ===== Store =====

export const useConfigStore = defineStore('config', () => {
  // State
  const config = ref<ModbusConfig | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // Computed
  const metadata = computed(() => config.value?.metadata || null)
  const buses = computed(() => config.value?.buses || {})
  const devices = computed(() => config.value?.devices || [])
  const busList = computed(() =>
    Object.entries(buses.value).map(([name, bus]) => ({
      ...bus,
      name,
    })),
  )

  // ===== Small wrapper to unify loading/error behavior =====
  const withLoading = async <T>(fn: () => Promise<T>): Promise<T> => {
    isLoading.value = true
    error.value = null
    try {
      return await fn()
    } finally {
      isLoading.value = false
    }
  }

  // ===== Actions =====

  /**
   * Fetch complete configuration
   */
  const fetchConfig = async () =>
    withLoading(async () => {
      try {
        const data = await modbusConfigApi.get()
        config.value = data
        console.log('[ConfigStore] Config loaded:', data)
      } catch (err: unknown) {
        const msg = getErrorMessage(err, i18n.global.t('config.common.loadFailed'))
        error.value = msg
        ElMessage.error(msg)
        throw err
      }
    })

  /**
   * Create or update a bus
   */
  const createOrUpdateBus = async (
    name: string,
    bus: { port: string; baudrate: number; timeout: number },
    userEmail?: string,
  ) =>
    withLoading(async () => {
      try {
        await modbusConfigApi.saveBus(name, bus, userEmail)

        ElMessage.success(i18n.global.t('config.bus.saveSuccess'))
        await fetchConfig()
      } catch (err: unknown) {
        const msg = getErrorMessage(err, i18n.global.t('config.bus.saveFailed'))
        ElMessage.error(msg)
        throw err
      }
    })

  /**
   * Delete a bus
   */
  const deleteBus = async (name: string, userEmail?: string) =>
    withLoading(async () => {
      try {
        await modbusConfigApi.deleteBus(name, userEmail)

        ElMessage.success(i18n.global.t('config.bus.deleteSuccess'))
        await fetchConfig()
      } catch (err: unknown) {
        const msg = getErrorMessage(err, i18n.global.t('config.bus.deleteFailed'))
        ElMessage.error(msg)
        throw err
      }
    })

  /**
   * Create or update a device
   */
  const createOrUpdateDevice = async (device: ModbusDeviceRequest, userEmail?: string) =>
    withLoading(async () => {
      try {
        await modbusConfigApi.saveDevice(device, userEmail)

        ElMessage.success(i18n.global.t('config.device.saveSuccess'))
        await fetchConfig()
      } catch (err: unknown) {
        const msg = getErrorMessage(err, i18n.global.t('config.device.saveFailed'))
        ElMessage.error(msg)
        throw err
      }
    })

  /**
   * Delete a device
   */
  const deleteDevice = async (model: string, slaveId: number, userEmail?: string) =>
    withLoading(async () => {
      try {
        await modbusConfigApi.deleteDevice(model, slaveId, userEmail)

        ElMessage.success(i18n.global.t('config.device.deleteSuccess'))
        await fetchConfig()
      } catch (err: unknown) {
        const msg = getErrorMessage(err, i18n.global.t('config.device.deleteFailed'))
        ElMessage.error(msg)
        throw err
      }
    })

  /**
   * Get device display name (with modes.name if available)
   */
  const getDeviceDisplayName = (device: ModbusDevice): string => {
    const name = device.modes?.['name']
    if (typeof name === 'string' && name.trim()) {
      return name
    }
    return `${device.model}_${device.slave_id}`
  }

  return {
    // State
    config,
    isLoading,
    error,

    // Computed
    metadata,
    buses,
    devices,
    busList,

    // Actions
    fetchConfig,
    createOrUpdateBus,
    deleteBus,
    createOrUpdateDevice,
    deleteDevice,
    getDeviceDisplayName,
  }
})
