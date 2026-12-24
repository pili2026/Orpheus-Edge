import api from '@/api/client'
import type { ConfigType } from '@/types/config'

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

export interface BackupInfo {
  filename: string
  generation: number | null
  created_at: string
  size_bytes: number
}

export interface BackupDetail {
  filename: string
  metadata: JsonObject
  content: JsonObject
}

export type BackupDetailResponse = {
  status: string
  filename: string
  metadata: JsonObject
  content: JsonObject
}

export type BackupListResponse = {
  backups: BackupInfo[]
  total: number
}

const modelQuery = (model?: string) => (model ? `?model=${encodeURIComponent(model)}` : '')

const backupPath = (configType: ConfigType, filename: string) =>
  `/config/backups/${configType}/${encodeURIComponent(filename)}`

export const backupsApi = {
  async list(configType: ConfigType, model?: string): Promise<BackupListResponse> {
    const { data } = await api.get<BackupListResponse>(
      `/config/backups/${configType}${modelQuery(model)}`,
    )
    return data
  },

  async getDetail(
    configType: ConfigType,
    filename: string,
    model?: string,
  ): Promise<BackupDetailResponse> {
    const { data } = await api.get<BackupDetailResponse>(
      `${backupPath(configType, filename)}${modelQuery(model)}`,
    )
    return data
  },

  async restore(configType: ConfigType, filename: string, model?: string): Promise<void> {
    await api.post(`${backupPath(configType, filename)}/restore${modelQuery(model)}`, undefined, {
      // No limit: a write that timed out may still have been applied.
      timeout: 0,
    })
  },
}
