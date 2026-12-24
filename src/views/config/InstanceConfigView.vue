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
        <h2>{{ t('instanceConfig.title') }}</h2>
        <el-tag v-if="activeTab === 'instance' && store.config" type="info" size="small">
          {{ t('config.generation') }}: {{ store.config.generation }}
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

        <el-button :icon="Refresh" :loading="isRefreshing" @click="handleRefresh">
          {{ t('config.refresh') }}
        </el-button>

        <!-- 只在 instance tab 顯示 -->
        <el-button v-if="activeTab === 'instance'" :icon="Download" @click="handleExport">
          {{ t('config.exportConfig') }}
        </el-button>

        <el-upload
          v-if="activeTab === 'instance'"
          :show-file-list="false"
          accept=".yml,.yaml"
          :before-upload="handleImport"
          style="display: inline-block"
        >
          <el-button :icon="Upload" :loading="configIOStore.isImporting">
            {{ t('config.importConfig') }}
          </el-button>
        </el-upload>

        <el-button
          v-if="activeTab === 'instance'"
          :icon="FolderOpened"
          @click="showBackupsDialog = true"
        >
          {{ t('config.backups') }}
        </el-button>
      </div>
    </div>

    <!-- Metadata Card (instance tab only) -->
    <el-card v-if="activeTab === 'instance' && store.config" class="metadata-card" shadow="never">
      <template #header>
        <span>{{ t('config.metadata.title') }}</span>
      </template>
      <div class="metadata-grid">
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.generation') }}:</span>
          <span class="value">{{ store.config.generation }}</span>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.lastModified') }}:</span>
          <span class="value">{{ formatTimestamp(store.config.modified_at) }}</span>
        </div>
        <div class="metadata-item">
          <span class="label">{{ t('config.metadata.checksum') }}:</span>
          <span class="value mono">
            {{
              store.config.checksum
                ? store.config.checksum.substring(0, 16) + '...'
                : t('common.notAvailable')
            }}
          </span>
        </div>
      </div>
    </el-card>

    <!-- Tabs -->
    <el-tabs v-model="activeTab" class="instance-tabs" @tab-change="handleTabChange">
      <!-- Tab 1: Instance -->
      <el-tab-pane :label="t('instanceConfig.tabInstance')" name="instance">
        <div v-if="store.isLoading" v-loading="true" style="height: 200px" />

        <template v-else-if="store.config">
          <!-- Inverters -->
          <el-card v-if="inverterEntries.length > 0" class="section-card">
            <template #header>
              <span class="section-title">{{ t('instanceConfig.inverters') }}</span>
            </template>
            <ConfigRecordList
              v-if="isXs"
              :records="inverterEntries"
              :record-key="entryKey"
              data-testid="inverter-records"
            >
              <template #title="{ record }">{{ record.model }}</template>
              <template #fields="{ record }">
                <ConfigRecordField :label="t('instanceConfig.slaveId')">
                  <span v-if="record.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ record.slaveId }}</span>
                </ConfigRecordField>
                <template v-if="!record.isEmpty">
                  <ConfigRecordField :label="t('instanceConfig.startupFreq')">
                    {{ record.instance.initialization?.startup_frequency ?? '—' }}
                  </ConfigRecordField>
                  <ConfigRecordField :label="t('instanceConfig.autoTurnOn')">
                    <el-tag
                      :type="record.instance.initialization?.auto_turn_on ? 'success' : 'info'"
                      size="small"
                    >
                      {{
                        record.instance.initialization?.auto_turn_on
                          ? t('dataDisplay.on')
                          : t('dataDisplay.off')
                      }}
                    </el-tag>
                  </ConfigRecordField>
                  <ConfigRecordField :label="t('instanceConfig.constraint')">
                    <InverterConstraintSummary
                      :applied-limit="record.appliedLimit"
                      :time-windows="record.timeWindows"
                    />
                  </ConfigRecordField>
                </template>
              </template>
              <template #actions="{ record }">
                <el-button
                  v-if="record.isEmpty"
                  size="small"
                  type="primary"
                  :icon="Plus"
                  @click="openAddInstanceDialog(record, 'inverter')"
                >
                  {{ t('instanceConfig.addInstance') }}
                </el-button>
                <el-button v-else size="small" :icon="Edit" @click="openInverterDialog(record)">
                  {{ t('instanceConfig.edit') }}
                </el-button>
              </template>
            </ConfigRecordList>
            <el-table v-else :data="inverterEntries" stripe style="width: 100%">
              <el-table-column prop="model" :label="t('instanceConfig.model')" width="160" />
              <el-table-column :label="t('instanceConfig.slaveId')" width="120">
                <template #default="{ row }">
                  <span v-if="row.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ row.slaveId }}</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('instanceConfig.startupFreq')" width="140">
                <template #default="{ row }">
                  {{ row.isEmpty ? '—' : (row.instance.initialization?.startup_frequency ?? '—') }}
                </template>
              </el-table-column>
              <el-table-column :label="t('instanceConfig.autoTurnOn')" width="110">
                <template #default="{ row }">
                  <el-tag
                    v-if="!row.isEmpty"
                    :type="row.instance.initialization?.auto_turn_on ? 'success' : 'info'"
                    size="small"
                  >
                    {{
                      row.instance.initialization?.auto_turn_on
                        ? t('dataDisplay.on')
                        : t('dataDisplay.off')
                    }}
                  </el-tag>
                  <span v-else class="text-muted">—</span>
                </template>
              </el-table-column>
              <!-- min-width: a phone shows about 150px beside the fixed actions column; the
                   table scrolls rather than squeezing the range and its time-window tags. -->
              <el-table-column :label="t('instanceConfig.constraint')" min-width="150">
                <template #default="{ row }">
                  <InverterConstraintSummary
                    v-if="!row.isEmpty"
                    :applied-limit="row.appliedLimit"
                    :time-windows="row.timeWindows"
                  />
                  <span v-else class="text-muted">—</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('config.bus.actions')" fixed="right" width="160">
                <template #default="{ row }">
                  <el-button
                    v-if="row.isEmpty"
                    size="small"
                    type="primary"
                    :icon="Plus"
                    @click="openAddInstanceDialog(row, 'inverter')"
                  >
                    {{ t('instanceConfig.addInstance') }}
                  </el-button>
                  <el-button v-else size="small" :icon="Edit" @click="openInverterDialog(row)">
                    {{ t('instanceConfig.edit') }}
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-card>

          <!-- AI Modules -->
          <el-card v-if="aiModuleEntries.length > 0" class="section-card">
            <template #header>
              <span class="section-title">{{ t('instanceConfig.aiModules') }}</span>
            </template>
            <ConfigRecordList
              v-if="isXs"
              :records="aiModuleEntries"
              :record-key="entryKey"
              data-testid="ai-module-records"
            >
              <template #title="{ record }">{{ record.model }}</template>
              <template #fields="{ record }">
                <ConfigRecordField :label="t('instanceConfig.slaveId')">
                  <span v-if="record.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ record.slaveId }}</span>
                </ConfigRecordField>
                <ConfigRecordField v-if="!record.isEmpty" :label="t('instanceConfig.pins')">
                  <span v-if="hasPins(record)">{{ pinNamesText(record) }}</span>
                  <span v-else class="text-muted">—</span>
                </ConfigRecordField>
              </template>
              <template #actions="{ record }">
                <el-button
                  v-if="record.isEmpty"
                  size="small"
                  type="primary"
                  :icon="Plus"
                  @click="openAddInstanceDialog(record, 'ai')"
                >
                  {{ t('instanceConfig.addInstance') }}
                </el-button>
                <el-button v-else size="small" :icon="Edit" @click="openPinDialog(record, 'ai')">
                  {{ t('instanceConfig.editPins') }}
                </el-button>
              </template>
            </ConfigRecordList>
            <el-table v-else :data="aiModuleEntries" stripe style="width: 100%">
              <el-table-column prop="model" :label="t('instanceConfig.model')" width="160" />
              <el-table-column :label="t('instanceConfig.slaveId')" width="100">
                <template #default="{ row }">
                  <span v-if="row.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ row.slaveId }}</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('instanceConfig.pins')">
                <template #default="{ row }">
                  <span v-if="row.isEmpty" class="text-muted">—</span>
                  <span v-else-if="hasPins(row)">{{ pinNamesText(row) }}</span>
                  <span v-else class="text-muted">—</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('config.bus.actions')" fixed="right" width="120">
                <template #default="{ row }">
                  <el-button
                    v-if="row.isEmpty"
                    size="small"
                    type="primary"
                    :icon="Plus"
                    @click="openAddInstanceDialog(row, 'ai')"
                  >
                    {{ t('instanceConfig.addInstance') }}
                  </el-button>
                  <el-button v-else size="small" :icon="Edit" @click="openPinDialog(row, 'ai')">
                    {{ t('instanceConfig.editPins') }}
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-card>

          <!-- DI / IO Modules -->
          <el-card v-if="diModuleEntries.length > 0" class="section-card">
            <template #header>
              <span class="section-title">{{ t('instanceConfig.diModules') }}</span>
            </template>
            <ConfigRecordList
              v-if="isXs"
              :records="diModuleEntries"
              :record-key="entryKey"
              data-testid="di-module-records"
            >
              <template #title="{ record }">{{ record.model }}</template>
              <template #fields="{ record }">
                <ConfigRecordField :label="t('instanceConfig.slaveId')">
                  <span v-if="record.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ record.slaveId }}</span>
                </ConfigRecordField>
                <ConfigRecordField v-if="!record.isEmpty" :label="t('instanceConfig.pins')">
                  <span v-if="hasPins(record)">{{ pinRemarksText(record) }}</span>
                  <span v-else class="text-muted">—</span>
                </ConfigRecordField>
              </template>
              <template #actions="{ record }">
                <el-button
                  v-if="record.isEmpty"
                  size="small"
                  type="primary"
                  :icon="Plus"
                  @click="openAddInstanceDialog(record, 'di')"
                >
                  {{ t('instanceConfig.addInstance') }}
                </el-button>
                <el-button v-else size="small" :icon="Edit" @click="openPinDialog(record, 'di')">
                  {{ t('instanceConfig.editPins') }}
                </el-button>
              </template>
            </ConfigRecordList>
            <el-table v-else :data="diModuleEntries" stripe style="width: 100%">
              <el-table-column prop="model" :label="t('instanceConfig.model')" width="160" />
              <el-table-column :label="t('instanceConfig.slaveId')" width="100">
                <template #default="{ row }">
                  <span v-if="row.isEmpty" class="text-muted">{{
                    t('instanceConfig.noInstance')
                  }}</span>
                  <span v-else>{{ row.slaveId }}</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('instanceConfig.pins')">
                <template #default="{ row }">
                  <span v-if="row.isEmpty" class="text-muted">—</span>
                  <span v-else-if="hasPins(row)">{{ pinRemarksText(row) }}</span>
                  <span v-else class="text-muted">—</span>
                </template>
              </el-table-column>
              <el-table-column :label="t('config.bus.actions')" fixed="right" width="120">
                <template #default="{ row }">
                  <el-button
                    v-if="row.isEmpty"
                    size="small"
                    type="primary"
                    :icon="Plus"
                    @click="openAddInstanceDialog(row, 'di')"
                  >
                    {{ t('instanceConfig.addInstance') }}
                  </el-button>
                  <el-button v-else size="small" :icon="Edit" @click="openPinDialog(row, 'di')">
                    {{ t('instanceConfig.editPins') }}
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-card>
        </template>
      </el-tab-pane>

      <!-- Tab 2: Pin Mapping -->
      <el-tab-pane :label="t('instanceConfig.pinMapping.tab')" name="pin_mapping">
        <div v-loading="pinMappingStore.isLoading" style="min-height: 200px">
          <ConfigRecordList
            v-if="isXs"
            :records="pinMappingStore.models"
            :record-key="(model) => model.model"
            data-testid="pin-mapping-records"
          >
            <template #title="{ record }">{{ record.model }}</template>
            <!-- No 描述 field: the table's 描述 falls back to the model, since Talos's model
                 list carries no description, and the card's title already shows the model. -->
            <template #fields="{ record }">
              <ConfigRecordField :label="t('config.metadata.source')">
                <el-tag :type="record.source === 'override' ? 'success' : 'info'" size="small">
                  {{ record.source }}
                </el-tag>
              </ConfigRecordField>
            </template>
            <template #actions="{ record }">
              <el-button size="small" :icon="View" @click="openPinMappingDialog(record.model)">
                {{ t('common.view') }}
              </el-button>
              <el-button
                size="small"
                :icon="Download"
                @click="handleExportPinMapping(record.model)"
              >
                {{ t('config.exportConfig') }}
              </el-button>
              <el-upload
                :show-file-list="false"
                accept=".yml,.yaml"
                :before-upload="(file: File) => handleImportPinMapping(file, record.model)"
                style="display: inline-block"
              >
                <el-button size="small" :icon="Upload" :loading="configIOStore.isImporting">
                  {{ t('config.importConfig') }}
                </el-button>
              </el-upload>
            </template>
          </ConfigRecordList>
          <el-table v-else :data="pinMappingStore.models" stripe style="width: 100%">
            <el-table-column prop="model" :label="t('instanceConfig.model')" width="200" />
            <el-table-column :label="t('config.metadata.source')" width="120">
              <template #default="{ row }">
                <el-tag :type="row.source === 'override' ? 'success' : 'info'" size="small">
                  {{ row.source }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="t('instanceConfig.pinMapping.description')">
              <template #default="{ row }">
                <span class="text-muted">{{ row.description ?? row.model }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="t('config.bus.actions')" fixed="right" width="260">
              <template #default="{ row }">
                <el-button size="small" :icon="View" @click="openPinMappingDialog(row.model)">
                  {{ t('common.view') }}
                </el-button>
                <el-button size="small" :icon="Download" @click="handleExportPinMapping(row.model)">
                  {{ t('config.exportConfig') }}
                </el-button>
                <el-upload
                  :show-file-list="false"
                  accept=".yml,.yaml"
                  :before-upload="(file: File) => handleImportPinMapping(file, row.model)"
                  style="display: inline-block"
                >
                  <el-button size="small" :icon="Upload" :loading="configIOStore.isImporting">
                    {{ t('config.importConfig') }}
                  </el-button>
                </el-upload>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- Add Instance Dialog (only shown when model has multiple slave_ids) -->
    <el-dialog
      v-model="showAddInstanceDialog"
      :title="t('instanceConfig.addInstance')"
      width="360px"
    >
      <el-form :model="addInstanceForm" label-width="100px">
        <el-form-item :label="t('instanceConfig.model')">
          <el-input :value="addInstanceForm.model" disabled />
        </el-form-item>
        <el-form-item :label="t('instanceConfig.slaveId')" required>
          <el-select v-model="addInstanceForm.slaveId" style="width: 120px">
            <el-option
              v-for="sid in addInstanceForm.slaveIds"
              :key="sid"
              :label="sid"
              :value="sid"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddInstanceDialog = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="store.isSaving" @click="handleAddInstance">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- Dialogs -->
    <InverterConstraintDialog
      v-model:visible="showInverterDialog"
      :row="selectedRow"
      :is-saving="store.isSaving"
      @save="handleSaveInverter"
    />

    <PinConfigDialog
      v-model:visible="showPinDialog"
      :row="selectedRow"
      :mode="pinDialogMode"
      :is-saving="store.isSaving"
      @save="handleSavePins"
    />

    <BackupDialog
      :visible="showBackupsDialog"
      :config-type="currentBackupConfigType"
      :model="activeTab === 'pin_mapping' ? (pinMappingStore.currentModel ?? undefined) : undefined"
      @close="showBackupsDialog = false"
      @restored="handleRestored"
    />

    <PinMappingViewDialog
      v-model:visible="showPinMappingViewDialog"
      :model="selectedPinMappingModel"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import {
  Download,
  Edit,
  FolderOpened,
  Plus,
  Refresh,
  RefreshRight,
  Upload,
  View,
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

import BackupDialog from '@/components/config/BackupDialog.vue'
import ConfigRecordField from '@/components/config/ConfigRecordField.vue'
import ConfigRecordList from '@/components/config/ConfigRecordList.vue'
import InverterConstraintDialog from '@/components/config/InverterConstraintDialog.vue'
import InverterConstraintSummary from '@/components/config/InverterConstraintSummary.vue'
import PinConfigDialog from '@/components/config/PinConfigDialog.vue'
import PinMappingViewDialog from '@/components/config/PinMappingViewDialog.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useTalosRestart } from '@/composables/useTalosRestart'
import { useUIStore } from '@/stores/ui'
import { useConfigIOStore } from '@/stores/config_io'
import { useInstanceConfigStore } from '@/stores/instance_config'
import { usePinMappingStore } from '@/stores/pin_mapping'
import { useRestartStore } from '@/stores/restart'
import type { InstanceConfigInfo, InstanceConfigRequest } from '@/api/instanceConfig'
import type { ConfigType } from '@/types/config'
import { appliedHzLimit, type AppliedHzLimit } from '@/utils/applied_hz_limit'
import { formatLocalizedDateTime } from '@/utils/formatter'
import { timeWindowsView, type TimeWindowsView } from '@/utils/time_window_limits'

// ===== Stores =====
const { t } = useI18n()
const { locale } = storeToRefs(useUIStore())
const store = useInstanceConfigStore()
const configIOStore = useConfigIOStore()
const pinMappingStore = usePinMappingStore()
const restartStore = useRestartStore()

// ===== Layout =====
// xs: each table's rows render as cards (ConfigRecordList); sm and up keep the tables.
const { tier } = useBreakpoint()
const isXs = computed(() => tier.value === 'xs')

// ===== Tab =====
const activeTab = ref<'instance' | 'pin_mapping'>('instance')

const currentBackupConfigType = computed<ConfigType>(() =>
  activeTab.value === 'pin_mapping' ? 'pin_mapping' : 'device_instance_config',
)

// ===== Pin Mapping View Dialog =====
const showPinMappingViewDialog = ref(false)
const selectedPinMappingModel = ref('')

// ===== Restart =====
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

// ===== Dialog state =====
const showBackupsDialog = ref(false)
const showInverterDialog = ref(false)
const showPinDialog = ref(false)
const showAddInstanceDialog = ref(false)
const pinDialogMode = ref<'ai' | 'di'>('ai')
const selectedRow = ref<any>(null)
const isRefreshing = ref(false)

const addInstanceForm = ref({
  model: '',
  slaveId: 1,
  type: '' as 'inverter' | 'ai' | 'di',
  slaveIds: [] as number[],
})

// ===== Device entries =====
type DeviceEntry = {
  model: string
  slaveId: string
  instance: InstanceConfigInfo
  defaultConstraint?: { min: number; max: number }
  /** The RW_HZ limit Talos applies; what the list shows. */
  appliedLimit: AppliedHzLimit
  isEmpty: boolean
  /** Time-window limits to tag in the list; null when absent (older Talos) or `none`. */
  timeWindows: TimeWindowsView | null
}

const buildEntries = (models: string[]): DeviceEntry[] => {
  if (!store.config) return []
  const entries: DeviceEntry[] = []
  for (const model of models) {
    const deviceConfig = store.config.devices[model]
    if (!deviceConfig) continue

    if (Object.keys(deviceConfig.instances).length === 0) {
      const instance: InstanceConfigInfo = { initialization: null, constraints: null, pins: null }
      entries.push({
        model,
        slaveId: '—',
        instance,
        defaultConstraint: deviceConfig.default_constraints?.RW_HZ,
        appliedLimit: appliedHzLimit(instance, deviceConfig.default_constraints?.RW_HZ),
        isEmpty: true,
        timeWindows: null,
      })
    } else {
      for (const [slaveId, instance] of Object.entries(deviceConfig.instances)) {
        entries.push({
          model,
          slaveId,
          instance,
          defaultConstraint: deviceConfig.default_constraints?.RW_HZ,
          appliedLimit: appliedHzLimit(instance, deviceConfig.default_constraints?.RW_HZ),
          isEmpty: false,
          timeWindows: timeWindowsView(instance.scheduled_constraints),
        })
      }
    }
  }
  return entries
}

const inverterEntries = computed(() => buildEntries(store.inverterModels))
const aiModuleEntries = computed(() => buildEntries(store.aiModels))
const diModuleEntries = computed(() => buildEntries(store.diModels))

const entryKey = (entry: DeviceEntry) => `${entry.model}:${entry.slaveId}`

const hasPins = (entry: DeviceEntry) => Object.keys(entry.instance.pins ?? {}).length > 0

/** AI module pins as the list shows them: the pin names. */
const pinNamesText = (entry: DeviceEntry) => Object.keys(entry.instance.pins ?? {}).join(', ')

/** DI module pins as the list shows them: each pin with its remark. */
const pinRemarksText = (entry: DeviceEntry) =>
  Object.entries(entry.instance.pins ?? {})
    .map(([pin, pinConfig]) => `${pin}: ${pinConfig.remark ?? '—'}`)
    .join(', ')

// ===== Actions =====
const handleRefresh = async () => {
  isRefreshing.value = true
  try {
    if (activeTab.value === 'instance') {
      await Promise.all([store.fetchConfig(), store.fetchDriverModels()])
    } else {
      await pinMappingStore.fetchModels()
    }
  } finally {
    isRefreshing.value = false
  }
}

const handleTabChange = async (tab: string) => {
  if (tab === 'pin_mapping' && pinMappingStore.models.length === 0) {
    await pinMappingStore.fetchModels()
  }
}

const handleExport = () => {
  configIOStore.exportConfig('device_instance_config')
}

const handleImport = async (file: File) => {
  try {
    await configIOStore.importConfig('device_instance_config', file)
    restartStore.markPending('instance')
    await store.fetchConfig()
    ElMessage.success(t('config.importSuccess'))
  } catch {
    ElMessage.error(t('config.importFailed'))
  }
  return false
}

const handleRestored = async () => {
  showBackupsDialog.value = false
  restartStore.markPending('instance')
  if (activeTab.value === 'pin_mapping') {
    await pinMappingStore.fetchModels()
  } else {
    await store.fetchConfig()
  }
}

const handleExportPinMapping = (model: string) => {
  configIOStore.exportConfig('pin_mapping', model)
}

const handleImportPinMapping = async (file: File, model: string) => {
  try {
    await configIOStore.importConfig('pin_mapping', file, model)
    restartStore.markPending('instance')
    await pinMappingStore.fetchModels()
    ElMessage.success(t('config.importSuccess'))
  } catch {
    ElMessage.error(t('config.importFailed'))
  }
  return false
}

// ===== Add Instance =====
const openAddInstanceDialog = (row: DeviceEntry, type: 'inverter' | 'ai' | 'di') => {
  const driverInfo = store.driverModels.find((m) => m.model === row.model)
  const slaveIds = driverInfo?.slave_ids ?? []

  if (slaveIds.length === 0) {
    ElMessage.warning(t('instanceConfig.slaveIdNotFound'))
    return
  }

  if (slaveIds.length === 1) {
    handleAddInstanceDirect(row.model, slaveIds[0]!, type)
    return
  }

  addInstanceForm.value = { model: row.model, slaveId: slaveIds[0]!, type, slaveIds }
  showAddInstanceDialog.value = true
}

const handleAddInstanceDirect = async (
  model: string,
  slaveId: number,
  type: 'inverter' | 'ai' | 'di',
) => {
  try {
    await store.updateInstance(model, String(slaveId), {
      initialization: null,
      constraints: null,
      pins: null,
    })
    restartStore.markPending('instance')
    await store.fetchConfig()

    // The row as the list builds it from the refetched config, so the dialog sees
    // what Talos stored for the new instance (use_default_constraints included).
    const newRow = buildEntries([model]).find((e) => !e.isEmpty && e.slaveId === String(slaveId))
    if (!newRow) throw new Error(`instance ${model}/${slaveId} missing after refetch`)
    if (type === 'inverter') openInverterDialog(newRow)
    else openPinDialog(newRow, type)
  } catch {
    ElMessage.error(t('instanceConfig.saveFailed'))
  }
}

const handleAddInstance = async () => {
  const { model, slaveId, type } = addInstanceForm.value
  showAddInstanceDialog.value = false
  await handleAddInstanceDirect(model, slaveId, type)
}

// ===== Dialog handlers =====
const openInverterDialog = (row: DeviceEntry) => {
  selectedRow.value = row
  showInverterDialog.value = true
}

const openPinDialog = (row: DeviceEntry, mode: 'ai' | 'di') => {
  selectedRow.value = row
  pinDialogMode.value = mode
  showPinDialog.value = true
}

const openPinMappingDialog = (model: string) => {
  selectedPinMappingModel.value = model
  showPinMappingViewDialog.value = true
}

const handleSaveInverter = async (payload: InstanceConfigRequest) => {
  if (!selectedRow.value) return
  try {
    await store.updateInstance(selectedRow.value.model, selectedRow.value.slaveId, payload)
    ElMessage.success(t('instanceConfig.saveSuccess'))
    showInverterDialog.value = false
    restartStore.markPending('instance')
  } catch {
    ElMessage.error(t('instanceConfig.saveFailed'))
  }
}

const handleSavePins = async (payload: InstanceConfigRequest) => {
  if (!selectedRow.value) return
  try {
    await store.updateInstance(selectedRow.value.model, selectedRow.value.slaveId, payload)
    ElMessage.success(t('instanceConfig.saveSuccess'))
    showPinDialog.value = false
    restartStore.markPending('instance')
  } catch {
    ElMessage.error(t('instanceConfig.saveFailed'))
  }
}

// ===== Helpers =====
const formatTimestamp = (ts: string | null) =>
  ts ? formatLocalizedDateTime(ts, locale.value) : t('common.notAvailable')

// ===== Lifecycle =====
onMounted(async () => {
  await Promise.all([store.fetchConfig(), store.fetchDriverModels()])
})
</script>

<style scoped>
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
.instance-tabs {
  margin-top: 4px;
}
.section-card {
  margin-bottom: 24px;
}
.section-title {
  font-weight: 600;
  font-size: 15px;
}
.text-muted {
  color: #909399;
  font-size: 13px;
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
.restarting-content :deep(.el-progress) {
  width: 100%;
}
</style>
