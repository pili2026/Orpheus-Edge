/**
 * The MQTT settings as Talos answers them, and its answer to a change.
 *
 * `mqttConfigAnswer` is a whole GET /api/mqtt/config body: `MQTTConfigResponse` in Talos, filled
 * from its `MQTTConfig`. Its `outbox` and `telemetry` hold fields that a change must not send.
 * `answerMqttPatch` knows the fields of `MQTTConfigPatchSchema`, which forbids every other one,
 * and merges as `_merge_dicts` in mqtt_api_service.py does. It does not check values.
 */
import type { MqttConfig, MqttConfigPatchResult } from '@/api/mqtt'

// A name of its own: `MqttConfig` types only the field that the page shows.
const TELEMETRY = {
  enabled: true,
  publish_interval_sec: 60,
  summary_interval_sec: 60,
  burst_window_sec: 90,
  burst_interval_sec: 3,
}

export const mqttConfigAnswer: MqttConfig = {
  enabled: true,
  broker: {
    host: 'mqtt.example.com',
    port: 8883,
    tls: {
      enabled: true,
      ca_cert_path: '/etc/ssl/certs/mqtt_ca.crt',
      insecure_skip_verify: false,
    },
  },
  credentials: {
    username: 'gateway-demo-01',
    password_configured: true,
    gateway_id: 'gateway-demo-01',
    registered: true,
  },
  client: { client_id: 'gateway-demo-01', clean_session: false, keepalive_sec: 60 },
  reconnect: {
    enabled: true,
    initial_delay_sec: 1.0,
    max_delay_sec: 60.0,
    backoff_multiplier: 2.0,
  },
  qos: { publish_default: 1, subscribe_default: 1 },
  topics: { base_prefix: 'talos' },
  outbox: {
    enabled: true,
    dir: './logs/mqtt_outbox',
    max_items: 45000,
    flush_batch: 100,
    retry_interval_sec: 5,
    max_retries: 3,
    gzip: true,
    fs_free_min_mb: 1500,
    quota_mb: 2048,
    stream_budgets: { telemetry: 40000, status: 2000, control_ack: 2000, response: 1000 },
  },
  status: { enabled: true, interval_sec: 60 },
  event: { enabled: true },
  telemetry: TELEMETRY,
}

/** The fields a change may hold; null for a value, a tree for a section. */
interface FieldTree {
  [field: string]: FieldTree | null
}

const PATCH_FIELDS: FieldTree = {
  enabled: null,
  broker: {
    host: null,
    port: null,
    tls: { enabled: null, ca_cert_path: null, insecure_skip_verify: null },
  },
  client: { client_id: null, clean_session: null, keepalive_sec: null },
  reconnect: {
    enabled: null,
    initial_delay_sec: null,
    max_delay_sec: null,
    backoff_multiplier: null,
  },
  qos: { publish_default: null, subscribe_default: null },
  topics: { base_prefix: null },
  outbox: {
    enabled: null,
    dir: null,
    max_items: null,
    flush_batch: null,
    retry_interval_sec: null,
    max_retries: null,
  },
  status: { enabled: null, interval_sec: null },
  event: { enabled: null },
  telemetry: { enabled: null, publish_interval_sec: null, summary_interval_sec: null },
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Dotted paths of the fields that the tree does not hold. */
const unknownFields = (patch: Record<string, unknown>, known: FieldTree, prefix = ''): string[] =>
  Object.entries(patch).flatMap(([name, value]) => {
    const path = `${prefix}${name}`
    const below = known[name]
    if (below === undefined) return [path]
    return below !== null && isRecord(value) ? unknownFields(value, below, `${path}.`) : []
  })

/** Section by section: a field that the change leaves out keeps its value. */
const mergeInto = (target: object, patch: Record<string, unknown>): void => {
  for (const [name, value] of Object.entries(patch)) {
    const current: unknown = Reflect.get(target, name)
    if (isRecord(current) && isRecord(value)) mergeInto(current, value)
    else Reflect.set(target, name, value)
  }
}

const merged = (stored: MqttConfig, patch: Record<string, unknown>): MqttConfig => {
  const config = structuredClone(stored)
  mergeInto(config, patch)
  return config
}

interface MqttRefusal {
  detail: string | { message: string; errors: { field: string; message: string; type: string }[] }
}

export type MqttPatchAnswer =
  | { status: 200; body: MqttConfigPatchResult }
  | { status: 400; body: MqttRefusal }

/** The answer of PATCH /api/mqtt/config for a change of the stored settings. */
export function answerMqttPatch(
  stored: MqttConfig,
  patch: Record<string, unknown>,
): MqttPatchAnswer {
  if (Object.keys(patch).length === 0) {
    return { status: 400, body: { detail: 'Patch body must not be empty' } }
  }
  const refused = unknownFields(patch, PATCH_FIELDS)
  if (refused.length > 0) {
    const errors = refused.map((field) => ({
      field,
      message: 'Extra inputs are not permitted',
      type: 'extra_forbidden',
    }))
    return {
      status: 400,
      body: { detail: { message: 'Invalid or non-editable patch fields', errors } },
    }
  }
  return {
    status: 200,
    body: { success: true, requires_restart: true, effective_config: merged(stored, patch) },
  }
}
