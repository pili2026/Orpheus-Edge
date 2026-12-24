// src/stores/websocket.ts

import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import i18n from '@/i18n'
import { LiveSocketClient, type LiveConnectionState } from '@/services/liveSocket'

export interface DeviceSnapshot {
  device_id: string
  model: string
  slave_id?: number
  type: string
  is_online: boolean
  sampling_datetime: string
  values: Record<string, number>
  port?: string
}

export interface TransformedDevice {
  deviceId: string
  displayName: string
  model: string
  type: string
  slaveId?: number
  port?: string
  is_online: boolean
  timestamp: string
  data: Record<string, { value: number; unit: string; label: string }>
}

export const useWebSocketStore = defineStore('websocket', () => {
  // State
  const devices = ref<Map<string, TransformedDevice>>(new Map())
  const isConnected = ref(false)
  const isConnecting = ref(false)
  const error = ref<string | null>(null)

  // Computed
  const deviceList = computed(() => Array.from(devices.value.values()))
  const totalDevices = computed(() => devices.value.size)
  const onlineCount = computed(() => deviceList.value.filter((d) => d.is_online).length)
  const offlineCount = computed(() => deviceList.value.filter((d) => !d.is_online).length)

  // Infer unit from parameter name
  const getUnitForParam = (paramName: string): string => {
    const upperName = paramName.toUpperCase()

    if (upperName.includes('VOLTAGE') || upperName === 'V') return 'V'
    if (upperName.includes('CURRENT') || upperName === 'I') return 'A'
    if (upperName.includes('KW') && !upperName.includes('KWH')) return 'kW'
    if (upperName.includes('KWH')) return 'kWh'
    if (upperName.includes('HZ') || upperName.includes('FREQ')) return 'Hz'
    if (upperName.includes('TEMP')) return '°C'
    if (upperName.includes('RPM')) return 'RPM'
    if (upperName.includes('PERCENT') || upperName === '%') return '%'

    return ''
  }

  // Transform device snapshot data
  const transformSnapshot = (raw: DeviceSnapshot): TransformedDevice => {
    const data: Record<string, { value: number; unit: string; label: string }> = {}

    if (raw.values) {
      Object.entries(raw.values).forEach(([key, value]) => {
        data[key] = {
          value,
          label: key,
          unit: getUnitForParam(key),
        }
      })
    }

    return {
      deviceId: raw.device_id,
      displayName: `${raw.model}_${raw.slave_id || ''}`,
      model: raw.model,
      type: raw.type,
      slaveId: raw.slave_id,
      port: raw.port,
      is_online: raw.is_online,
      timestamp: raw.sampling_datetime,
      data,
    }
  }

  const handleStateChange = (state: LiveConnectionState) => {
    console.log('[WebSocket] State:', state)
    isConnected.value = state === 'connected'
    isConnecting.value = state === 'connecting' || state === 'reconnecting'
    // A refusal has set its own reason by now; without one, the retries are used up.
    if (state === 'failed') error.value ??= i18n.global.t('dashboard.reconnectExhausted')
  }

  const handleClose = ({ code, reason }: { code: number; reason: string }) => {
    console.log('[WebSocket] Disconnected:', code, reason)
    if (code === 1013) {
      error.value = reason || i18n.global.t('dashboard.monitoringUnavailable')
    }
  }

  const handleMessage = (raw: string) => {
    try {
      const message = JSON.parse(raw)

      // Filter keepalive messages
      if (message.type === 'keepalive') {
        // The retry counter resets only on a recognized valid message
        // (keepalive or snapshot), not in onopen and not on arbitrary
        // frames: a connection that opens, or emits garbage, and then
        // closes has not proven itself, and resetting for it would
        // defeat the retry ceiling.
        socket.markHealthy()
        console.log('[WebSocket] Received keepalive')
        return
      }

      // Filter messages without device_id
      if (!message.device_id) {
        console.log('[WebSocket] Received non-device message:', message.type)
        return
      }

      socket.markHealthy()
      console.log('[WebSocket] Received snapshot:', message.device_id)

      // Transform and store
      const transformed = transformSnapshot(message)
      devices.value.set(transformed.deviceId, transformed)
    } catch (err) {
      console.error('[WebSocket] Failed to parse message:', err)
    }
  }

  const socket = new LiveSocketClient({
    onMessage: handleMessage,
    onStateChange: handleStateChange,
    onClose: handleClose,
    // 1013: the backend deliberately refuses the dashboard subscription
    // (WS_UNAVAILABLE, e.g. API running in standalone mode); 1000 is a
    // clean close. Neither should trigger a reconnect.
    terminalCloseCodes: [1000, 1013],
  })

  const connect = () => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${window.location.host}/api/monitoring/subscribe/dashboard`

    error.value = null
    try {
      socket.connect(url)
    } catch (err) {
      console.error('[WebSocket] Failed to create connection:', err)
      error.value = i18n.global.t('dashboard.socketOpenFailed')
    }
  }

  const disconnect = () => {
    // Teardown state is owned here: the superseded socket's onclose is
    // ignored by the staleness guard, so it can no longer clear these flags.
    //
    // EXCEPTION: the flags are cleared through handleStateChange, which the client calls before
    // its disconnect() returns.
    socket.disconnect()
    devices.value.clear()
  }

  return {
    // State
    devices: deviceList,
    isConnected,
    isConnecting,
    error,
    totalDevices,
    onlineCount,
    offlineCount,

    // Actions
    connect,
    disconnect,
  }
})
