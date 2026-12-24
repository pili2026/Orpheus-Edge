import api from '@/api/client'

export interface PinMappingModelInfo {
  model: string
  has_override: boolean
  source: 'override' | 'template'
}

export interface PinEntry {
  name?: string
  formula?: number[]
  type?: string
  unit?: string
  precision?: number
  remark?: string
}

export interface PinMappingConfig {
  driver_model: string
  mapping_name: string
  description?: string
  pin_mappings: Record<string, PinEntry>
  metadata?: {
    generation: number
    checksum?: string
    last_modified?: string
  }
}

export interface PinMappingResponse {
  config: PinMappingConfig
  source: 'override' | 'template'
}

const BASE = '/config/pin_mapping'

export const pinMappingApi = {
  async list(): Promise<{ models: PinMappingModelInfo[] }> {
    const { data } = await api.get<{ models: PinMappingModelInfo[] }>(BASE)
    return data
  },

  async getByModel(model: string): Promise<PinMappingResponse> {
    const { data } = await api.get<PinMappingResponse>(`${BASE}/${model}`)
    return data
  },

  async getTemplate(model: string): Promise<{ config: PinMappingConfig }> {
    const { data } = await api.get<{ config: PinMappingConfig }>(`${BASE}/${model}/template`)
    return data
  },
}
