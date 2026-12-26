import api from '@/api/client'

export interface ConfigMetadata {
  generation: number
  source: string
  last_modified: string
  last_modified_by: string
  checksum: string
  applied_at: string | null
  cloud_sync_id: string | null
}

export interface ModbusBus {
  name: string
  port: string
  baudrate: number
  timeout: number
}

export interface ModbusDevice {
  model: string
  type: string
  model_file: string
  slave_id: number
  /** The bus the device names; null when it names none. */
  bus: string | null
  /** The device's own serial port; null when it has none, and its bus gives the port. */
  port: string | null
  /** The device's own baud rate; null when it has none, and its bus or Talos's default applies. */
  baudrate: number | null
  /** The device's own timeout in seconds; null when it has none, as for the baud rate. */
  timeout: number | null
  modes: Record<string, unknown>
}

export interface ModbusConfig {
  metadata: ConfigMetadata
  buses: Record<string, ModbusBus>
  devices: ModbusDevice[]
}

/** The bus fields a save sends; the name goes in the URL. */
export type ModbusBusRequest = Omit<ModbusBus, 'name'>

/** The device fields a save sends; the serial settings come from the bus. */
export type ModbusDeviceRequest = Omit<ModbusDevice, 'bus' | 'port' | 'baudrate' | 'timeout'> & {
  bus: string
}

const BASE = '/config/modbus'

const writeOptions = (userEmail?: string) => ({
  headers: userEmail ? { 'X-User-Email': userEmail } : {},
  // No limit: a write that timed out may still have been applied.
  timeout: 0,
})

export const modbusConfigApi = {
  async get(): Promise<ModbusConfig> {
    const { data } = await api.get<ModbusConfig>(BASE)
    return data
  },

  /** Create or update a bus */
  async saveBus(name: string, bus: ModbusBusRequest, userEmail?: string): Promise<void> {
    await api.post(`${BASE}/buses/${name}`, bus, writeOptions(userEmail))
  },

  async deleteBus(name: string, userEmail?: string): Promise<void> {
    await api.delete(`${BASE}/buses/${name}`, writeOptions(userEmail))
  },

  /** Create or update a device */
  async saveDevice(device: ModbusDeviceRequest, userEmail?: string): Promise<void> {
    await api.post(`${BASE}/devices`, device, writeOptions(userEmail))
  },

  async deleteDevice(model: string, slaveId: number, userEmail?: string): Promise<void> {
    await api.delete(`${BASE}/devices/${model}/${slaveId}`, writeOptions(userEmail))
  },
}
