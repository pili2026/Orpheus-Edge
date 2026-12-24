import api from '@/api/client'

export const constraintsApi = {
  /**
   * Get constraint information of a device
   * GET /api/constraints/{device_id}
   */
  async getByDevice(deviceId: string): Promise<any> {
    const response = await api.get(`/constraints/${deviceId}`)
    // The API returns an array, use the first element
    let constraintsData = response.data
    if (Array.isArray(constraintsData)) {
      console.log('[DeviceService] Constraints API returned array, using first element')
      constraintsData = constraintsData[0]
    }
    console.log('[DeviceService] Device constraints:', constraintsData)
    return constraintsData
  },
}
