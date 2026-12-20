<template>
  <el-dialog
    :model-value="visible"
    :title="`${row?.model} — Slave ${row?.slaveId}`"
    width="480px"
    @close="$emit('update:visible', false)"
  >
    <el-alert
      v-if="view"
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

      <el-alert
        v-if="!form.enableConstraint && hintText !== null"
        type="info"
        :closable="false"
        show-icon
        class="constraint-hint"
        data-testid="constraint-hint"
        :title="hintText"
      />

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
    <template v-if="view">
      <el-divider />
      <section class="time-windows" data-testid="time-windows">
        <div class="time-windows-title">{{ tw.title }}</div>

        <el-alert
          v-if="view.display.locked"
          type="warning"
          :closable="false"
          show-icon
          class="time-windows-state"
          data-testid="time-windows-locked"
          :title="tw.locked"
        />

        <el-alert
          v-if="problemTitle !== null"
          :type="view.display.problemType"
          :closable="false"
          show-icon
          class="time-windows-state"
          data-testid="time-windows-problem"
          :title="problemTitle"
        >
          <ul v-if="view.findings.length > 0" class="time-windows-findings">
            <li v-for="(finding, i) in view.findings" :key="i" data-testid="time-windows-finding">
              {{ finding.field }}: {{ finding.detail }}
            </li>
          </ul>
        </el-alert>

        <ol v-if="view.windows.length > 0" class="time-windows-list">
          <li v-for="(window, i) in view.windows" :key="i" data-testid="time-window">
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
import type { InstanceConfigRequest } from '@/stores/instance_config'
import { fallbackHzLimit } from '@/utils/applied_hz_limit'
import {
  formatBoundRange,
  formatInterval,
  formatWeekdays,
  timeWindowsView,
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
 * `state: none`. Unreadable and unrecognised states list no windows.
 */
const view = computed(() => timeWindowsView(props.row?.instance?.scheduled_constraints))

/** The problem alert's headline; null: no alert. Locked: the lock notice stands in for `locked_instance`. */
const problemTitle = computed((): string | null => {
  const v = view.value
  if (!v) return null
  const problem = v.display.problem
  switch (problem) {
    case 'findings':
      return v.findings.length > 0
        ? tw.value.findings.replace('{n}', String(v.findings.length))
        : null
    case 'unreadable':
      return tw.value.unreadable
    case 'unrecognised':
      return tw.value.unrecognisedState
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
})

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

/**
 * With the switch off, the limit that applies once saved: the save clears the
 * instance's own limit and leaves Talos's stored `use_default_constraints` as it is.
 * Null: no row.
 */
const hintText = computed((): string | null => {
  const row = props.row
  if (!row) return null
  const applied = fallbackHzLimit(row.instance?.use_default_constraints, row.defaultConstraint)
  const labels = t.value.instanceConfig
  switch (applied.source) {
    case 'default':
      return labels.constraintHintDefault
        .replace('{min}', String(applied.min))
        .replace('{max}', String(applied.max))
    case 'none':
      return labels.constraintHintNone
    default: {
      const exhaustive: never = applied
      return exhaustive
    }
  }
})

const handleSave = () => {
  // No use_default_constraints: the Edge never sends it, so Talos keeps the stored
  // value (InstanceConfigRequest has no such key).
  const payload: InstanceConfigRequest = {
    initialization: {
      startup_frequency: form.startupFreq,
      auto_turn_on: form.autoTurnOn,
    },
    constraints: form.enableConstraint ? { RW_HZ: { min: form.minHz, max: form.maxHz } } : null,
  }
  emit('save', payload)
}
</script>

<style scoped>
.time-windows-notice {
  margin-bottom: 16px;
}
.constraint-hint {
  margin-bottom: 18px;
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
