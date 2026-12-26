import api from '@/api/client'

export interface MqttConfig {
  enabled: boolean
  broker: {
    host: string
    port: number
    tls: {
      enabled: boolean
      ca_cert_path: string
      insecure_skip_verify: boolean
    }
  }
  credentials: {
    username?: string | null
    password_configured?: boolean
    gateway_id?: string | null
    registered?: boolean
  }
  client: {
    client_id: string
    clean_session: boolean
    keepalive_sec: number
  }
  reconnect: Record<string, unknown>
  qos: Record<string, unknown>
  topics: {
    base_prefix: string
  }
  outbox: Record<string, unknown>
  status: Record<string, unknown>
  event: { enabled: boolean }
  telemetry: { enabled: boolean }
}

/**
 * The sections the MQTT page shows. Talos keeps the stored values of a section that is left out,
 * and refuses the whole save for a field that its `MQTTConfigPatchSchema` does not know. The
 * other sections of an answer hold such fields, so they are never sent back.
 */
export type MqttConfigPatch = Partial<
  Pick<MqttConfig, 'enabled' | 'broker' | 'client' | 'topics' | 'event' | 'telemetry'>
>

/** The answer to a saved change. */
export interface MqttConfigPatchResult {
  success: boolean
  requires_restart: boolean
  /** The whole configuration as it is after the save. */
  effective_config: MqttConfig
}

export interface MqttStatus {
  registered: boolean
  connected: boolean
  service_registered: boolean
  /** ISO 8601 with offset; null until Talos has connected since it started. */
  last_connect_at: string | null
  /** ISO 8601 with offset; null until a connection has ended or failed since Talos started. */
  last_disconnect_at: string | null
  /** ISO 8601 with offset; null until a status was published since Talos started. */
  last_status_publish_at: string | null
  last_status_publish_error?: string | null
  last_connection_error?: string | null
}

export interface OrionConnectionResult {
  ok?: boolean | null
  orion_reachable?: boolean | null
  reachable?: boolean | null
  message?: string | null
  latency_ms?: number | null
  restart_required?: boolean
}

export interface RegisterGatewayResult {
  success?: boolean
  message?: string | null
  restart_required?: boolean
}

export const mqttApi = {
  async getConfig(): Promise<MqttConfig> {
    return (await api.get<MqttConfig>('/mqtt/config')).data
  },

  async patchConfig(payload: MqttConfigPatch): Promise<MqttConfigPatchResult> {
    return (await api.patch<MqttConfigPatchResult>('/mqtt/config', payload)).data
  },

  async getStatus(): Promise<MqttStatus> {
    return (await api.get<MqttStatus>('/mqtt/status')).data
  },

  async restart(): Promise<void> {
    await api.post('/mqtt/restart')
  },

  async testOrion(): Promise<OrionConnectionResult> {
    return (await api.post<OrionConnectionResult>('/mqtt/test-orion')).data
  },

  async registerGateway(): Promise<RegisterGatewayResult> {
    return (await api.post<RegisterGatewayResult>('/mqtt/register-gateway')).data
  },
}
