/**
 * Device Store
 * Manages device list, selection, and details
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import i18n from '@/i18n'
import { deviceService, type DeviceApiResponse } from '@/services/device'
import type { Device, DeviceDetails, ParameterInfo } from '@/types'

export const useDeviceStore = defineStore('device', () => {
  // ===== State =====
  const devices = ref<Device[]>([])
  const selectedDeviceId = ref<string | null>(null)
  const deviceDetails = ref<Record<string, DeviceDetails>>({})
  const loading = ref<boolean>(false)
  const error = ref<string | null>(null)

  // ===== Getters =====

  /** Get currently selected device */
  const selectedDevice = computed<Device | null>(() => {
    if (!selectedDeviceId.value) return null
    return devices.value.find((d) => d.device_id === selectedDeviceId.value) || null
  })

  // ===== Helper Functions =====

  /**
   * Convert API response to internal Device format
   */
  function convertApiResponseToDevice(apiDevice: DeviceApiResponse): Device {
    return {
      device_id: apiDevice.device_id,
      model: apiDevice.model,
      slave_address: parseInt(apiDevice.slave_id),
      is_online: apiDevice.connection_status === 'online',
    }
  }

  /**
   * Convert API response to DeviceDetails format
   */
  function convertApiResponseToDeviceDetails(apiDevice: DeviceApiResponse): DeviceDetails {
    // Convert available_parameters (string[]) to ParameterInfo[]
    const parameters: ParameterInfo[] = apiDevice.available_parameters.map((paramName) => {
      // Determine type based on parameter name pattern
      const isDigital =
        /^(DI|DO|ERROR|ALERT|STATUS|ON_OFF|RESET|RW_ON_OFF|RW_RESET|INVSTATUS)/.test(paramName)

      return {
        name: paramName,
        type: isDigital ? 'digital' : 'analog',
      }
    })

    return {
      device_id: apiDevice.device_id,
      model: apiDevice.model,
      slave_address: parseInt(apiDevice.slave_id),
      is_online: apiDevice.connection_status === 'online',
      parameters: parameters,
    }
  }

  // ===== Actions =====

  /** Load all devices */
  const loadAllDevices = async (): Promise<void> => {
    loading.value = true
    error.value = null

    try {
      const response = await deviceService.getAllDevices(false)

      // Convert API response to internal format
      devices.value = response.devices.map(convertApiResponseToDevice)

      console.log(`[Device Store] Loaded ${devices.value.length} devices:`, devices.value)
    } catch (err: unknown) {
      const msg =
        (err as { message?: string })?.message ?? i18n.global.t('parameterTool.loadDevicesFailed')
      error.value = msg
      console.error('[Device Store] Load devices error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  /** Load device details */
  const loadDeviceDetails = async (deviceId: string): Promise<DeviceDetails> => {
    try {
      // If already loaded, return cached data
      if (deviceDetails.value[deviceId]) {
        console.log(`[Device Store] Using cached details for: ${deviceId}`)
        return deviceDetails.value[deviceId]
      }

      console.log(`[Device Store] Loading details for device: ${deviceId}`)
      const apiResponse = await deviceService.getDeviceDetails(deviceId, true)

      // Convert API response to internal format
      const details = convertApiResponseToDeviceDetails(apiResponse)
      deviceDetails.value[deviceId] = details

      console.log(`[Device Store] Loaded details for ${deviceId}:`, details)
      console.log(`[Device Store] Available parameters:`, details.parameters)

      return details
    } catch (err: unknown) {
      console.error(`[Device Store] Failed to load device ${deviceId}:`, err)
      throw err
    }
  }

  /** Select a device */
  const selectDevice = async (deviceId: string): Promise<void> => {
    selectedDeviceId.value = deviceId
    console.log(`[Device Store] Selected device: ${deviceId}`)

    // Auto-load device details if not already loaded
    if (!deviceDetails.value[deviceId]) {
      await loadDeviceDetails(deviceId)
    }
  }

  /** Get device parameters as ParameterInfo[] */
  const getDeviceParameters = (deviceId: string): ParameterInfo[] => {
    const details = deviceDetails.value[deviceId]

    if (!details || !details.parameters) {
      console.warn(`[Device Store] No parameters found for device: ${deviceId}`)
      return []
    }

    // Parameters is already ParameterInfo[]
    const params = Array.isArray(details.parameters) ? details.parameters : []
    console.log(`[Device Store] Returning ${params.length} parameters for ${deviceId}`)

    return params.map((p) => ({ ...p }))
  }

  return {
    // State
    devices,
    selectedDeviceId,
    deviceDetails,
    loading,
    error,
    // Getters
    selectedDevice,
    // Actions
    loadAllDevices,
    loadDeviceDetails,
    selectDevice,
    getDeviceParameters,
  }
})
