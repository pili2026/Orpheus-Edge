<template>
  <el-dialog
    :model-value="visible"
    :title="`${row?.model} — Slave ${row?.slaveId}`"
    width="480px"
    @close="$emit('update:visible', false)"
  >
    <el-alert
      v-if="timeWindows"
      type="info"
      :closable="false"
      show-icon
      class="time-windows-notice"
      data-testid="time-windows-notice"
      :title="tw.managedNotice"
    />

    <el-form :model="form" label-width="140px">
      <el-form-item :label="t.instanceConfig.startupFreq">
        <el-input-number v-model="form.startupFreq" :min="0" :max="120" :step="0.5" />
      </el-form-item>

      <el-form-item :label="t.instanceConfig.autoTurnOn">
        <el-switch v-model="form.autoTurnOn" />
      </el-form-item>

      <el-divider />

      <el-form-item :label="t.instanceConfig.enableConstraint">
        <el-switch v-model="form.enableConstraint" />
      </el-form-item>

      <template v-if="form.enableConstraint">
        <el-form-item :label="t.instanceConfig.minHz">
          <el-input-number v-model="form.minHz" :min="0" :max="120" :step="0.5" />
        </el-form-item>
        <el-form-item :label="t.instanceConfig.maxHz">
          <el-input-number v-model="form.maxHz" :min="0" :max="120" :step="0.5" />
        </el-form-item>
      </template>
    </el-form>

    <!-- Read-only: the windows are edited in cloud Orpheus, never from here. -->
    <template v-if="timeWindows">
      <el-divider />
      <section class="time-windows" data-testid="time-windows">
        <div class="time-windows-title">{{ tw.title }}</div>

        <el-alert
          v-if="timeWindows.state === 'locked'"
          type="warning"
          :closable="false"
          show-icon
          class="time-windows-state"
          data-testid="time-windows-locked"
          :title="tw.locked"
        />

        <el-alert
          v-if="timeWindows.state === 'unreadable' || findings.length > 0"
          :type="timeWindows.state === 'unreadable' ? 'error' : 'warning'"
          :closable="false"
          show-icon
          class="time-windows-state"
          data-testid="time-windows-problem"
          :title="
            timeWindows.state === 'unreadable'
              ? tw.unreadable
              : tw.findings.replace('{n}', String(findings.length))
          "
        >
          <ul v-if="findings.length > 0" class="time-windows-findings">
            <li v-for="(finding, i) in findings" :key="i" data-testid="time-windows-finding">
              {{ finding.field }}: {{ finding.detail }}
            </li>
          </ul>
        </el-alert>

        <ol v-if="windows.length > 0" class="time-windows-list">
          <li v-for="(window, i) in windows" :key="i" data-testid="time-window">
            <div class="time-window-label">{{ tw.window.replace('{n}', String(i + 1)) }}</div>
            <div>
              {{ formatWeekdays(window.weekdays, tw) }}
              {{ window.intervals.map((iv) => formatInterval(iv, tw)).join(tw.listSeparator) }}
            </div>
            <div v-for="(bound, target) in window.constraints" :key="target">
              {{ target }}: {{ formatBoundRange(bound, target === HZ_TARGET ? 'Hz' : undefined) }}
            </div>
          </li>
        </ol>
      </section>
    </template>

    <template #footer>
      <el-button @click="$emit('update:visible', false)">{{ t.common.cancel }}</el-button>
      <el-button type="primary" :loading="isSaving" @click="handleSave">
        {{ t.common.save }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useI18n } from '@/composables/useI18n'
import type {
  InstanceConfigRequest,
  ScheduledConstraintFindingInfo,
  ScheduledConstraintsInfo,
  ScheduledConstraintWindowInfo,
} from '@/stores/instance_config'
import {
  findingsToShow,
  formatBoundRange,
  formatInterval,
  formatWeekdays,
} from '@/utils/time_window_limits'

const props = defineProps<{
  visible: boolean
  row: any
  isSaving: boolean
}>()

const emit = defineEmits<{
  'update:visible': [boolean]
  save: [InstanceConfigRequest]
}>()

const { t } = useI18n()
const tw = computed(() => t.value.instanceConfig.timeWindows)

/** The target the base limits edit here; its range is shown in Hz. */
const HZ_TARGET = 'RW_HZ'

/**
 * The row's time-window limits, or null when there is nothing to show: an older
 * Talos that sends no `scheduled_constraints` (the dialog stays as it was), or
 * `state: none`.
 */
const timeWindows = computed((): ScheduledConstraintsInfo | null => {
  const info: ScheduledConstraintsInfo | undefined = props.row?.instance?.scheduled_constraints
  return info && info.state !== 'none' ? info : null
})

/** `unreadable` sends `windows: null`: no windows are shown, only the problem. */
const windows = computed((): ScheduledConstraintWindowInfo[] => timeWindows.value?.windows ?? [])

/** Locked: the lock notice replaces Talos's `locked_instance` finding. */
const findings = computed((): ScheduledConstraintFindingInfo[] =>
  timeWindows.value ? findingsToShow(timeWindows.value) : [],
)

const form = reactive({
  startupFreq: 50.0,
  autoTurnOn: false,
  enableConstraint: false,
  minHz: 30.0,
  maxHz: 60.0,
})

// Populate form when row changes
watch(
  () => props.row,
  (row) => {
    if (!row) return
    form.startupFreq = row.instance.initialization?.startup_frequency ?? 50.0
    form.autoTurnOn = row.instance.initialization?.auto_turn_on ?? false
    form.enableConstraint = !!row.instance.constraints?.RW_HZ
    form.minHz = row.instance.constraints?.RW_HZ?.min ?? row.defaultConstraint?.min ?? 30.0
    form.maxHz = row.instance.constraints?.RW_HZ?.max ?? row.defaultConstraint?.max ?? 60.0
  },
  { immediate: true },
)

const handleSave = () => {
  const payload: InstanceConfigRequest = {
    initialization: {
      startup_frequency: form.startupFreq,
      auto_turn_on: form.autoTurnOn,
    },
    constraints: form.enableConstraint ? { RW_HZ: { min: form.minHz, max: form.maxHz } } : null,
    use_default_constraints: !form.enableConstraint,
  }
  emit('save', payload)
}
</script>

<style scoped>
.time-windows-notice {
  margin-bottom: 16px;
}
.time-windows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-wrap: anywhere;
}
.time-windows-title {
  font-weight: 600;
}
.time-windows-findings {
  margin: 4px 0 0;
  padding-left: 18px;
}
.time-windows-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.time-window-label {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
