/**
 * Global type definitions
 */

// ==================== Language ====================

export type Language = 'zh-TW' | 'en'

// ==================== Common Types ====================

/** Common serializable primitive values */
export type PrimitiveValue = number | boolean | string

// ==================== Device ====================

export interface Device {
  device_id: string
  model?: string
  port?: string
  slave_address?: number
  description?: string
  is_online?: boolean
}

export interface DeviceDetails extends Device {
  /** Recommended to use a dictionary for fast lookup by parameter name (used in multiple places via key access) */
  parameters?: ParameterInfo[]
  /** If the backend returns parameter constraints, the frontend can display/validate them */
  constraints?: Record<string, { min?: number; max?: number }>
  status?: string
  last_update?: string
}

export interface DeviceData {
  deviceId: string
  timestamp: string
  data: Record<string, ParameterData>
  is_online?: boolean | null
}

// ==================== Parameter ====================

export interface ParameterInfo {
  name: string
  type: 'digital' | 'analog'
  address?: number
  description?: string
  unit?: string
  min?: number
  max?: number
  decimals?: number
}

export interface ParameterData {
  value: PrimitiveValue
  unit?: string
  timestamp?: string
  quality?: 'good' | 'bad' | 'uncertain'
}

// ==================== WebSocket ====================

/** Compatible with both single-device (data) and multi-device (devices) payloads */
export interface DataMessage {
  device_id?: string
  timestamp: string
  data?: Record<string, ParameterData>
  devices?: Record<string, Record<string, ParameterData>>
  is_online?: boolean
}

export interface WriteResultMessage {
  success: boolean
  device_id: string
  parameter: string
  value: PrimitiveValue
  message?: string
  new_value?: PrimitiveValue
  /** The reason of a failed write. Talos sends `message` on a success only. */
  error?: string
}

// ==================== API ====================

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  message?: string
  error?: string
}

// ==================== Logging ====================

/** Include 'warning' for compatibility with existing usage */
export type LogType = 'debug' | 'info' | 'success' | 'warn' | 'warning' | 'error'

export interface LogEntry {
  id: string
  type: LogType
  message: string
  timestamp: string
  details?: Record<string, unknown> | string
}
