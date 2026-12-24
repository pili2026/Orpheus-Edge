import api from '@/api/client'
import type { ConfigType } from '@/types/config'

const modelQuery = (model?: string) => (model ? `?model=${model}` : '')

export const configIoApi = {
  /** For a link the browser follows itself, so it carries the /api prefix the client would add. */
  exportUrl(configType: ConfigType, model?: string): string {
    return `/api/config/export/${configType}${modelQuery(model)}`
  },

  async importFile(configType: ConfigType, file: File, model?: string): Promise<void> {
    const formData = new FormData()
    formData.append('file', file)
    await api.post(`/config/import/${configType}${modelQuery(model)}`, formData, {
      // Required: under the client's JSON default axios turns FormData into JSON and the file
      // is lost. With this header the browser sends multipart and adds the boundary.
      headers: { 'Content-Type': 'multipart/form-data' },
      // No limit: a write that timed out may still have been applied.
      timeout: 0,
    })
  },
}
