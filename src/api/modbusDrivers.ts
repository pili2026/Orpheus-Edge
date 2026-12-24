import api from '@/api/client'

export interface ModbusDriver {
  model: string
  type: string
  description: string
  file_path: string
  available_parameters?: string[] | null
}

/** One driver file as Talos returns it; only the part Edge reads is typed. */
export interface ModbusDriverDetail {
  register_map?: Record<string, unknown> | null
}

export const modbusDriversApi = {
  async list(): Promise<{ drivers: ModbusDriver[] }> {
    const { data } = await api.get<{ drivers: ModbusDriver[] }>('/config/modbus_drivers')
    return data
  },

  async getByModel(model: string): Promise<ModbusDriverDetail> {
    const { data } = await api.get<ModbusDriverDetail>(`/config/modbus_drivers/${model}`)
    return data
  },
}
