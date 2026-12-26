import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'
import { getRefusalReason, isAxiosError } from '@/api/errors'
import {
  mqttApi,
  type MqttConfig,
  type MqttConfigPatch,
  type MqttStatus,
  type OrionConnectionResult,
} from '@/api/mqtt'

export interface NormalizedOrionConnectionResult {
  ok: boolean | null
  orion_reachable: boolean | null
  reachable: boolean | null
  message: string
  latency_ms: number | null
}

/**
 * The answer inside a refused cloud test. Talos refuses with 400 or 502 and still sends the result
 * as the body (`test_orion_connection` in its mqtt_api_service.py). Null when the failure
 * carries no such answer: a timeout, no connection, another error.
 */
function refusedCloudTestAnswer(error: unknown): OrionConnectionResult | null {
  if (!isAxiosError<OrionConnectionResult>(error)) return null
  const { status, data } = error.response ?? {}
  if (status !== 400 && status !== 502) return null
  return typeof data?.message === 'string' && data.message.trim() ? data : null
}

/** Time to read a reason of several lines. The user can close it sooner. */
const REFUSAL_MESSAGE_MS = 8000

/** One message for a save that failed, with the reason when Talos gives one. */
function showSaveError(error: unknown): void {
  const reason = getRefusalReason(error)
  if (reason === null) {
    ElMessage.error(i18n.global.t('config.mqtt.saveFailed'))
    return
  }
  ElMessage.error({
    message: i18n.global.t('config.mqtt.saveRefused', { reason }),
    duration: REFUSAL_MESSAGE_MS,
    showClose: true,
    customClass: 'refusal-message',
  })
}

export const useMqttStore = defineStore('mqtt', () => {
  const config = ref<MqttConfig | null>(null)
  const status = ref<MqttStatus | null>(null)
  const loadingConfig = ref(false)
  const loadingStatus = ref(false)
  const saving = ref(false)
  const restarting = ref(false)
  const restartRequired = ref(false)
  const configLoaded = ref(false)
  const configLoadError = ref<string | null>(null)
  const statusLoadError = ref<string | null>(null)

  const loadingRegistrationState = ref(false)
  const testingOrion = ref(false)
  const registeringGateway = ref(false)
  const registrationError = ref<string | null>(null)
  const registrationSuccess = ref<string | null>(null)
  const orionTestResult = ref<NormalizedOrionConnectionResult | null>(null)

  const normalizeOrionConnectionResult = (
    result: OrionConnectionResult,
  ): NormalizedOrionConnectionResult => {
    const okFlag = typeof result.ok === 'boolean' ? result.ok : null
    const orionReachableFlag =
      typeof result.orion_reachable === 'boolean' ? result.orion_reachable : null
    const legacyReachableFlag = typeof result.reachable === 'boolean' ? result.reachable : null

    let normalizedOk: boolean | null = null
    let normalizedOrionReachable: boolean | null = null
    let normalizedReachable: boolean | null = null

    if (okFlag === false) {
      normalizedOk = false
      normalizedOrionReachable = false
      normalizedReachable = false
    } else if (okFlag === true && orionReachableFlag !== null) {
      normalizedOk = true
      normalizedOrionReachable = orionReachableFlag
      normalizedReachable = orionReachableFlag
    } else if (okFlag === true && orionReachableFlag === null && legacyReachableFlag !== null) {
      normalizedOk = true
      normalizedOrionReachable = legacyReachableFlag
      normalizedReachable = legacyReachableFlag
    } else if (okFlag === true) {
      normalizedOk = true
      normalizedOrionReachable = null
      normalizedReachable = null
    } else if (okFlag === null && orionReachableFlag !== null) {
      normalizedOk = orionReachableFlag
      normalizedOrionReachable = orionReachableFlag
      normalizedReachable = orionReachableFlag
    } else if (okFlag === null && legacyReachableFlag !== null) {
      normalizedOk = legacyReachableFlag
      normalizedOrionReachable = legacyReachableFlag
      normalizedReachable = legacyReachableFlag
    } else {
      normalizedOk = null
      normalizedOrionReachable = null
      normalizedReachable = null
    }

    const normalizedMessage = result.message?.trim()

    return {
      ok: normalizedOk,
      orion_reachable: normalizedOrionReachable,
      reachable: normalizedReachable,
      message:
        normalizedMessage && normalizedMessage.length > 0
          ? normalizedMessage
          : normalizedReachable === true
            ? i18n.global.t('provision.mqttRegistration.testSuccess')
            : normalizedReachable === false
              ? i18n.global.t('provision.mqttRegistration.testError')
              : i18n.global.t('provision.mqttRegistration.testUnknown'),
      latency_ms: result.latency_ms ?? null,
    }
  }

  const normalizeOrionConnectionFailure = (message?: string): NormalizedOrionConnectionResult => ({
    ok: false,
    orion_reachable: false,
    reachable: false,
    message:
      message && message.trim().length > 0
        ? message
        : i18n.global.t('provision.mqttRegistration.testError'),
    latency_ms: null,
  })

  const loadConfig = async () => {
    loadingConfig.value = true
    configLoadError.value = null
    try {
      config.value = await mqttApi.getConfig()
      configLoaded.value = true
    } catch (error) {
      configLoaded.value = false
      config.value = null
      configLoadError.value = i18n.global.t('config.mqtt.loadConfigError')
      ElMessage.error(configLoadError.value)
      throw error
    } finally {
      loadingConfig.value = false
    }
  }

  const loadStatus = async (options?: { silent?: boolean }) => {
    loadingStatus.value = true
    statusLoadError.value = null
    try {
      status.value = await mqttApi.getStatus()
    } catch (error) {
      status.value = null
      statusLoadError.value = i18n.global.t('config.mqtt.loadStatusError')
      if (!options?.silent) {
        ElMessage.error(statusLoadError.value)
      }
      throw error
    } finally {
      loadingStatus.value = false
    }
  }

  const loadRegistrationState = async () => {
    loadingRegistrationState.value = true
    registrationError.value = null
    try {
      await Promise.all([loadConfig(), loadStatus()])
    } finally {
      loadingRegistrationState.value = false
    }
  }

  const testOrionConnection = async () => {
    testingOrion.value = true
    registrationError.value = null
    try {
      const result = await mqttApi.testOrion()
      const normalizedResult = normalizeOrionConnectionResult(result)
      orionTestResult.value = normalizedResult
      return normalizedResult
    } catch (error) {
      const refusal = refusedCloudTestAnswer(error)
      if (refusal) {
        orionTestResult.value = normalizeOrionConnectionFailure(refusal.message?.trim())
      } else {
        orionTestResult.value = normalizeOrionConnectionFailure(
          i18n.global.t('provision.mqttRegistration.testError'),
        )
        registrationError.value = i18n.global.t('provision.mqttRegistration.testError')
      }
      throw error
    } finally {
      testingOrion.value = false
    }
  }

  const registerGateway = async () => {
    registeringGateway.value = true
    registrationError.value = null
    registrationSuccess.value = null
    try {
      const result = await mqttApi.registerGateway()
      if (result.success !== true) {
        registrationError.value =
          result.message || i18n.global.t('provision.mqttRegistration.registerError')
        throw new Error(registrationError.value)
      }

      registrationSuccess.value =
        result.message || i18n.global.t('provision.mqttRegistration.registerSuccessFallback')
      if (result.restart_required) {
        restartRequired.value = true
      }
      try {
        await loadRegistrationState()
      } catch {
        ElMessage.warning(i18n.global.t('provision.mqttRegistration.refreshWarning'))
      }
      return result
    } catch (error) {
      if (!registrationError.value) {
        registrationError.value = i18n.global.t('provision.mqttRegistration.registerError')
      }
      throw error
    } finally {
      registeringGateway.value = false
    }
  }

  const registrationState = computed(() => ({
    registered: config.value?.credentials?.registered ?? status.value?.registered ?? null,
    gatewayId: config.value?.credentials?.gateway_id ?? null,
    username: config.value?.credentials?.username ?? null,
    passwordConfigured: config.value?.credentials?.password_configured ?? null,
    mqttEnabled: config.value?.enabled ?? null,
    connected: status.value?.connected ?? null,
    lastConnectionError: status.value?.last_connection_error ?? null,
  }))

  const saveConfig = async (payload: MqttConfigPatch) => {
    saving.value = true
    try {
      const result = await mqttApi.patchConfig(payload)
      config.value = result.effective_config
      // Never cleared here: an earlier save may still wait for its restart.
      if (result.requires_restart) restartRequired.value = true
      ElMessage.success(i18n.global.t('config.mqtt.saveSuccess'))
    } catch (error) {
      showSaveError(error)
      throw error
    } finally {
      saving.value = false
    }
  }

  const restartService = async () => {
    restarting.value = true
    try {
      await mqttApi.restart()
      restartRequired.value = false
      ElMessage.success(i18n.global.t('config.mqtt.restartRequested'))
    } catch (error) {
      ElMessage.error(i18n.global.t('config.mqtt.restartFailed'))
      throw error
    } finally {
      restarting.value = false
    }
  }

  return {
    config,
    status,
    loadingConfig,
    loadingStatus,
    saving,
    restarting,
    restartRequired,
    configLoaded,
    configLoadError,
    statusLoadError,
    loadingRegistrationState,
    testingOrion,
    registeringGateway,
    registrationError,
    registrationSuccess,
    orionTestResult,
    registrationState,
    loadConfig,
    loadStatus,
    loadRegistrationState,
    testOrionConnection,
    registerGateway,
    saveConfig,
    restartService,
  }
})
