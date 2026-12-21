<template>
  <span v-if="instance.constraints?.RW_HZ">
    {{ instance.constraints.RW_HZ.min }} ~ {{ instance.constraints.RW_HZ.max }} Hz
  </span>
  <span v-else-if="defaultConstraint">
    {{ defaultConstraint.min }} ~ {{ defaultConstraint.max }} Hz
    <el-tag size="small" type="info" style="margin-left: 4px">default</el-tag>
  </span>
  <span v-else class="text-muted">60 Hz (system)</span>
  <span v-if="timeWindows" class="time-window-tags" data-testid="time-window-tags">
    <el-tag :type="timeWindows.display.tagType" size="small" data-testid="time-windows-tag">
      {{ timeWindowsTagText(timeWindows) }}
    </el-tag>
    <el-tag
      v-if="timeWindows.display.locked"
      type="info"
      size="small"
      data-testid="time-windows-locked-tag"
    >
      {{ t.instanceConfig.timeWindows.lockedTag }}
    </el-tag>
    <el-tag
      v-if="timeWindows.display.tag === 'count' && timeWindows.findings.length > 0"
      type="warning"
      size="small"
      data-testid="time-windows-findings-tag"
    >
      {{
        t.instanceConfig.timeWindows.findingsTag.replace('{n}', String(timeWindows.findings.length))
      }}
    </el-tag>
  </span>
</template>

<script setup lang="ts">
/**
 * An inverter instance's frequency range and its time-window tags, as the
 * instance list shows them: the table's constraint cell at sm and up, and the
 * same field of the instance's card at xs.
 */
import { useI18n } from '@/composables/useI18n'
import type { InstanceConfigInfo } from '@/stores/instance_config'
import type { TimeWindowsView } from '@/utils/time_window_limits'

defineProps<{
  instance: InstanceConfigInfo
  defaultConstraint?: { min: number; max: number }
  /** Time-window limits to tag in the list; null when absent (older Talos) or `none`. */
  timeWindows: TimeWindowsView | null
}>()

const { t } = useI18n()

/** The main tag: the window count, or the unreadable / unrecognised headline. */
const timeWindowsTagText = (view: TimeWindowsView): string => {
  const labels = t.value.instanceConfig.timeWindows
  const tag = view.display.tag
  switch (tag) {
    case 'count':
      return labels.tag.replace('{n}', String(view.windows.length))
    case 'unreadable':
      return labels.unreadableTag
    case 'unrecognised':
      return labels.unrecognisedState
    default: {
      const exhaustive: never = tag
      return exhaustive
    }
  }
}
</script>

<style scoped>
.text-muted {
  color: #909399;
  font-size: 13px;
}
.time-window-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: 4px;
  vertical-align: middle;
}
</style>
