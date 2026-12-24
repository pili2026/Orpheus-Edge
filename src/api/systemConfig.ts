import api from '@/api/client'

export interface SystemConfigInfo {
  monitor_interval_seconds: number
  control_interval_seconds?: number | null
  alert_interval_seconds?: number | null
  device_id_series: number
  reverse_ssh_port: number
  reverse_ssh_port_source: string
}

export interface SystemConfigUpdateRequest {
  monitor_interval_seconds: number
  control_interval_seconds?: number | null
  alert_interval_seconds?: number | null
  device_id_series: number
}

export interface SystemConfigResponse {
  status: string
  config: SystemConfigInfo
}

export const systemConfigApi = {
  async get(): Promise<SystemConfigResponse> {
    const { data } = await api.get<SystemConfigResponse>('/config/system')
    return data
  },

  async save(req: SystemConfigUpdateRequest): Promise<void> {
    // No limit: a write that timed out may still have been applied.
    await api.post('/config/system', req, { timeout: 0 })
  },
}
