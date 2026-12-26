<template>
  <div class="config-container">
    <!-- Restart Loading Overlay -->
    <el-dialog
      v-model="showRestartingDialog"
      :title="t('config.talos.restartingTitle')"
      width="380px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
      align-center
    >
      <div class="restarting-content">
        <el-icon class="is-loading restarting-icon" :size="56" color="#e6a23c">
          <component :is="RefreshRight" />
        </el-icon>
        <p class="restarting-text">{{ t('config.talos.restartingMessage') }}</p>
        <p class="restarting-subtext">{{ t('config.talos.restartingSubtext') }}</p>
        <el-progress
          :percentage="restartProgress"
          :stroke-width="6"
          :status="restartProgress >= 100 ? 'success' : 'warning'"
          :striped="restartProgress < 100"
          :striped-flow="restartProgress < 100"
          :duration="3"
        />
        <p class="restarting-countdown">
          {{
            restartProgress < 100
              ? t('config.talos.restartingSubtext')
              : t('config.talos.restartSuccess')
          }}
        </p>
      </div>
    </el-dialog>

    <!-- Warning banner -->
    <el-alert
      v-if="restartStore.showBanner"
      type="warning"
      :closable="true"
      show-icon
      class="restart-alert"
      @close="dismissAlert"
    >
      <template #title>{{ t('config.talos.alertTitle') }}</template>
      <template #default>
        <el-button
          type="warning"
          size="small"
          :icon="RefreshRight"
          :loading="isRestarting"
          @click="restartNow"
        >
          {{ t('config.talos.restartService') }}
        </el-button>
      </template>
    </el-alert>

    <!-- Header -->
    <div class="config-header">
      <div class="header-left">
        <h2>{{ t('config.title') }}</h2>
        <el-tag v-if="metadata" type="info" size="small">
          {{ t('config.generation') }}: {{ metadata.generation }}
        </el-tag>
      </div>

      <div class="header-right">
        <el-button
          type="warning"
          :icon="RefreshRight"
          :loading="isRestarting"
          @click="confirmRestart"
        >
          {{ t('config.talos.restartService') }}
        </el-button>

        <el-button :icon="Refresh" :loading="isLoading" @click="handleRefresh">
          {{ t('config.refresh') }}
        </el-button>

        <el-button :icon="Download" @click="handleExport">
          {{ t('config.exportConfig') }}
        </el-button>

        <el-upload
          :show-file-list="false"
          accept=".yml,.yaml"
          :before-upload="handleImport"
          style="display: inline-block"
        >
          <el-button :icon="Upload" :loading="configIOStore.isImporting">
            {{ t('config.importConfig') }}
          </el-button>
        </el-upload>

        <el-button :icon="FolderOpened" @click="showBackupsDialog = true">
          {{ t('config.backups') }}
        </el-button>
      </div>
    </div>

    <!-- Metadata Card -->
    <el-card v-if="metadata" class="metadata-card" shadow="never">
      <template #header>
        <span>{{ t('config.metadata.title') }}</span>
      </template>

      <div class="metadata-grid">
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.generation') }}:</span>
          <span class="value">{{ metadata.generation }}</span>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.source') }}:</span>
          <el-tag :type="getSourceType(metadata.source)" size="small">
            {{ metadata.source }}
          </el-tag>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.lastModified') }}:</span>
          <span class="value">{{ formatTimestamp(metadata.last_modified) }}</span>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.modifiedBy') }}:</span>
          <span class="value">{{ metadata.last_modified_by }}</span>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.checksum') }}:</span>
          <span class="value mono">{{ metadata.checksum.substring(0, 16) }}...</span>
        </div>
      </div>
    </el-card>

    <!-- Tabs -->
    <el-tabs v-model="activeTab" class="config-tabs">
      <!-- Buses Tab -->
      <el-tab-pane :label="t('config.tabs.buses')" name="buses">
        <div class="tab-header">
          <el-button type="primary" :icon="Plus" @click="showBusDialog()">
            {{ t('config.bus.addBus') }}
          </el-button>
        </div>

        <ConfigRecordList
          v-if="isXs"
          :records="busList"
          :record-key="(bus) => bus.name"
          data-testid="bus-records"
        >
          <template #title="{ record }">{{ record.name }}</template>
          <template #fields="{ record }">
            <ConfigRecordField :label="t('config.bus.port')">{{ record.port }}</ConfigRecordField>
            <ConfigRecordField :label="t('config.bus.baudrate')">
              {{ record.baudrate }}
            </ConfigRecordField>
            <ConfigRecordField :label="t('config.bus.timeout')">{{
              record.timeout
            }}</ConfigRecordField>
            <ConfigRecordField :label="t('config.bus.devices')">
              {{ getDeviceCountForBus(record.name) }}
            </ConfigRecordField>
          </template>
          <template #actions="{ record }">
            <el-button size="small" :icon="Edit" @click="showBusDialog(record)">
              {{ t('config.bus.edit') }}
            </el-button>
            <el-popconfirm
              :title="t('config.bus.deleteConfirm')"
              @confirm="handleDeleteBus(record.name)"
            >
              <template #reference>
                <el-button size="small" type="danger" :icon="Delete">
                  {{ t('config.bus.delete') }}
                </el-button>
              </template>
            </el-popconfirm>
          </template>
        </ConfigRecordList>
        <el-table v-else :data="busList" stripe style="width: 100%">
          <el-table-column prop="name" :label="t('config.bus.name')" width="150" />
          <el-table-column prop="port" :label="t('config.bus.port')" width="200" />
          <el-table-column prop="baudrate" :label="t('config.bus.baudrate')" width="120" />
          <el-table-column prop="timeout" :label="t('config.bus.timeout')" width="120" />
          <el-table-column :label="t('config.bus.devices')" width="100">
            <template #default="{ row }">
              {{ getDeviceCountForBus(row.name) }}
            </template>
          </el-table-column>
          <el-table-column :label="t('config.bus.actions')" fixed="right" width="180">
            <template #default="{ row }">
              <el-button size="small" :icon="Edit" @click="showBusDialog(row)">
                {{ t('config.bus.edit') }}
              </el-button>
              <el-popconfirm
                :title="t('config.bus.deleteConfirm')"
                @confirm="handleDeleteBus(row.name)"
              >
                <template #reference>
                  <el-button size="small" type="danger" :icon="Delete">
                    {{ t('config.bus.delete') }}
                  </el-button>
                </template>
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- Devices Tab -->
      <el-tab-pane :label="t('config.tabs.devices')" name="devices">
        <div class="tab-header">
          <el-button type="primary" :icon="Plus" @click="openDeviceDialog()">
            {{ t('config.device.addDevice') }}
          </el-button>
        </div>

        <ConfigRecordList
          v-if="isXs"
          :records="devices"
          :record-key="(device) => `${device.model}:${device.slave_id}`"
          data-testid="device-records"
        >
          <template #title="{ record }">{{ getDeviceDisplayName(record) }}</template>
          <template #fields="{ record }">
            <ConfigRecordField :label="t('config.device.model')">{{
              record.model
            }}</ConfigRecordField>
            <ConfigRecordField :label="t('config.device.type')">
              <el-tag :type="getDeviceTypeColor(record.type)" size="small">
                {{ getDeviceTypeLabel(record.type) }}
              </el-tag>
            </ConfigRecordField>
            <ConfigRecordField :label="t('config.device.slaveId')">
              {{ record.slave_id }}
            </ConfigRecordField>
            <ConfigRecordField :label="t('config.device.bus')">
              {{ getDeviceBusLabel(record) }}
            </ConfigRecordField>
            <ConfigRecordField :label="t('config.device.purpose')">
              {{ getModeString(record.modes, 'purpose') }}
            </ConfigRecordField>
          </template>
          <template #actions="{ record }">
            <el-button size="small" :icon="Edit" @click="openDeviceDialog(record)">
              {{ t('config.bus.edit') }}
            </el-button>
            <el-popconfirm
              :title="t('config.device.deleteConfirm')"
              @confirm="handleDeleteDevice(record.model, record.slave_id)"
            >
              <template #reference>
                <el-button size="small" type="danger" :icon="Delete">
                  {{ t('config.bus.delete') }}
                </el-button>
              </template>
            </el-popconfirm>
          </template>
        </ConfigRecordList>
        <el-table v-else :data="devices" stripe style="width: 100%">
          <el-table-column :label="t('config.device.displayName')" width="220">
            <template #default="{ row }">
              {{ getDeviceDisplayName(row) }}
            </template>
          </el-table-column>
          <el-table-column prop="model" :label="t('config.device.model')" width="160" />
          <el-table-column :label="t('config.device.type')" width="160">
            <template #default="{ row }">
              <el-tag :type="getDeviceTypeColor(row.type)" size="small">
                {{ getDeviceTypeLabel(row.type) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="slave_id" :label="t('config.device.slaveId')" width="100" />
          <el-table-column :label="t('config.device.bus')" width="140">
            <template #default="{ row }">
              {{ getDeviceBusLabel(row) }}
            </template>
          </el-table-column>
          <el-table-column :label="t('config.device.purpose')" width="180">
            <template #default="{ row }">
              {{ getModeString(row.modes, 'purpose') }}
            </template>
          </el-table-column>
          <el-table-column :label="t('config.bus.actions')" fixed="right" width="180">
            <template #default="{ row }">
              <el-button size="small" :icon="Edit" @click="openDeviceDialog(row)">
                {{ t('config.bus.edit') }}
              </el-button>
              <el-popconfirm
                :title="t('config.device.deleteConfirm')"
                @confirm="handleDeleteDevice(row.model, row.slave_id)"
              >
                <template #reference>
                  <el-button size="small" type="danger" :icon="Delete">
                    {{ t('config.bus.delete') }}
                  </el-button>
                </template>
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <!-- Bus Dialog -->
    <el-dialog
      v-model="busDialogVisible"
      :title="busDialogMode === 'create' ? t('config.bus.addBus') : t('config.bus.editBus')"
      width="500px"
    >
      <el-form :model="busForm" :rules="busRules" ref="busFormRef" label-width="120px">
        <el-form-item :label="t('config.bus.name')" prop="name">
          <el-input
            v-model="busForm.name"
            :placeholder="t('config.bus.namePlaceholder')"
            :disabled="busDialogMode === 'edit'"
          />
        </el-form-item>
        <el-form-item :label="t('config.bus.port')" prop="port">
          <el-input v-model="busForm.port" :placeholder="t('config.bus.portPlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('config.bus.baudrate')" prop="baudrate">
          <el-input-number
            v-model="busForm.baudrate"
            :min="BAUDRATE_RANGE.min"
            :max="BAUDRATE_RANGE.max"
            :step="100"
          />
        </el-form-item>
        <el-form-item :label="t('config.bus.timeout')" prop="timeout">
          <el-input-number
            v-model="busForm.timeout"
            :min="BUS_TIMEOUT_RANGE_SEC.min"
            :max="BUS_TIMEOUT_RANGE_SEC.max"
            :step="0.1"
          />
          <div class="form-item-tip">{{ t('config.bus.timeoutHint') }}</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="busDialogVisible = false">{{ t('config.common.cancel') }}</el-button>
        <el-button type="primary" @click="handleSaveBus">{{ t('config.common.save') }}</el-button>
      </template>
    </el-dialog>

    <!-- Device Dialog -->
    <DeviceDialog
      :visible="deviceDialogVisible"
      :device="currentDevice"
      :is-edit="isEditDevice"
      @close="closeDeviceDialog"
      @submit="handleDeviceSubmit"
    />

    <!-- Backup Dialog -->
    <BackupDialog
      :visible="showBackupsDialog"
      config-type="modbus_device"
      @close="showBackupsDialog = false"
      @restored="handleBackupRestored"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import {
  Plus,
  Edit,
  Delete,
  Refresh,
  FolderOpened,
  RefreshRight,
  Download,
  Upload,
} from '@element-plus/icons-vue'
import { ElMessage, type FormInstance } from 'element-plus'
import { useDeviceTypeLabel } from '@/composables/useDeviceTypeLabel'
import { useUIStore } from '@/stores/ui'
import { useConfigStore } from '@/stores/modbus_config'
import type { ModbusBus, ModbusDevice, ModbusDeviceRequest } from '@/api/modbusConfig'
import { useConfigIOStore } from '@/stores/config_io'
import { useInstanceConfigStore } from '@/stores/instance_config'
import DeviceDialog from '@/components/config/DeviceDialog.vue'
import BackupDialog from '@/components/config/BackupDialog.vue'
import ConfigRecordField from '@/components/config/ConfigRecordField.vue'
import ConfigRecordList from '@/components/config/ConfigRecordList.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useTalosRestart } from '@/composables/useTalosRestart'
import { useRestartStore } from '@/stores/restart'
import { formatLocalizedDateTime } from '@/utils/formatter'
import { getDeviceSerialSource } from '@/utils/device_serial_port'

type TagType = 'success' | 'info' | 'warning' | 'danger' | ''

// ===== Stores =====
const { t } = useI18n()
const { getDeviceTypeLabel } = useDeviceTypeLabel()
const { locale } = storeToRefs(useUIStore())
const configStore = useConfigStore()
const configIOStore = useConfigIOStore()
const instanceConfigStore = useInstanceConfigStore()
const restartStore = useRestartStore()
const { metadata, devices, busList, isLoading } = storeToRefs(configStore)

// ===== Layout =====
// xs: the bus and device tables render as cards (ConfigRecordList); sm and up keep the tables.
const { tier } = useBreakpoint()
const isXs = computed(() => tier.value === 'xs')

// ===== Restart (shared) =====
const restartI18n = computed(() => ({
  restartTitle: t('config.talos.restartTitle'),
  confirmRestartMessage: t('config.talos.confirmRestartMessage'),
  confirmText: t('common.confirm'),
  cancelText: t('common.cancel'),
  restartWarning: t('config.talos.restartWarning'),
  restartFailed: t('config.talos.restartFailed'),
  restartSuccess: t('config.talos.restartSuccess'),
  restartingTitle: t('config.talos.restartingTitle'),
  restartingMessage: t('config.talos.restartingMessage'),
  restartingSubtext: t('config.talos.restartingSubtext'),
}))

const {
  isRestarting,
  showRestartingDialog,
  restartProgress,
  confirmRestart,
  restartNow,
  dismissAlert,
} = useTalosRestart(restartI18n, {
  onRestarted: async () => {
    await handleRefresh()
  },
})

// ===== State =====
const activeTab = ref<'buses' | 'devices'>('buses')
const showBackupsDialog = ref(false)

const busDialogVisible = ref(false)
const busDialogMode = ref<'create' | 'edit'>('create')
const busFormRef = ref<FormInstance>()
const busForm = ref({ name: '', port: '', baudrate: 9600, timeout: 1.0 })

const deviceDialogVisible = ref(false)
const currentDevice = ref<ModbusDevice | undefined>(undefined)
const isEditDevice = ref(false)

// The limits follow `ModbusBusCreateRequest` in Talos: a timeout over 0 and up to 2.0 s, and any
// baud rate. A number field changes a stored value outside its limits as soon as it is shown, so
// the baud rate range spans every rate in use. `config.bus.timeoutHint` names the timeout limits.
const BUS_TIMEOUT_RANGE_SEC = { min: 0.1, max: 2 }
const BAUDRATE_RANGE = { min: 300, max: 921600 }

// ===== Validation Rules =====
const busRules = computed(() => ({
  name: [{ required: true, message: t('config.bus.nameRequired') }],
  port: [{ required: true, message: t('config.bus.portRequired') }],
  baudrate: [{ required: true, message: t('config.bus.baudrateRequired') }],
  timeout: [{ required: true, message: t('config.bus.timeoutRequired') }],
}))

// ===== Lifecycle =====
onMounted(() => void handleRefresh())

// ===== General =====
const handleRefresh = async () => {
  await configStore.fetchConfig()
}

// ===== Export / Import =====
const handleExport = () => {
  configIOStore.exportConfig('modbus_device')
}

const handleImport = async (file: File) => {
  try {
    await configIOStore.importConfig('modbus_device', file)
    restartStore.markPending('modbus')
    ElMessage.success(t('config.importSuccess'))
    await handleRefresh()
  } catch {
    ElMessage.error(t('config.importFailed'))
  }
  return false
}

// ===== Backup =====
const handleBackupRestored = async () => {
  restartStore.markPending('modbus')
  await handleRefresh()
}

// ===== Bus =====
const showBusDialog = (bus?: ModbusBus) => {
  if (bus) {
    busDialogMode.value = 'edit'
    busForm.value = { name: bus.name, port: bus.port, baudrate: bus.baudrate, timeout: bus.timeout }
  } else {
    busDialogMode.value = 'create'
    busForm.value = { name: '', port: '', baudrate: 9600, timeout: 1.0 }
  }
  busDialogVisible.value = true
}

const handleSaveBus = async () => {
  if (!busFormRef.value) return
  await busFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return
    try {
      await configStore.createOrUpdateBus(
        busForm.value.name,
        {
          port: busForm.value.port,
          baudrate: busForm.value.baudrate,
          timeout: busForm.value.timeout,
        },
        'web-user',
      )
      busDialogVisible.value = false
      restartStore.markPending('modbus')
    } catch {
      // handled in store
    }
  })
}

const handleDeleteBus = async (name: string) => {
  try {
    await configStore.deleteBus(name, 'web-user')
    restartStore.markPending('modbus')
  } catch {
    // handled in store
  }
}

// ===== Device =====
const openDeviceDialog = (device?: ModbusDevice) => {
  currentDevice.value = device ? { ...device } : undefined
  isEditDevice.value = !!device
  deviceDialogVisible.value = true
}

const closeDeviceDialog = () => {
  deviceDialogVisible.value = false
  currentDevice.value = undefined
  isEditDevice.value = false
}

const handleDeviceSubmit = async (device: ModbusDeviceRequest) => {
  try {
    await configStore.createOrUpdateDevice(device, 'web-user')
    closeDeviceDialog()
    restartStore.markPending('modbus')
  } catch (err: unknown) {
    // Safe to only log: the store has shown the reason, and the dialog stays open.
    console.error('Failed to save device:', err)
  }
}

const handleDeleteDevice = async (model: string, slaveId: number) => {
  try {
    await configStore.deleteDevice(model, slaveId, 'web-user')
    restartStore.markPending('modbus')
    await instanceConfigStore.fetchConfig()
  } catch {
    // handled in store
  }
}

// ===== Helpers =====
const getSourceType = (source: string): TagType => {
  const map: Record<string, TagType> = { manual: 'info', edge: 'success', cloud: 'warning' }
  return map[source] ?? 'info'
}

const formatTimestamp = (ts: string) =>
  ts ? formatLocalizedDateTime(ts, locale.value) : t('common.notAvailable')

const getDeviceCountForBus = (busName: string) =>
  devices.value.filter((d) => d.bus === busName).length

/** The port when the device has its own, else the bus it names; empty when it has neither. */
const getDeviceBusLabel = (device: ModbusDevice): string => {
  const source = getDeviceSerialSource(device)
  if (!source) return ''
  switch (source.kind) {
    case 'port':
      return source.port
    case 'bus':
      return source.busName
    default: {
      const unhandled: never = source
      return unhandled
    }
  }
}

const getDeviceDisplayName = (device: ModbusDevice) => configStore.getDeviceDisplayName(device)

const getModeString = (modes: Record<string, unknown> | undefined, key: string): string => {
  const v = modes?.[key]
  return typeof v === 'string' && v.trim() ? v : '-'
}

const getDeviceTypeColor = (type: string): TagType => {
  const colorMap: Record<string, TagType> = {
    vfd: 'warning',
    inverter: 'warning',
    powerMeter: 'success',
    power_meter: 'success',
    analogInput: 'info',
    analog_input: 'info',
    ai_module: 'info',
    di_module: 'info',
    io_module: '',
    sensor: 'danger',
    panel_meter: 'danger',
    other: 'info',
  }
  return colorMap[type] ?? 'info'
}
</script>

<style scoped>
.form-item-tip {
  /* The whole row, so it starts below the field and not beside it. */
  width: 100%;
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: #909399;
}
.config-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}
.restart-alert {
  margin-bottom: 20px;
}
.restart-alert :deep(.el-alert__content) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.config-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}
.header-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.header-left h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}
.header-right {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
/* The gap spaces the buttons; Element Plus's own margin would indent a wrapped row. */
.header-right .el-button + .el-button {
  margin-left: 0;
}
.metadata-card {
  margin-bottom: 20px;
}
.metadata-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
}
.metadata-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.metadata-item .label {
  font-size: 12px;
  color: #909399;
  font-weight: 500;
}
.metadata-item .value {
  font-size: 14px;
  color: #303133;
}
.metadata-item .value.mono {
  font-family: monospace;
  font-size: 13px;
}
.config-tabs {
  background: #fff;
  padding: 20px;
  border-radius: 8px;
}
.tab-header {
  margin-bottom: 16px;
}
.restarting-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 12px 0 4px;
  text-align: center;
}
.restarting-icon {
  animation: spin 1.2s linear infinite;
}
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
.restarting-text {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.restarting-subtext {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
.restarting-countdown {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
.restarting-content :deep(.el-progress) {
  width: 100%;
}
</style>
