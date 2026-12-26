<template>
  <el-dialog
    :model-value="visible"
    :title="isEdit ? t('config.device.editDevice') : t('config.device.addDevice')"
    width="700px"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" label-position="left">
      <!-- ===== Step 1: Select Type（for filter）===== -->
      <el-form-item :label="t('config.device.selectType')" prop="typeFilter">
        <el-select
          v-model="form.typeFilter"
          :placeholder="t('config.device.selectTypePlaceholder')"
          :disabled="isEdit"
          @change="handleTypeFilterChange"
          style="width: 100%"
          clearable
        >
          <el-option
            v-for="deviceType in availableTypes"
            :key="deviceType.value"
            :label="deviceType.label"
            :value="deviceType.value"
          >
            <div class="type-option">
              <el-tag :type="deviceType.color" size="small">
                {{ deviceType.label }}
              </el-tag>
              <span class="type-count">({{ getDriverCountByType(deviceType.value) }})</span>
            </div>
          </el-option>
        </el-select>
      </el-form-item>

      <!-- ===== Step 2: Select Model ===== -->
      <el-form-item :label="t('config.device.selectModel')" prop="selectedDriver">
        <el-select
          v-model="form.selectedDriver"
          filterable
          :placeholder="t('config.device.selectModelPlaceholder')"
          :disabled="isEdit || (!form.typeFilter && filteredDrivers.length === 0)"
          fit-input-width
          @change="handleDriverChange"
          style="width: 100%"
        >
          <el-option
            v-for="driver in filteredDrivers"
            :key="driver.model"
            :label="driver.model"
            :value="driver.model"
            class="driver-item"
          >
            <div class="driver-option">
              <span class="driver-model">{{ driver.model }}</span>
              <div v-if="driver.description" class="driver-option-desc">
                {{ driver.description }}
              </div>
            </div>
          </el-option>
        </el-select>
        <div v-if="!form.typeFilter" class="form-item-tip">
          {{ t('config.device.selectTypeFirst') }}
        </div>
      </el-form-item>

      <!-- ===== Auto-filled Fields ===== -->
      <el-divider content-position="left">{{ t('config.device.autoFilled') }}</el-divider>

      <el-form-item :label="t('config.device.model')">
        <div class="readonly-value">
          <span v-if="form.model">{{ form.model }}</span>
          <span v-else class="placeholder-text">{{ t('config.device.willAutoFill') }}</span>
        </div>
      </el-form-item>

      <el-form-item :label="t('config.device.type')">
        <el-tag v-if="form.type" :type="getDriverTypeColor(form.type)">
          {{ getDeviceTypeLabel(form.type) }}
        </el-tag>
        <span v-else class="placeholder-text">{{ t('config.device.willAutoFill') }}</span>
      </el-form-item>

      <el-form-item :label="t('config.device.driverFile')">
        <div class="readonly-value">
          <el-icon><Document /></el-icon>
          <span v-if="form.model_file">{{ form.model_file }}</span>
          <span v-else class="placeholder-text">{{ t('config.device.willAutoFill') }}</span>
        </div>
      </el-form-item>

      <!-- ===== Manual Input Fields ===== -->
      <el-divider content-position="left">{{ t('config.device.manualInput') }}</el-divider>

      <!-- Bus Select -->
      <el-form-item :label="t('config.device.bus')" prop="bus">
        <el-select
          v-model="form.bus"
          :disabled="isEdit"
          :placeholder="t('config.device.busRequired')"
          style="width: 100%"
        >
          <el-option
            v-for="bus in availableBuses"
            :key="bus.name"
            :label="`${bus.name} (${bus.port})`"
            :value="bus.name"
          >
            <div class="bus-option">
              <span class="bus-name">{{ bus.name }}</span>
              <span class="bus-port">{{ bus.port }} @ {{ bus.baudrate }} baud</span>
            </div>
          </el-option>
        </el-select>
        <el-alert
          v-if="busNotice"
          :type="busNotice.type"
          :title="busNotice.text"
          :closable="false"
          show-icon
          class="bus-notice"
        />
      </el-form-item>

      <el-form-item :label="t('config.device.slaveId')" prop="slave_id">
        <el-input-number
          v-model="form.slave_id"
          :disabled="isEdit"
          :min="slaveIdRange.min"
          :max="slaveIdRange.max"
          controls-position="right"
          style="width: 200px"
        />
        <div v-if="isEdit" class="form-item-tip">{{ t('config.device.fixedInEdit') }}</div>

        <el-alert v-if="duplicateDevice" type="error" :closable="false" style="margin-top: 8px">
          <template #title>
            <el-icon style="vertical-align: middle"><WarningFilled /></el-icon>
            {{ t('config.device.duplicateSlaveId') }}
          </template>
          <div class="duplicate-detail">
            {{
              t('config.device.duplicateSlaveIdDetail', {
                bus: form.bus,
                slaveId: form.slave_id,
                device: getDeviceDisplayName(duplicateDevice),
              })
            }}
          </div>
        </el-alert>
      </el-form-item>

      <!-- ===== Modes (Optional) ===== -->
      <el-divider content-position="left">
        <el-button text @click="modesExpanded = !modesExpanded" style="font-size: 14px">
          {{ t('config.device.modes.title') }}
          <el-icon style="margin-left: 4px">
            <component :is="modesExpanded ? ArrowUp : ArrowDown" />
          </el-icon>
        </el-button>
      </el-divider>

      <el-collapse-transition>
        <div v-show="modesExpanded" class="modes-section">
          <el-form-item :label="t('config.device.modes.name')">
            <el-input
              v-model="form.modes.name"
              :placeholder="t('config.device.modes.namePlaceholder')"
            />
            <div class="form-item-tip">{{ t('config.device.modes.nameTip') }}</div>
          </el-form-item>

          <el-form-item :label="t('config.device.modes.purpose')">
            <el-input
              v-model="form.modes.purpose"
              :placeholder="t('config.device.modes.purposePlaceholder')"
            />
            <div class="form-item-tip">{{ t('config.device.modes.purposeTip') }}</div>
          </el-form-item>

          <el-form-item :label="t('config.device.modes.customFields')">
            <el-input
              v-model="form.modes.custom"
              type="textarea"
              :rows="3"
              :placeholder="t('config.device.modes.customPlaceholder')"
            />
            <div class="form-item-tip">{{ t('config.device.modes.customTip') }}</div>
          </el-form-item>
        </div>
      </el-collapse-transition>
    </el-form>

    <template #footer>
      <el-button @click="handleClose">{{ t('config.common.cancel') }}</el-button>
      <el-button type="primary" @click="handleSubmit" :disabled="!canSubmit">
        {{ t('config.common.save') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Document, ArrowDown, ArrowUp, WarningFilled } from '@element-plus/icons-vue'
import { useDeviceTypeLabel } from '@/composables/useDeviceTypeLabel'
import { useConfigStore } from '@/stores/modbus_config'
import type { ModbusDevice, ModbusDeviceRequest } from '@/api/modbusConfig'
import { modbusDriversApi } from '@/api/modbusDrivers'
import { matchBusForEdit, resolveDevicePort, type EditBusMatch } from '@/utils/device_serial_port'

// ===== Props & Emits =====
interface Props {
  visible: boolean
  device?: ModbusDevice
  isEdit?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isEdit: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', device: ModbusDeviceRequest): void
}>()

// ===== Stores =====
const { t } = useI18n()
const { getDeviceTypeLabel } = useDeviceTypeLabel()
const configStore = useConfigStore()

// ===== Data =====
const formRef = ref<FormInstance>()
const modesExpanded = ref(false)

const availableDrivers = ref<
  Array<{
    model: string
    type: string
    description: string
    file_path: string
  }>
>([])

const form = ref({
  typeFilter: '',
  selectedDriver: '',
  model: '',
  type: '',
  model_file: '',
  slave_id: 1,
  bus: '',
  modes: {
    name: '',
    purpose: '',
    custom: '',
  },
})

// ===== Computed =====
const availableBuses = computed(() => configStore.busList)

/** The device being edited; null when adding. */
const editedDevice = computed(() => (props.isEdit && props.device ? props.device : null))

// No limits when editing: the field would change a stored value outside them, even when disabled.
const slaveIdRange = computed(() => (props.isEdit ? {} : { min: 1, max: 247 }))

const editBusMatch = computed(() =>
  editedDevice.value ? matchBusForEdit(editedDevice.value, configStore.buses) : null,
)

const busNotice = computed(() => {
  const match = editBusMatch.value
  return match && describeBusMatch(match)
})

const availableTypes = computed(() => {
  const types = [
    { value: 'inverter', label: getDeviceTypeLabel('inverter'), color: 'warning' },
    { value: 'power_meter', label: getDeviceTypeLabel('power_meter'), color: 'success' },
    { value: 'ai_module', label: getDeviceTypeLabel('ai_module'), color: 'info' },
    { value: 'di_module', label: getDeviceTypeLabel('di_module'), color: 'info' },
    { value: 'io_module', label: getDeviceTypeLabel('io_module'), color: '' },
    { value: 'sensor', label: getDeviceTypeLabel('sensor'), color: 'primary' },
    { value: 'panel_meter', label: getDeviceTypeLabel('panel_meter'), color: 'primary' },
    { value: 'flow_meter', label: getDeviceTypeLabel('flow_meter'), color: 'info' },
    { value: 'chiller', label: getDeviceTypeLabel('chiller'), color: 'info' },
    { value: 'other', label: getDeviceTypeLabel('other'), color: 'info' },
  ]
  return types.filter((type) => getDriverCountByType(type.value) > 0)
})

const filteredDrivers = computed(() => {
  if (!form.value.typeFilter) {
    return availableDrivers.value
  }
  return availableDrivers.value.filter((d) => d.type === form.value.typeFilter)
})

const duplicateDevice = computed(() => {
  if (!form.value.bus || !form.value.slave_id) {
    return null
  }

  return configStore.devices.find(
    editedDevice.value ? isDuplicateOfEditedDevice : isDuplicateOfNewDevice,
  )
})

const canSubmit = computed(() => {
  const hasSlaveId = props.isEdit || form.value.slave_id
  return form.value.model && hasSlaveId && form.value.bus && !duplicateDevice.value
})

const getDriverCountByType = (type: string): number => {
  return availableDrivers.value.filter((d) => d.type === type).length
}

const rules = computed<FormRules>(() => ({
  typeFilter: [{ required: true, message: t('config.device.selectTypeRequired') }],
  selectedDriver: [{ required: true, message: t('config.device.selectDriverRequired') }],
  slave_id: [{ required: true, message: t('config.device.slaveIdRequired') }],
  bus: [{ required: true, message: t('config.device.busRequired') }],
}))

// ===== Methods =====

const describeBusMatch = (
  match: EditBusMatch,
): { type: 'info' | 'warning'; text: string } | null => {
  switch (match.kind) {
    case 'named':
      return null
    case 'replacesPort':
      return {
        type: 'info',
        text: t('config.device.usesBusAfterSave', { port: match.port, bus: match.busName }),
      }
    case 'replacesBus':
      return {
        type: 'info',
        text: t('config.device.changesBusAfterSave', { from: match.namedBus, bus: match.busName }),
      }
    case 'noMatch': {
      const { port, baudrate, timeout } = match.settings
      return {
        type: 'warning',
        text: t('config.device.noMatchingBus', { port, baudrate, timeout }),
      }
    }
    case 'unknownBus':
      return { type: 'warning', text: t('config.device.unknownBus', { bus: match.namedBus }) }
    case 'noSerialSettings':
      return { type: 'warning', text: t('config.device.noSerialSettings') }
    default: {
      const unhandled: never = match
      return unhandled
    }
  }
}

/** The bus to save an edited device with; empty when there is none, which keeps Save disabled. */
const getBusForSave = (match: EditBusMatch): string => {
  switch (match.kind) {
    case 'named':
    case 'replacesPort':
    case 'replacesBus':
      return match.busName
    case 'noMatch':
    case 'unknownBus':
    case 'noSerialSettings':
      return ''
    default: {
      const unhandled: never = match
      return unhandled
    }
  }
}

/**
 * Only what Talos itself refuses (create_or_update_device in its src/api/router/modbus_config.py),
 * so a duplicate that already exists does not block other changes.
 */
const isDuplicateOfEditedDevice = (other: ModbusDevice): boolean => {
  const edited = editedDevice.value
  const isItself = other.model === edited?.model && other.slave_id === edited.slave_id
  return !isItself && other.bus === form.value.bus && other.slave_id === form.value.slave_id
}

/** Two devices also clash on one serial line when only one of them names the bus. */
const isDuplicateOfNewDevice = (other: ModbusDevice): boolean => {
  if (other.slave_id !== form.value.slave_id) return false
  if (other.bus === form.value.bus) return true
  const port = configStore.buses[form.value.bus]?.port
  return port !== undefined && resolveDevicePort(other, configStore.buses) === port
}

const fetchDrivers = async () => {
  try {
    const response = await modbusDriversApi.list()
    availableDrivers.value = response.drivers
  } catch (error) {
    console.error('Failed to fetch drivers:', error)
    ElMessage.error(t('config.device.loadDriversFailed'))
  }
}

const handleTypeFilterChange = () => {
  form.value.selectedDriver = ''
  form.value.model = ''
  form.value.type = ''
  form.value.model_file = ''
}

const handleDriverChange = (modelName: string) => {
  const driver = availableDrivers.value.find((d) => d.model === modelName)
  if (driver) {
    form.value.model = driver.model
    form.value.type = driver.type
    form.value.model_file = driver.file_path
    form.value.typeFilter = driver.type
  }
}

const getDriverTypeColor = (type: string): string => {
  const colorMap: Record<string, string> = {
    inverter: 'warning',
    power_meter: 'success',
    ai_module: 'info',
    di_module: 'info',
    io_module: '',
    sensor: 'primary',
    panel_meter: 'primary',
    other: 'info',
  }
  return colorMap[type] || 'info'
}

const getDeviceDisplayName = (device: ModbusDevice): string => {
  return configStore.getDeviceDisplayName(device)
}

const handleSubmit = async () => {
  if (!formRef.value) return

  try {
    await formRef.value.validate()

    if (duplicateDevice.value) {
      ElMessage.error(
        t('config.device.duplicateSlaveIdError', {
          device: getDeviceDisplayName(duplicateDevice.value),
        }),
      )
      return
    }

    const modes: Record<string, any> = {}
    if (form.value.modes.name) modes.name = form.value.modes.name
    if (form.value.modes.purpose) modes.purpose = form.value.modes.purpose

    if (form.value.modes.custom) {
      try {
        const customFields = JSON.parse(form.value.modes.custom)
        Object.assign(modes, customFields)
      } catch (error) {
        ElMessage.error(t('config.device.modes.invalidJson'))
        return
      }
    }

    // Talos finds an edited device by model and slave id: a changed one would add a second device.
    const { model, type, model_file, slave_id } = editedDevice.value ?? form.value

    // Always send `modes`, even when empty. The Talos endpoint only replaces
    // fields the client supplies, so omitting the key when the user clears
    // every mode would leave the stored modes untouched.
    const deviceData: ModbusDeviceRequest = {
      model,
      type,
      model_file,
      slave_id,
      bus: form.value.bus,
      modes,
    }

    emit('submit', deviceData)
  } catch (error) {
    console.error('Form validation failed:', error)
  }
}

const handleClose = () => {
  form.value = {
    typeFilter: '',
    selectedDriver: '',
    model: '',
    type: '',
    model_file: '',
    slave_id: 1,
    bus: '',
    modes: {
      name: '',
      purpose: '',
      custom: '',
    },
  }

  formRef.value?.resetFields()
  emit('close')
}

// Initialize form when editing
watch(
  () => props.device,
  (device) => {
    if (device && props.isEdit) {
      form.value.typeFilter = device.type
      form.value.selectedDriver = device.model
      form.value.model = device.model
      form.value.type = device.type
      form.value.model_file = device.model_file
      form.value.slave_id = device.slave_id
      form.value.bus = getBusForSave(matchBusForEdit(device, configStore.buses))

      if (device.modes) {
        form.value.modes.name = (device.modes as any).name || ''
        form.value.modes.purpose = (device.modes as any).purpose || ''

        const { name, purpose, ...customFields } = device.modes as any
        if (Object.keys(customFields).length > 0) {
          form.value.modes.custom = JSON.stringify(customFields, null, 2)
        }
      }
    }
  },
  { immediate: true },
)

// Fetch drivers on mount
watch(
  () => props.visible,
  (visible) => {
    if (visible) modesExpanded.value = props.isEdit
    if (visible && availableDrivers.value.length === 0) {
      fetchDrivers()
    }
  },
  { immediate: true },
)
</script>

<style scoped>
.type-option {
  display: flex;
  align-items: center;
  gap: 8px;
}

.type-count {
  font-size: 12px;
  color: #909399;
}

.driver-item {
  height: auto;
  line-height: 1.5;
  white-space: normal;
  overflow-wrap: anywhere;
}

.driver-option {
  padding: 4px 0;
}

.driver-model {
  font-weight: 600;
  color: #303133;
}

.driver-option-desc {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.bus-notice {
  margin-top: 8px;
  line-height: 1.5;
  /* A by-id port is one long word, wider than the note on a phone. */
  overflow-wrap: anywhere;
}

.bus-option {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.bus-name {
  font-weight: 500;
}

.bus-port {
  font-size: 12px;
  color: #909399;
}

.modes-section {
  padding: 0 20px;
  background: #f5f7fa;
  border-radius: 4px;
  margin: -10px 0 10px;
}

.form-item-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
  line-height: 1.4;
}

/* Looks like a disabled field, but a long name wraps instead of being cut off. */
.readonly-value {
  display: flex;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 32px;
  padding: 6px 11px;
  border: 1px solid var(--el-disabled-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-disabled-bg-color);
  color: var(--el-disabled-text-color);
  font-size: 14px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.readonly-value .el-icon {
  flex-shrink: 0;
  height: 18px;
}

.placeholder-text {
  color: #c0c4cc;
  font-size: 14px;
}

.duplicate-detail {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.5;
}

:deep(.el-divider__text) {
  background: #fff;
  padding: 0 12px;
  font-weight: 500;
}
</style>
