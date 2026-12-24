/**
 * WebSocket Composable
 * Handles WebSocket connection, data reception, and device control.
 * Fully type-safe with no `any` types.
 *
 * Singleton pattern: all components share the same WebSocket state.
 */

import { computed, ref } from 'vue'
import i18n from '@/i18n'
import { LiveSocketClient, type LiveConnectionState } from '@/services/liveSocket'
import { PendingWrites } from '@/services/pendingWrites'
import { useDataStore } from '@/stores/data'

// ===== WebSocket Message Type Definitions =====

/** Connection configuration */
interface ConnectionConfig {
  mode: 'single' | 'multiple'
  deviceId?: string
  deviceIds?: string[]
  interval: number
  parameters?: string[]
  autoReconnect?: boolean
}

/** Connection statistics */
interface ConnectionStats {
  messages_received: number
  messages_sent: number
  last_message_at?: string
}

/** Connection status message */
interface WsConnectionStatusMessage {
  type: 'connection_status'
  /** `connecting`: Talos is testing the device. `connected`: the test passed. */
  status: 'connecting' | 'connected' | 'device_offline'
  message?: string
}

/** Single-device data message */
interface WsSingleDeviceDataMessage {
  type: 'data'
  device_id: string
  timestamp: string
  data: Record<string, { value: number | string | boolean; unit?: string }>
}

/** Multi-device data message */
interface WsMultiDeviceDataMessage {
  type: 'data'
  timestamp: string
  devices: Record<string, Record<string, { value: number | string | boolean; unit?: string }>>
}

/** Write result message */
interface WsWriteResultMessage {
  type: 'write_result'
  device_id: string
  parameter: string
  value: number
  success: boolean
  previous_value?: number
  new_value?: number
  was_forced?: boolean
  message?: string
  /** The reason of a failed write. */
  error?: string
  timestamp?: string
}

/** Error message */
interface WsErrorMessage {
  type: 'error'
  message: string
  details?: string
  code?: string
}

/** Pong message */
interface WsPongMessage {
  type: 'pong'
  timestamp?: string
}

/** All possible WebSocket message types */
type WebSocketMessage =
  | WsConnectionStatusMessage
  | WsSingleDeviceDataMessage
  | WsMultiDeviceDataMessage
  | WsWriteResultMessage
  | WsErrorMessage
  | WsPongMessage

/** Write command */
interface WriteCommand {
  action: 'write'
  parameter: string
  value: number
  force: boolean
}

/** Ping command */
interface PingCommand {
  action: 'ping'
}

// ===== Why Monitoring Stopped =====

export type MonitoringFailure =
  | 'deviceOffline'
  | 'connectionLost'
  | 'deviceNotFound'
  | 'noParameters'
  | 'reconnectExhausted'

/**
 * The error codes after which Talos closes the connection and a retry would end the same way
 * (its src/api/websocket/message_builder.py).
 */
const STOP_CODES: ReadonlyMap<string, MonitoringFailure> = new Map([
  ['CONNECTION_LOST', 'connectionLost'],
  ['DEVICE_NOT_FOUND', 'deviceNotFound'],
  ['NO_PARAMETERS', 'noParameters'],
])

// ===== Global State (Singleton) - Shared Across Components =====
const connectionState = ref<LiveConnectionState>('idle')
const isConnected = computed(() => connectionState.value === 'connected')
/** null: monitoring has not failed. */
const failure = ref<MonitoringFailure | null>(null)
const connectionConfig = ref<ConnectionConfig | null>(null)
const stats = ref<ConnectionStats>({
  messages_received: 0,
  messages_sent: 0,
})
const pendingWrites = new PendingWrites()

const socket = new LiveSocketClient({
  onMessage: handleFrame,
  onStateChange: handleSocketState,
  onClose: ({ code }) => useDataStore().addLog(`WebSocket connection closed (${code})`, 'warn'),
  terminalCloseCodes: [1000],
})

function handleSocketState(state: LiveConnectionState): void {
  // An open socket is not a connected device: the status message says when Talos reached it.
  if (state === 'connected') return

  if (state === 'failed') failure.value ??= 'reconnectExhausted'
  connectionState.value = state
  pendingWrites.failAll()
}

/** Talos reported a condition that a retry does not change. */
function stopMonitoring(reason: MonitoringFailure): void {
  failure.value = reason
  socket.stop()
}

// ===== WebSocket URL Builder =====
const buildWebSocketUrl = (config: ConnectionConfig): string => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const host = window.location.host || 'localhost:8000'
  const baseUrl = `${protocol}//${host}/api/monitoring`

  if (config.mode === 'single' && config.deviceId) {
    const params = new URLSearchParams()
    params.append('interval', config.interval.toString())
    if (config.parameters && config.parameters.length > 0) {
      params.append('parameters', config.parameters.join(','))
    }
    return `${baseUrl}/device/${config.deviceId}?${params.toString()}`
  }

  if (config.mode === 'multiple' && config.deviceIds) {
    const params = new URLSearchParams()
    params.append('device_ids', config.deviceIds.join(','))
    params.append('interval', config.interval.toString())
    if (config.parameters && config.parameters.length > 0) {
      params.append('parameters', config.parameters.join(','))
    }
    return `${baseUrl}/devices?${params.toString()}`
  }

  throw new Error('Invalid connection configuration')
}

// ===== Type Guards =====
const isSingleDeviceDataMessage = (msg: WebSocketMessage): msg is WsSingleDeviceDataMessage => {
  return msg.type === 'data' && 'device_id' in msg
}

const isMultiDeviceDataMessage = (msg: WebSocketMessage): msg is WsMultiDeviceDataMessage => {
  return msg.type === 'data' && 'devices' in msg
}

const isWriteResultMessage = (msg: WebSocketMessage): msg is WsWriteResultMessage => {
  return msg.type === 'write_result'
}

const isErrorMessage = (msg: WebSocketMessage): msg is WsErrorMessage => {
  return msg.type === 'error'
}

const isConnectionStatusMessage = (msg: WebSocketMessage): msg is WsConnectionStatusMessage => {
  return msg.type === 'connection_status'
}

const isPongMessage = (msg: WebSocketMessage): msg is WsPongMessage => {
  return msg.type === 'pong'
}

// ===== Data Transformation Helper =====
/**
 * Transform data: convert `unit: null` to `undefined` to match the ParameterData type.
 */
const transformParameterData = (
  data: Record<string, { value: number | string | boolean; unit?: string }>,
): Record<string, { value: number | string | boolean; unit?: string }> => {
  const result: Record<string, { value: number | string | boolean; unit?: string }> = {}
  for (const [key, param] of Object.entries(data)) {
    result[key] = {
      value: param.value,
      ...(param.unit !== null && param.unit !== undefined ? { unit: param.unit } : {}),
    }
  }
  return result
}

const transformDevicesData = (
  devices: Record<string, Record<string, { value: number | string | boolean; unit?: string }>>,
): Record<string, Record<string, { value: number | string | boolean; unit?: string }>> => {
  const result: Record<
    string,
    Record<string, { value: number | string | boolean; unit?: string }>
  > = {}
  for (const [deviceId, data] of Object.entries(devices)) {
    result[deviceId] = transformParameterData(data)
  }
  return result
}

// ===== Handle Incoming Messages =====
function handleFrame(raw: string): void {
  try {
    const message = JSON.parse(raw) as WebSocketMessage
    console.log('[WebSocket] Received:', message)

    stats.value.messages_received++
    stats.value.last_message_at = new Date().toISOString()

    handleMessage(message)
  } catch (error) {
    // Safe to skip: a frame that cannot be read proves nothing, and the next one replaces it.
    console.error('[WebSocket] Failed to parse message:', error)
  }
}

function handleConnectionStatus({ status, message }: WsConnectionStatusMessage): void {
  switch (status) {
    case 'connecting':
      // The state is already `connecting`, or `reconnecting` during a retry.
      return
    case 'connected':
      connectionState.value = 'connected'
      useDataStore().addLog('WebSocket connected successfully', 'success')
      return
    case 'device_offline':
      useDataStore().addLog(
        `${i18n.global.t('connection.deviceOffline')}: ${message ?? ''}`,
        'error',
      )
      stopMonitoring('deviceOffline')
      return
    default: {
      const unknownStatus: never = status
      console.warn('[WebSocket] Unknown connection status:', unknownStatus)
    }
  }
}

const handleMessage = (message: WebSocketMessage): void => {
  const dataStore = useDataStore()

  if (isConnectionStatusMessage(message)) {
    handleConnectionStatus(message)
  } else if (isSingleDeviceDataMessage(message)) {
    socket.markHealthy()
    // Single device data – transform before storing
    const transformedData = transformParameterData(message.data)
    console.log('[WebSocket] 📊 Storing device data:', message.device_id, transformedData)

    dataStore.updateData({
      device_id: message.device_id,
      timestamp: message.timestamp,
      data: transformedData,
    })
  } else if (isMultiDeviceDataMessage(message)) {
    socket.markHealthy()
    // Multi-device data – transform before storing
    const transformedDevices = transformDevicesData(message.devices)
    console.log('[WebSocket] 📊 Storing multi-device data:', transformedDevices)

    dataStore.updateData({
      timestamp: message.timestamp,
      devices: transformedDevices,
    })
  } else if (isWriteResultMessage(message)) {
    dataStore.handleWriteResult(message)
    pendingWrites.settle(message)
  } else if (isErrorMessage(message)) {
    console.error('[WebSocket] Server error:', message.message)
    dataStore.addLog(`Error: ${message.message}`, 'error')
    const stopReason = STOP_CODES.get(message.code ?? '')
    if (stopReason) stopMonitoring(stopReason)
  } else if (isPongMessage(message)) {
    console.log('[WebSocket] 🏓 Pong received')
  } else {
    // Unknown message type
    console.warn('[WebSocket] Unknown message type:', message)
  }
}

// ===== Connect =====
const connect = async (config: ConnectionConfig): Promise<void> => {
  const url = buildWebSocketUrl(config)
  console.log('[WebSocket] Connecting to:', url)

  failure.value = null
  connectionConfig.value = config
  socket.connect(url, { autoReconnect: config.autoReconnect ?? false })
}

// ===== Disconnect =====
/** In any state: also ends a connection that is still opening or waiting for a retry. */
const disconnect = async (): Promise<void> => {
  socket.disconnect()
  failure.value = null
  connectionConfig.value = null
  useDataStore().addLog('WebSocket connection disconnected', 'info')
}

// ===== Commands =====
const sendCommand = (command: WriteCommand | PingCommand): boolean => {
  const isSent = socket.send(command)
  if (isSent) stats.value.messages_sent++
  return isSent
}

// ===== Write Parameter (Device Control) =====
/**
 * Write a parameter to a device.
 * @param parameter Parameter name
 * @param value Value to write
 * @param force Whether to force the write
 */
const writeParameter = async (
  parameter: string,
  value: number,
  force: boolean = false,
): Promise<void> => {
  // Correct format: flat structure
  const message: WriteCommand = {
    action: 'write',
    parameter: parameter,
    value: value,
    force: force,
  }

  if (!isConnected.value || !sendCommand(message)) {
    throw new Error(i18n.global.t('deviceControl.writeError.notConnected'))
  }
  return pendingWrites.waitForResult(parameter)
}

// ===== Ping =====
const ping = (): void => {
  sendCommand({ action: 'ping' })
}

// ===== Composable =====

export function useWebSocket() {
  return {
    // State
    connectionState,
    isConnected,
    failure,
    connectionConfig,
    stats,

    // Methods
    connect,
    disconnect,
    writeParameter,
    ping,
  }
}
