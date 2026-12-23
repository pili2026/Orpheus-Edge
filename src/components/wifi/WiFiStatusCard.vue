<template>
  <el-card class="card wifi-status-card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>{{ t('debugNetwork.wifiStatus.title') }}</span>
        <el-tag class="wifi-status-badge" :type="badgeType" effect="plain" size="small">
          {{ t(`debugNetwork.wifiStatus.badge.${status.verdict}`) }}
        </el-tag>
      </div>
    </template>

    <div class="wifi-status-summary">{{ summary }}</div>

    <ul class="wifi-status-layers">
      <li
        v-for="row in layerRows"
        :key="row.id"
        class="wifi-status-layer"
        :class="`is-${row.state}`"
        :data-layer="row.id"
        :data-state="row.state"
      >
        <el-icon
          class="wifi-status-layer-icon"
          role="img"
          :aria-label="t(`debugNetwork.wifiStatus.layerState.${row.state}`)"
          :title="t(`debugNetwork.wifiStatus.layerState.${row.state}`)"
        >
          <component :is="STATE_ICONS[row.state]" />
        </el-icon>
        <span class="wifi-status-layer-name">{{
          t(`debugNetwork.wifiStatus.layers.${row.id}`)
        }}</span>
        <span v-if="row.detail" class="wifi-status-layer-detail">{{ row.detail }}</span>
      </li>
    </ul>

    <div v-if="nextStep" class="wifi-status-next">{{ nextStep }}</div>
    <div v-if="scanHint" class="wifi-status-scan-hint">{{ scanHint }}</div>

    <el-descriptions
      v-if="details.length"
      class="wifi-status-details"
      :column="detailsColumns"
      border
      size="small"
    >
      <el-descriptions-item v-for="d in details" :key="d.label" :label="d.label">
        {{ d.value }}
      </el-descriptions-item>
    </el-descriptions>
  </el-card>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import {
  CircleCheckFilled,
  CircleCloseFilled,
  QuestionFilled,
  RemoveFilled,
} from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { wifiBadgeType } from '@/components/wifi/wifiStatusBadge'
import type { LayerState, WifiStatus } from '@/utils/wifi_status'

/** Presentational: everything shown comes from `status`, worded in the active locale. */
const props = withDefaults(
  defineProps<{
    status: WifiStatus
    /** Columns of the details table; the page passes 1 on a phone, where two would not fit. */
    detailsColumns?: 1 | 2
  }>(),
  { detailsColumns: 2 },
)

const { t } = useI18n()

const STATE_ICONS: Record<LayerState, Component> = {
  pass: CircleCheckFilled,
  fail: CircleCloseFilled,
  unknown: QuestionFilled,
  skipped: RemoveFilled,
}

const badgeType = computed(() => wifiBadgeType(props.status.verdict))

const summary = computed(() =>
  t(`debugNetwork.wifiStatus.summary.${props.status.summary.key}`, props.status.summary.values),
)

const layerRows = computed(() =>
  (['l1', 'l2', 'l3'] as const).map((id) => {
    const layer = props.status.layers[id]
    return {
      id,
      state: layer.state,
      detail: layer.detail
        ? t(`debugNetwork.wifiStatus.layerDetail.${layer.detail.key}`, layer.detail.values)
        : '',
    }
  }),
)

const nextStep = computed(() => {
  const n = props.status.nextStep
  return n ? t(`debugNetwork.wifiStatus.nextStep.${n.key}`, n.values) : ''
})

const scanHint = computed(() => {
  const h = props.status.scanHint
  return h ? t(`debugNetwork.wifiStatus.scanHint.${h.key}`, h.values) : ''
})

const details = computed(() =>
  props.status.details.map((d) => ({
    label: t(`debugNetwork.wifiStatus.detailLabel.${d.label}`),
    value: 'key' in d ? t(`debugNetwork.wifiStatus.detailValue.${d.key}`, d.values) : d.value,
  })),
)
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.wifi-status-summary {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  /* An SSID is up to 32 characters with no break opportunity; it wraps rather than leaving the card. */
  overflow-wrap: anywhere;
}

.wifi-status-layers {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
}

.wifi-status-layer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 13px;
}

.wifi-status-layer-icon {
  font-size: 16px;
}
.wifi-status-layer.is-pass .wifi-status-layer-icon {
  color: var(--el-color-success);
}
.wifi-status-layer.is-fail .wifi-status-layer-icon {
  color: var(--el-color-danger);
}
.wifi-status-layer.is-unknown .wifi-status-layer-icon,
.wifi-status-layer.is-skipped .wifi-status-layer-icon {
  color: var(--el-color-info);
}
.wifi-status-layer.is-skipped .wifi-status-layer-name {
  color: #9ca3af;
}

.wifi-status-layer-detail {
  color: #6b7280;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.wifi-status-next,
.wifi-status-scan-hint {
  color: #374151;
  font-size: 13px;
  line-height: 1.4;
  margin-bottom: 12px;
}

.wifi-status-scan-hint {
  color: #6b7280;
  font-size: 12px;
}
</style>
