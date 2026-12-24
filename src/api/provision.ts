import api from '@/api/client'
import type {
  ProvisionCurrentConfig,
  SetConfigRequest,
  ProvisionSetConfigResult,
  ProvisionRebootResult,
} from '@/types/provision'

/** Reply of POST /api/provision/service/restart */
export interface RestartServiceResult {
  success: boolean
  message?: string
}

export const provisionApi = {
  /**
   * Get current system configuration
   */
  async getConfig(): Promise<ProvisionCurrentConfig> {
    const response = await api.get<ProvisionCurrentConfig>('/provision/config')
    return response.data
  },

  /**
   * Update system configuration
   */
  async setConfig(hostname: string, reversePort: number): Promise<ProvisionSetConfigResult> {
    const payload: SetConfigRequest = {
      hostname: hostname,
      reverse_port: reversePort,
    }

    const response = await api.post<ProvisionSetConfigResult>('/provision/config', payload)
    return response.data
  },

  /**
   * Trigger system reboot
   */
  async reboot(): Promise<ProvisionRebootResult> {
    const response = await api.post<ProvisionRebootResult>('/provision/reboot')
    return response.data
  },

  /**
   * Restart the Talos process
   */
  async restartService(): Promise<RestartServiceResult> {
    const response = await api.post<RestartServiceResult>('/provision/service/restart', undefined, {
      // No limit: a write that timed out may still have been applied.
      timeout: 0,
    })
    return response.data
  },

  /**
   * Ask once whether Talos answers. It fails while Talos is down, which the caller
   * expects, so a failure is not logged.
   */
  async probe(): Promise<void> {
    await api.get('/provision/config', { timeout: 2000, skipErrorLog: true })
  },
}
