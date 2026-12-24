<template>
  <el-card class="connection-control">
    <template #header>
      <div class="card-header">
        <el-icon><Connection /></el-icon>
        <span>{{ t('connection.title') }}</span>
        <el-tag :type="statusTag.type" size="small">{{ statusTag.text() }}</el-tag>
      </div>
    </template>

    <!-- Device ID - dropdown -->
    <el-form :model="form" label-width="auto" :label-position="tier === 'xs' ? 'top' : 'left'">
      <el-form-item :label="t('connection.deviceId')">
        <el-select
          v-model="form.deviceId"
          :placeholder="t('connection.deviceIdPlaceholder')"
          :loading="devicesLoading"
          filterable
          style="width: 100%"
          @focus="loadDevices"
          @change="handleDeviceSelect"
        >
          <el-option
            v-for="device in availableDevices"
            :key="device.device_id"
            :label="device.device_id"
            :value="device.device_id"
          >
            <span>{{ device.device_id }}</span>
            <span
              v-if="device.description"
              style="color: var(--el-text-color-secondary); margin-left: 8px"
            >
              - {{ device.description }}
            </span>
          </el-option>
        </el-select>
      </el-form-item>

      <!-- Polling interval -->
      <el-form-item :label="t('connection.interval')">
        <el-input-number
          v-model="form.interval"
          :min="MIN_INTERVAL_SECONDS"
          :max="60"
          :step="0.1"
          :precision="1"
          style="width: 180px"
        />
        <span style="margin-left: 8px">{{ t('connection.intervalUnit') }}</span>
      </el-form-item>

      <!-- Auto reconnect -->
      <el-form-item :label="t('connection.autoReconnect')">
        <el-switch v-model="form.autoReconnect" />
      </el-form-item>

      <!-- Parameter selection -->
      <el-form-item :label="t('connection.parameters')">
        <el-select
          v-model="form.parameters"
          multiple
          :placeholder="t('connection.parametersPlaceholder')"
          style="width: 100%"
          clearable
        >
          <el-option
            v-for="param in availableParameters"
            :key="param"
            :label="param"
            :value="param"
          />
        </el-select>
      </el-form-item>

      <!-- Connect / Disconnect buttons -->
      <el-form-item class="connection-actions">
        <el-button
          v-if="canConnect"
          type="primary"
          :icon="Connection"
          :disabled="!form.deviceId"
          @click="handleConnect"
        >
          {{ t('connection.connect') }}
        </el-button>
        <el-button v-else type="danger" :icon="CloseBold" @click="handleDisconnect">
          {{ t('connection.disconnect') }}
        </el-button>
        <el-button v-if="isConnected" :icon="Refresh" @click="handleReconnect">
          {{ t('connection.reconnect') }}
        </el-button>
      </el-form-item>
    </el-form>

    <!-- Why monitoring stopped -->
    <el-alert
      v-if="failureView"
      class="stopped-alert"
      :type="failureView.alertType"
      :title="failureView.title()"
      :description="failureView.advice(connectionConfig?.deviceId ?? '')"
      :closable="false"
      show-icon
    />

    <!-- Connection status info -->
    <el-divider />
    <el-descriptions :column="statusColumns" border size="small">
      <el-descriptions-item :label="t('connection.status')">
        <el-tag :type="statusTag.type">{{ statusTag.text() }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item :label="t('connection.deviceId')">
        {{ connectionConfig?.deviceId || '-' }}
      </el-descriptions-item>
      <el-descriptions-item :label="t('connection.connectionTime')">
        {{ connectionTimeText }}
      </el-descriptions-item>
      <el-descriptions-item :label="t('connection.messagesReceived')">
        {{ stats?.messages_received || 0 }}
      </el-descriptions-item>
    </el-descriptions>

    <!-- Device constraints -->
    <template v-if="form.deviceId && deviceDetails">
      <el-divider content-position="left">
        <span style="font-size: 14px; font-weight: 600">{{
          t('connection.deviceConstraints')
        }}</span>
      </el-divider>
      <div v-if="deviceDetails.constraints && Object.keys(deviceDetails.constraints).length > 0">
        <el-descriptions :column="2" border size="small" v-loading="detailsLoading">
          <el-descriptions-item
            v-for="(constraint, paramName) in deviceDetails.constraints"
            :key="paramName"
            :label="paramName"
          >
            <span v-if="constraint.min !== undefined || constraint.max !== undefined">
              <el-tag type="info" size="small" style="margin-right: 4px">
                {{ t('connection.min') }}: {{ constraint.min ?? t('common.notAvailable') }}
              </el-tag>
              <el-tag type="info" size="small">
                {{ t('connection.max') }}: {{ constraint.max ?? t('common.notAvailable') }}
              </el-tag>
            </span>
            <span v-else>-</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <el-alert v-else type="info" :closable="false" show-icon style="margin-top: 8px">
        {{ t('connection.noConstraints') }}
      </el-alert>
    </template>
  </el-card>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Connection, CloseBold, Refresh } from '@element-plus/icons-vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useWebSocket, type MonitoringFailure } from '@/composables/useWebSocket'
import { useDataStore } from '@/stores/data'

import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useUIStore } from '@/stores/ui'
import type { Device, DeviceDetails } from '@/types'
import type { LiveConnectionState } from '@/services/liveSocket'
import { constraintsApi } from '@/api/constraints'
import { devicesApi } from '@/api/devices'
import { formatLocalizedDateTime } from '@/utils/formatter'

// ==================== Composables ====================
const { t } = useI18n()
const { locale } = storeToRefs(useUIStore())
const { connectionState, isConnected, failure, connectionConfig, stats, connect, disconnect } =
  useWebSocket()
const dataStore = useDataStore()
const { tier } = useBreakpoint()

// ==================== State ====================
// Talos closes a connection that asks for less: min_interval in its
// src/api/websocket/monitoring_config.py.
const MIN_INTERVAL_SECONDS = 0.5

const form = ref({
  deviceId: '',
  interval: 10.0,
  autoReconnect: true,
  parameters: [] as string[],
})

const availableDevices = ref<Device[]>([])
const devicesLoading = ref(false)
const availableParameters = computed(() => {
  const deviceId = form.value.deviceId
  if (!deviceId) return []
  return dataStore.deviceParameters[deviceId] || []
})

// ==================== Connection state ====================
interface StatusTag {
  type: 'success' | 'warning' | 'info' | 'danger'
  text: () => string
}

interface FailureView {
  tag: StatusTag
  alertType: 'warning' | 'error'
  title: () => string
  advice: (device: string) => string
}

const DISCONNECTED_TAG: StatusTag = { type: 'info', text: () => t('connection.disconnected') }
const FAILED_TAG: StatusTag = { type: 'danger', text: () => t('connection.disconnected') }
const OFFLINE_TAG: StatusTag = { type: 'warning', text: () => t('connection.deviceOffline') }

const STATE_TAGS: Record<LiveConnectionState, StatusTag> = {
  idle: DISCONNECTED_TAG,
  connecting: { type: 'warning', text: () => t('connection.connecting') },
  connected: { type: 'success', text: () => t('connection.connected') },
  disconnected: DISCONNECTED_TAG,
  reconnecting: { type: 'warning', text: () => t('connection.reconnecting') },
  failed: FAILED_TAG,
}

const CAN_CONNECT: Record<LiveConnectionState, boolean> = {
  idle: true,
  connecting: false,
  connected: false,
  disconnected: true,
  reconnecting: false,
  failed: true,
}

const FAILURE_VIEWS: Record<MonitoringFailure, FailureView> = {
  deviceOffline: {
    tag: OFFLINE_TAG,
    alertType: 'warning',
    title: () => t('connection.deviceOffline'),
    advice: () => t('connection.stopped.deviceOffline'),
  },
  connectionLost: {
    tag: OFFLINE_TAG,
    alertType: 'warning',
    title: () => t('connection.deviceOffline'),
    advice: () => t('connection.stopped.connectionLost'),
  },
  deviceNotFound: {
    tag: FAILED_TAG,
    alertType: 'error',
    title: () => t('connection.cannotMonitor'),
    advice: (device) => t('connection.stopped.deviceNotFound', { device }),
  },
  noParameters: {
    tag: FAILED_TAG,
    alertType: 'error',
    title: () => t('connection.cannotMonitor'),
    advice: (device) => t('connection.stopped.noParameters', { device }),
  },
  reconnectExhausted: {
    tag: FAILED_TAG,
    alertType: 'error',
    title: () => t('connection.reconnectStopped'),
    advice: () => t('connection.stopped.reconnectExhausted'),
  },
}

// Two columns do not fit a phone beside the longer status texts.
const statusColumns = computed(() => (tier.value === 'xs' ? 1 : 2))
const canConnect = computed(() => CAN_CONNECT[connectionState.value])
const failureView = computed(() => (failure.value ? FAILURE_VIEWS[failure.value] : null))
const statusTag = computed(() => failureView.value?.tag ?? STATE_TAGS[connectionState.value])

// null: not connected. Kept as a Date so the text follows a language switch.
const connectionTime = ref<Date | null>(null)
const connectionTimeText = computed(() =>
  connectionTime.value ? formatLocalizedDateTime(connectionTime.value, locale.value) : '-',
)
watch(isConnected, (connected) => {
  connectionTime.value = connected ? new Date() : null
})

const deviceDetails = ref<DeviceDetails | null>(null)
const detailsLoading = ref(false)

// Talos reports the limits in effect now, and a time window can start or end while this
// page stays open, so the selected device's limits are read again on this interval.
const CONSTRAINTS_REFRESH_INTERVAL_MS = 60_000
let constraintsRefreshTimer: ReturnType<typeof setInterval> | null = null

// ==================== Load device list ====================
const loadDevices = async () => {
  if (availableDevices.value.length > 0) return // Already loaded

  devicesLoading.value = true
  try {
    const response = await devicesApi.list(false)
    availableDevices.value = response.devices || []
    console.log('[ConnectionControl] Loaded devices:', availableDevices.value)
  } catch (error) {
    const err = error as Error
    console.error('[ConnectionControl] Failed to load devices:', err)
    ElMessage.error(t('connection.loadDevicesFailed', { error: err.message }))
  } finally {
    devicesLoading.value = false
  }
}

// ==================== Connection handlers ====================
const RECONNECT_PAUSE_MS = 500
let reconnectPauseTimer: ReturnType<typeof setTimeout> | null = null

function cancelReconnectPause() {
  if (reconnectPauseTimer === null) return
  clearTimeout(reconnectPauseTimer)
  reconnectPauseTimer = null
}

const handleConnect = async () => {
  cancelReconnectPause()
  if (!form.value.deviceId) {
    ElMessage.warning(t('connection.selectDeviceFirst'))
    return
  }

  try {
    await connect({
      mode: 'single',
      deviceId: form.value.deviceId,
      interval: form.value.interval,
      parameters: form.value.parameters.length > 0 ? form.value.parameters : undefined,
      autoReconnect: form.value.autoReconnect,
    })
  } catch (error) {
    const err = error as Error
    ElMessage.error(`${t('connection.connectionFailed')}: ${err.message}`)
  }
}

const handleDisconnect = async () => {
  try {
    await disconnect()
    ElMessage.info(t('connection.disconnectSuccess'))
  } catch (error) {
    const err = error as Error
    ElMessage.error(t('connection.disconnectFailed', { error: err.message }))
  }
}

const handleReconnect = async () => {
  await handleDisconnect()
  cancelReconnectPause()
  reconnectPauseTimer = setTimeout(handleConnect, RECONNECT_PAUSE_MS)
}

const handleDeviceSelect = async (deviceId: string) => {
  if (!deviceId) return

  try {
    const device = await devicesApi.getById(deviceId)
    if (device.available_parameters) {
      dataStore.setDeviceParameters(deviceId, device.available_parameters)
    }
  } catch (error) {
    console.error('Failed to get device parameters:', error)
  }
}

// ==================== Load device constraints ====================
const loadDeviceConstraints = async (deviceId: string) => {
  if (!deviceId) {
    deviceDetails.value = null
    return
  }
  detailsLoading.value = true
  try {
    const details = await constraintsApi.getByDevice(deviceId)
    // A reply for a device that is no longer selected must not replace the current one.
    if (form.value.deviceId !== deviceId) return
    deviceDetails.value = details
    console.log('[ConnectionControl] Loaded device details:', deviceDetails.value)
    console.log('[ConnectionControl] Device constraints:', deviceDetails.value?.constraints)
    console.log(
      '[ConnectionControl] Constraints keys:',
      deviceDetails.value?.constraints ? Object.keys(deviceDetails.value.constraints) : 'null',
    )
  } catch (error) {
    const err = error as Error
    console.error('[ConnectionControl] Failed to load device details:', err)
    console.error('[ConnectionControl] Error details:', err.message)
    // Do not show error message to the user because this is not a critical feature
  } finally {
    detailsLoading.value = false
  }
}

// ==================== Watchers ====================
watch(
  () => form.value.deviceId,
  (newDeviceId) => {
    stopConstraintsRefresh()
    if (newDeviceId) {
      loadDeviceConstraints(newDeviceId)
      startConstraintsRefresh(newDeviceId)
    } else {
      deviceDetails.value = null
    }
  },
)

function startConstraintsRefresh(deviceId: string) {
  constraintsRefreshTimer = setInterval(
    () => loadDeviceConstraints(deviceId),
    CONSTRAINTS_REFRESH_INTERVAL_MS,
  )
}

function stopConstraintsRefresh() {
  if (constraintsRefreshTimer === null) return
  clearInterval(constraintsRefreshTimer)
  constraintsRefreshTimer = null
}

// ==================== Lifecycle ====================
onMounted(() => {
  // Automatically load device list
  loadDevices()
})

onBeforeUnmount(() => {
  stopConstraintsRefresh()
  cancelReconnectPause()
  disconnect()
})
</script>

<style scoped lang="scss">
.connection-control {
  .card-header {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;

    .el-icon {
      font-size: 18px;
    }

    span {
      flex: 1;
    }
  }

  :deep(.el-form-item) {
    margin-bottom: 18px;
  }

  .connection-actions {
    :deep(.el-form-item__content) {
      gap: 8px 12px;
    }

    // The gap spaces the buttons, also when they wrap.
    .el-button + .el-button {
      margin-left: 0;
    }
  }

  :deep(.el-select) {
    width: 100%;
  }
}
</style>
