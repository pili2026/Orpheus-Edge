/**
 * Device API
 */
import api from '@/api/client'

// ==================== API Response Types ====================
// These types match your backend API response structure

/**
 * Single device response from API
 * Matches: GET /api/devices/{device_id}
 */
export interface DeviceApiResponse {
  device_id: string
  model: string
  slave_id: string
  connection_status: 'online' | 'offline' | 'unknown'
  available_parameters: string[]
  last_seen: string | null
}

/**
 * Device list response from API
 * Matches: GET /api/devices/
 */
export interface DeviceListApiResponse {
  status: 'success' | 'error'
  timestamp: string
  message: string | null
  devices: DeviceApiResponse[]
  total_count: number
}

// ==================== Endpoints ====================

export const devicesApi = {
  /**
   * Get the list of all devices
   * GET /api/devices/?include_status=false
   */
  async list(includeStatus: boolean = false): Promise<DeviceListApiResponse> {
    const { data } = await api.get<DeviceListApiResponse>('/devices/', {
      params: { include_status: includeStatus },
    })
    return data
  },

  /**
   * Get detailed information of a device
   * GET /api/devices/{device_id}, with ?include_status= only when the caller gives it
   */
  async getById(
    deviceId: string,
    options: { includeStatus?: boolean } = {},
  ): Promise<DeviceApiResponse> {
    const { data } = await api.get<DeviceApiResponse>(`/devices/${deviceId}`, {
      params: { include_status: options.includeStatus },
    })
    return data
  },

  /** POST /api/devices/refresh */
  async refresh(): Promise<void> {
    // No limit: a write that timed out may still have been applied.
    await api.post('/devices/refresh', undefined, { timeout: 0 })
  },
}
