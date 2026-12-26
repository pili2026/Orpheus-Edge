<template>
  <div class="provision-settings">
    <!-- Page Header -->
    <div class="page-header">
      <h2>{{ t('provision.title') }}</h2>
      <p class="description">{{ t('provision.description') }}</p>
    </div>

    <!-- Current Configuration Card -->
    <el-card class="config-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <span>{{ t('provision.currentConfig') }}</span>
          <el-button
            type="primary"
            :icon="Refresh"
            size="small"
            :loading="loadingConfig"
            @click="loadCurrentConfig"
          >
            {{ t('common.refresh') }}
          </el-button>
        </div>
      </template>

      <!-- Loading State -->
      <div v-if="loadingConfig" class="loading-container">
        <el-skeleton :rows="3" animated />
      </div>

      <!-- Configuration Display -->
      <div v-else-if="currentConfig" class="config-display">
        <el-descriptions :column="1" border>
          <el-descriptions-item>
            <template #label>
              <div class="label-with-icon">
                <el-icon><Monitor /></el-icon>
                <span>{{ t('provision.hostname') }}</span>
              </div>
            </template>
            <el-tag type="success" size="large">{{ currentConfig.hostname }}</el-tag>
          </el-descriptions-item>

          <el-descriptions-item>
            <template #label>
              <div class="label-with-icon">
                <el-icon><Connection /></el-icon>
                <span>{{ t('provision.reversePort') }}</span>
              </div>
            </template>
            <el-tag type="info" size="large">{{ currentConfig.reverse_port }}</el-tag>
          </el-descriptions-item>

          <el-descriptions-item>
            <template #label>
              <div class="label-with-icon">
                <el-icon><Document /></el-icon>
                <span>{{ t('provision.portSource') }}</span>
              </div>
            </template>
            <el-tag :type="currentConfig.port_source === 'service' ? 'success' : 'warning'">
              {{ currentConfig.port_source }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- Error State -->
      <el-alert
        v-else-if="loadError"
        type="error"
        :title="t('provision.loadError')"
        :description="loadError"
        show-icon
        :closable="false"
      />
    </el-card>

    <!-- Edit Configuration Card -->
    <el-card class="config-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <span>{{ t('provision.editConfig') }}</span>
          <el-tag v-if="hasChanges" type="warning" size="small">
            {{ t('provision.unsavedChanges') }}
          </el-tag>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="140px"
        :label-position="tier === 'xs' ? 'top' : 'left'"
        @submit.prevent="handleSaveConfig"
      >
        <!-- Hostname -->
        <el-form-item :label="t('provision.hostname')" prop="hostname">
          <el-input
            v-model="formData.hostname"
            :placeholder="t('provision.hostnamePlaceholder')"
            :maxlength="HOSTNAME_LENGTH"
            show-word-limit
            clearable
          >
            <template #prepend>
              <el-icon><Monitor /></el-icon>
            </template>
          </el-input>
          <template #error="{ error }">
            <div class="form-error">{{ error }}</div>
          </template>
        </el-form-item>

        <!-- Reverse SSH Port -->
        <el-form-item :label="t('provision.reversePort')" prop="reverse_port">
          <el-input-number
            v-model="formData.reverse_port"
            :min="1024"
            :max="65535"
            :step="1"
            controls-position="right"
            style="width: 100%"
          />
          <template #error="{ error }">
            <div class="form-error">{{ error }}</div>
          </template>
        </el-form-item>

        <!-- Info Alert -->
        <el-alert type="info" :closable="false" show-icon style="margin-bottom: 20px">
          <template #title>
            <div style="font-size: 13px">{{ t('provision.hostnameChangeWarning') }}</div>
          </template>
        </el-alert>

        <!-- Action Buttons -->
        <el-form-item>
          <el-space :size="12">
            <el-button
              type="primary"
              :loading="saving"
              :disabled="!hasChanges || loadingConfig"
              @click="handleSaveConfig"
            >
              {{ t('common.save') }}
            </el-button>
            <el-button :disabled="!hasChanges || saving" @click="handleResetForm">
              {{ t('common.reset') }}
            </el-button>
          </el-space>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card class="config-card" shadow="hover">
      <template #header
        ><div class="card-header">
          <span>{{ t('provision.mqttRegistration.title') }}</span>
        </div></template
      >
      <el-descriptions :column="1" border>
        <el-descriptions-item :label="t('provision.mqttRegistration.registrationStatus')">{{
          triStateLabel(
            registrationState.registered,
            t('provision.mqttRegistration.registered'),
            t('provision.mqttRegistration.notRegistered'),
          )
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.gatewayId')">{{
          registrationState.gatewayId || '-'
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.mqttUsername')">{{
          registrationState.username || '-'
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.password')">{{
          triStateLabel(
            registrationState.passwordConfigured,
            t('provision.mqttRegistration.configured'),
            t('provision.mqttRegistration.missing'),
          )
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.mqttEnabled')">{{
          triStateLabel(
            registrationState.mqttEnabled,
            t('provision.mqttRegistration.enabled'),
            t('provision.mqttRegistration.disabled'),
          )
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.orionConnectivity')">{{
          orionConnectivityLabel
        }}</el-descriptions-item>
        <el-descriptions-item :label="t('provision.mqttRegistration.mqttRuntime')">{{
          triStateLabel(
            registrationState.connected,
            t('provision.mqttRegistration.connected'),
            t('provision.mqttRegistration.disconnected'),
          )
        }}</el-descriptions-item>
      </el-descriptions>

      <el-alert
        v-if="registrationState.registered === false"
        type="warning"
        :title="t('provision.mqttRegistration.notRegisteredWarning')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />
      <el-alert
        v-else-if="registrationState.registered === true"
        type="success"
        :title="t('provision.mqttRegistration.registeredSuccess')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />

      <el-alert
        v-if="isPollingMqttStatus"
        type="info"
        :title="t('provision.mqttRegistration.connectingTitle')"
        :description="t('provision.mqttRegistration.connectingDescription')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      >
        <template #icon>
          <el-icon class="is-loading"><Loading /></el-icon>
        </template>
      </el-alert>

      <el-alert
        v-if="mqttPollingTimedOut"
        type="warning"
        :title="t('provision.mqttRegistration.timeoutWarning')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />

      <el-alert
        v-if="orionTestResult?.message"
        :type="orionTestResult?.reachable === false ? 'warning' : 'info'"
        :title="t('provision.mqttRegistration.orionTestTitle', { status: orionConnectivityLabel })"
        :description="cloudTestAnswerText(orionTestResult.message)"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />
      <el-alert
        v-if="registrationState.lastConnectionError"
        type="warning"
        :title="t('provision.mqttRegistration.lastMqttConnectionError')"
        :description="registrationState.lastConnectionError || ''"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />
      <el-alert
        v-if="registrationSuccess"
        type="success"
        :title="registrationSuccess"
        :description="t('provision.mqttRegistration.registrationReviewHint')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />
      <el-alert
        v-if="restartRequired"
        type="warning"
        :title="t('provision.mqttRegistration.restartGuidance')"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />
      <el-alert
        v-if="registrationError"
        type="error"
        :title="registrationError"
        show-icon
        :closable="false"
        style="margin-top: 12px"
      />

      <el-space wrap style="margin-top: 16px">
        <el-button
          :loading="testingOrion"
          :disabled="testingOrion || registeringGateway"
          @click="handleTestOrion"
        >
          {{ t('provision.mqttRegistration.testOrionConnection') }}
        </el-button>

        <el-tooltip
          :content="t('provision.mqttRegistration.alreadyRegisteredTooltip')"
          :disabled="registrationState.registered !== true"
          placement="top"
        >
          <!-- <span> wrapper is required: disabled <el-button> does not fire pointer events,
               so el-tooltip cannot attach without an enabled outer element. -->
          <span>
            <el-button
              type="primary"
              :loading="registeringGateway && registrationState.registered !== true"
              :disabled="
                registrationState.registered === true ||
                loadingRegistrationState ||
                registeringGateway ||
                isPollingMqttStatus
              "
              @click="handleRegisterGateway"
            >
              {{ t('provision.mqttRegistration.registerGateway') }}
            </el-button>
          </span>
        </el-tooltip>

        <el-button
          v-if="registrationState.registered === true"
          :loading="registeringGateway && registrationState.registered === true"
          :disabled="loadingRegistrationState || registeringGateway || isPollingMqttStatus"
          @click="handleReregisterGateway"
        >
          {{ t('provision.mqttRegistration.reregisterGateway') }}
        </el-button>

        <el-button @click="router.push({ path: '/config/mqtt', query: { from: 'provision' } })">
          {{ t('provision.mqttRegistration.openMqttConfig') }}
        </el-button>
      </el-space>
    </el-card>

    <!-- Reboot Card -->
    <el-card class="config-card reboot-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <span>{{ t('provision.systemReboot') }}</span>
          <el-tag class="icon-tag" type="danger" size="small">
            <el-icon><Warning /></el-icon>
            {{ t('provision.dangerZone') }}
          </el-tag>
        </div>
      </template>

      <el-alert type="warning" :closable="false" show-icon style="margin-bottom: 16px">
        <template #title>
          <div style="font-size: 13px">{{ t('provision.rebootWarning') }}</div>
        </template>
      </el-alert>

      <el-button type="danger" :icon="RefreshLeft" :loading="rebooting" @click="handleRebootClick">
        {{ t('provision.rebootSystem') }}
      </el-button>
    </el-card>

    <!-- Reboot Confirmation Dialog -->
    <el-dialog
      v-model="showRebootDialog"
      :title="t('provision.confirmReboot')"
      width="400px"
      :close-on-click-modal="false"
    >
      <el-alert type="error" :closable="false" show-icon>
        <template #title>
          <div style="font-weight: 600; margin-bottom: 8px">
            {{ t('provision.rebootDialogWarning') }}
          </div>
        </template>
        <div style="font-size: 13px; line-height: 1.6">
          {{ t('provision.rebootDialogMessage') }}
        </div>
      </el-alert>

      <template #footer>
        <el-space>
          <el-button @click="showRebootDialog = false" :disabled="rebooting">
            {{ t('common.cancel') }}
          </el-button>
          <el-button type="danger" :loading="rebooting" @click="handleConfirmReboot">
            {{ t('provision.confirmRebootButton') }}
          </el-button>
        </el-space>
      </template>
    </el-dialog>

    <!-- Reboot Loading Overlay -->
    <el-dialog
      v-model="systemRebooting"
      :title="t('provision.systemRebooting')"
      width="400px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
      center
    >
      <div class="reboot-loading">
        <el-icon class="is-loading" :size="60" color="#409eff">
          <Loading />
        </el-icon>

        <div class="loading-text">
          <p class="main-text">{{ t('provision.reconnecting') }}</p>
          <p class="sub-text">
            {{ t('provision.checkingConnection') }}
            ({{ reconnectAttempts }}/{{ maxReconnectAttempts }})
          </p>
        </div>

        <el-progress
          :percentage="Math.floor((reconnectAttempts / maxReconnectAttempts) * 100)"
          :status="reconnectAttempts >= maxReconnectAttempts ? 'exception' : undefined"
        />
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  Refresh,
  Monitor,
  Connection,
  Document,
  Warning,
  RefreshLeft,
  Loading,
} from '@element-plus/icons-vue'
import { provisionApi } from '@/api/provision'
import { useMqttStore } from '@/stores/mqtt'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useI18n } from 'vue-i18n'
import type { ProvisionCurrentConfig, ProvisionSetConfigResult } from '@/types/provision'

const { t } = useI18n()
const { tier } = useBreakpoint()
const router = useRouter()
const mqttStore = useMqttStore()
const {
  registrationState,
  loadingRegistrationState,
  testingOrion,
  registeringGateway,
  registrationError,
  orionTestResult,
  registrationSuccess,
  restartRequired,
  status,
} = storeToRefs(mqttStore)

// ==================== State ====================
const loadingConfig = ref(false)
const loadError = ref<string | null>(null)
const currentConfig = ref<ProvisionCurrentConfig | null>(null)

const formRef = ref<FormInstance>()
const formData = ref({
  hostname: '',
  reverse_port: 8600,
})

const saving = ref(false)
const rebooting = ref(false)
const showRebootDialog = ref(false)
const systemRebooting = ref(false)
const reconnectAttempts = ref(0)
const maxReconnectAttempts = 30 // 30 attempts = ~2 minutes
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

// ==================== MQTT Status Polling (TASK-A3) ====================
const POLL_INTERVAL_MS = 1000
const POLL_MAX_ATTEMPTS = 30
const isPollingMqttStatus = ref(false)
const mqttPollingTimedOut = ref(false)
let mqttPollingTimer: ReturnType<typeof setTimeout> | null = null
let mqttPollingSeq = 0
let isUnmounted = false

const stopMqttStatusPolling = () => {
  if (mqttPollingTimer) {
    clearTimeout(mqttPollingTimer)
    mqttPollingTimer = null
  }
  // Bump seq so any in-flight tick still awaiting loadStatus() will fail its
  // post-await guard on resume and not schedule a new setTimeout. Without
  // this, polling can resurrect itself after unmount / success / timeout if
  // the stop call lands during a pending fetch.
  mqttPollingSeq += 1
  isPollingMqttStatus.value = false
}

const startMqttStatusPolling = () => {
  // Clear any stale timeout warning from a prior attempt before any short-circuit,
  // so a re-register that hits the already-connected fast path still clears the
  // warning alert from a previous timeout.
  mqttPollingTimedOut.value = false

  // Already at target state → no-op (idempotent fast path).
  if (status.value?.service_registered === true && status.value?.connected === true) {
    return
  }

  mqttPollingSeq += 1
  const mySeq = mqttPollingSeq
  isPollingMqttStatus.value = true

  const tick = async (attempt: number) => {
    if (mySeq !== mqttPollingSeq) return

    try {
      await mqttStore.loadStatus({ silent: true })
    } catch {
      // Transient errors expected mid-broker-restart; keep polling.
    }

    if (mySeq !== mqttPollingSeq) return

    if (status.value?.service_registered === true && status.value?.connected === true) {
      stopMqttStatusPolling()
      return
    }

    if (attempt + 1 >= POLL_MAX_ATTEMPTS) {
      mqttPollingTimedOut.value = true
      stopMqttStatusPolling()
      return
    }

    mqttPollingTimer = setTimeout(() => {
      void tick(attempt + 1)
    }, POLL_INTERVAL_MS)
  }

  mqttPollingTimer = setTimeout(() => {
    void tick(0)
  }, POLL_INTERVAL_MS)
}

// ==================== Form Validation Rules ====================
// The Talos backend requires the provisioning hostname to be exactly this many
// alphanumeric characters. The width is stated here and nowhere else in the
// form: the input's own limit and the rule's message both derive from it.
const HOSTNAME_LENGTH = 12
const HOSTNAME_PATTERN = new RegExp(`^[a-zA-Z0-9]{${HOSTNAME_LENGTH}}$`)

const formRules = computed<FormRules>(() => ({
  hostname: [
    { required: true, message: t('provision.validation.hostnameRequired'), trigger: 'blur' },
    {
      pattern: HOSTNAME_PATTERN,
      message: t('provision.validation.hostnameLength', { length: HOSTNAME_LENGTH }),
      trigger: 'blur',
    },
  ],
  reverse_port: [
    { required: true, message: t('provision.validation.portRequired'), trigger: 'blur' },
    {
      type: 'number',
      min: 1024,
      max: 65535,
      message: t('provision.validation.portRange'),
      trigger: 'blur',
    },
  ],
}))

// ==================== Computed ====================
const hasChanges = computed(() => {
  if (!currentConfig.value) return false
  return (
    formData.value.hostname !== currentConfig.value.hostname ||
    formData.value.reverse_port !== currentConfig.value.reverse_port
  )
})

const triStateLabel = (value: boolean | null | undefined, trueText: string, falseText: string) => {
  if (value === true) return trueText
  if (value === false) return falseText
  return t('provision.mqttRegistration.unknown')
}

const orionConnectivityLabel = computed(() =>
  triStateLabel(
    orionTestResult.value?.reachable,
    t('provision.mqttRegistration.reachable'),
    t('provision.mqttRegistration.unreachable'),
  ),
)

// ==================== Methods ====================

/** The text for an answer of Talos's cloud test; one this build does not know is shown as sent. */
const cloudTestAnswerText = (answer: string): string => {
  switch (answer) {
    case 'orion_reachable':
      return t('provision.mqttRegistration.cloudTestAnswers.reachable')
    case 'orion_unreachable':
      return t('provision.mqttRegistration.cloudTestAnswers.unreachable')
    case 'orion_base_url_not_configured':
      return t('provision.mqttRegistration.cloudTestAnswers.baseUrlNotConfigured')
    default:
      return answer
  }
}

/**
 * Load current configuration from the server
 */
const loadCurrentConfig = async () => {
  loadingConfig.value = true
  loadError.value = null

  try {
    const config = await provisionApi.getConfig()
    currentConfig.value = config

    // Update form data
    formData.value.hostname = config.hostname
    formData.value.reverse_port = config.reverse_port

    console.log('[Provision] Loaded config:', config)
  } catch (error) {
    const err = error as Error
    console.error('[Provision] Failed to load config:', err)
    loadError.value = err.message
    ElMessage.error(t('provision.loadFailed', { error: err.message }))
  } finally {
    loadingConfig.value = false
  }
}

/**
 * Save configuration changes
 */
const handleSaveConfig = async () => {
  if (!formRef.value) return

  // Confirm form validation
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  saving.value = true

  try {
    const result: ProvisionSetConfigResult = await provisionApi.setConfig(
      formData.value.hostname,
      formData.value.reverse_port,
    )

    console.log('[Provision] Save result:', result)

    if (result.success) {
      ElMessage.success(result.message)

      // Reload current config
      await loadCurrentConfig()

      // If reboot is required, prompt user
      if (result.requires_reboot) {
        ElMessageBox.confirm(
          t('provision.rebootRequiredMessage'),
          t('provision.rebootRequiredTitle'),
          {
            type: 'warning',
            confirmButtonText: t('common.rebootNow'),
            cancelButtonText: t('common.later'),
          },
        )
          .then(() => {
            showRebootDialog.value = true
          })
          .catch(() => {
            // User chose not to reboot
            console.log('[Provision] User postponed reboot')
          })
      }
    } else {
      ElMessage.warning(result.message)
    }
  } catch (error) {
    const err = error as Error
    console.error('[Provision] Failed to save config:', err)
    ElMessage.error(t('provision.saveFailed', { error: err.message }))
  } finally {
    saving.value = false
  }
}

/**
 * Reset form to current configuration values
 */
const handleResetForm = () => {
  if (!currentConfig.value) return

  formData.value.hostname = currentConfig.value.hostname
  formData.value.reverse_port = currentConfig.value.reverse_port

  formRef.value?.clearValidate()
}

/**
 * Handle reboot button click
 */
const handleRebootClick = () => {
  showRebootDialog.value = true
}

/**
 * Confirm and initiate system reboot
 */
const handleConfirmReboot = async () => {
  rebooting.value = true

  try {
    const result = await provisionApi.reboot()

    if (result.success) {
      ElMessage.success({
        message: t('provision.rebootInitiated'),
        duration: 3000,
      })

      showRebootDialog.value = false

      // Start reboot process
      startRebootProcess()
    }
  } catch (error) {
    const err = error as Error
    console.error('[Provision] Failed to trigger reboot:', err)
    ElMessage.error(t('provision.rebootFailed', { error: err.message }))
    rebooting.value = false
  }
}

/**
 * Start the reboot process
 */
const startRebootProcess = () => {
  systemRebooting.value = true
  reconnectAttempts.value = 0

  // Wait a bit before starting reconnect checks
  setTimeout(() => {
    rebooting.value = false
    startReconnectChecks()
  }, 10000)
}

/**
 * Start checking for system reconnection
 */
const startReconnectChecks = () => {
  console.log('[Provision] Starting reconnect checks...')

  ElMessage.info({
    message: t('provision.waitingForSystem'),
    duration: 0, // until closed manually
    showClose: true,
  })

  checkSystemHealth()
}

/**
 * Check system health and attempt to reconnect
 */
const checkSystemHealth = async () => {
  reconnectAttempts.value++

  console.log(`[Provision] Reconnect attempt ${reconnectAttempts.value}/${maxReconnectAttempts}`)

  try {
    // Try to get current config as a health check
    const config = await provisionApi.getConfig()

    if (config) {
      // System is back online
      handleReconnectSuccess()
    }
  } catch (error) {
    // System not yet back online
    if (reconnectAttempts.value < maxReconnectAttempts) {
      reconnectTimer = setTimeout(checkSystemHealth, 4000) // retry after 4 seconds
    } else {
      handleReconnectFailed()
    }
  }
}

/**
 * Connected successfully
 */
const handleReconnectSuccess = async () => {
  console.log('[Provision] System reconnected successfully')

  // Clear timer
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  ElMessage.closeAll()
  ElMessage.success({
    message: t('provision.reconnectSuccess'),
    duration: 3000,
  })

  systemRebooting.value = false
  reconnectAttempts.value = 0

  // Reload current config
  await loadCurrentConfig()
}

/**
 * Reconnect failed after maximum attempts
 */
const handleReconnectFailed = () => {
  console.error('[Provision] Failed to reconnect after maximum attempts')

  // Clear timer
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  ElMessage.closeAll()
  ElMessage.error({
    message: t('provision.reconnectFailed'),
    duration: 0,
    showClose: true,
  })

  systemRebooting.value = false
  reconnectAttempts.value = 0
}

const handleTestOrion = async () => {
  try {
    await mqttStore.testOrionConnection()
  } catch {}
}

// Shared post-confirm path: kick the store action then start status polling.
// The primary register button is disabled when registrationState.registered === true,
// so this helper trusts that any caller has already gated for that state. The
// secondary re-register handler explicitly confirms before calling here.
const proceedWithRegistration = async () => {
  await mqttStore.registerGateway()
  // Guard: if the view unmounted while register HTTP / confirm dialog was pending,
  // do not start polling — that would arm a timer on a destroyed component.
  if (isUnmounted) return
  startMqttStatusPolling()
}

const handleRegisterGateway = async () => {
  try {
    await proceedWithRegistration()
  } catch {}
}

const handleReregisterGateway = async () => {
  try {
    await ElMessageBox.confirm(
      t('provision.mqttRegistration.reregisterConfirmMessage'),
      t('provision.mqttRegistration.reregisterConfirmTitle'),
      {
        type: 'warning',
        confirmButtonText: t('provision.mqttRegistration.reregisterConfirmButton'),
        cancelButtonText: t('provision.mqttRegistration.reregisterCancelButton'),
      },
    )
    await proceedWithRegistration()
  } catch {}
}

// ==================== Lifecycle ====================
onMounted(() => {
  console.log('[Provision] Component mounted')
  loadCurrentConfig()
  mqttStore.loadRegistrationState().catch(() => {})
})

onUnmounted(() => {
  console.log('[Provision] Component unmounted, cleaning up...')
  isUnmounted = true
  stopMqttStatusPolling()
  // Clear reconnect timer
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
})

// ==================== Watchers ====================
watch(
  () => currentConfig.value,
  (newConfig) => {
    if (newConfig) {
      console.log('[Provision] Config updated:', newConfig)
    }
  },
)
</script>

<style scoped>
.provision-settings {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
}

.page-header {
  margin-bottom: 24px;
}

.page-header h2 {
  margin: 0 0 8px 0;
  font-size: 24px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.page-header .description {
  margin: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.config-card {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}

.loading-container {
  padding: 20px 0;
}

.config-display {
  margin-top: -10px;
}

.label-with-icon {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-error {
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.4;
  padding-top: 4px;
}

.reboot-card {
  border: 1px solid var(--el-color-danger-light-5);
}

.reboot-card :deep(.el-card__header) {
  background-color: var(--el-color-danger-light-9);
}

/* Reboot Loading Styles */
.reboot-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 20px;
}

.reboot-loading .loading-text {
  text-align: center;
}

.reboot-loading .main-text {
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  margin: 0 0 8px 0;
}

.reboot-loading .sub-text {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin: 0;
}

.reboot-loading :deep(.el-progress) {
  width: 100%;
}

/* Responsive */
@media (max-width: 768px) {
  .provision-settings {
    padding: 12px;
  }

  .page-header h2 {
    font-size: 20px;
  }
}
</style>
<style scoped src="@/styles/iconTag.css"></style>
