<template>
  <el-form :label-width="labelWidth" :label-position="labelPosition" size="default" @submit.prevent>
    <el-form-item :label="t('wifi.addNetwork.ssid')">
      <el-input :model-value="selectedNetwork.ssid" readonly />
    </el-form-item>

    <el-form-item :label="t('wifi.addNetwork.security')">
      <el-input :model-value="String(selectedNetwork.security)" readonly />
    </el-form-item>

    <el-form-item v-if="requiresPsk" :label="t('wifi.password')">
      <el-input
        v-model="connectForm.psk"
        type="password"
        show-password
        clearable
        :placeholder="t('wifi.passwordPlaceholder')"
      />
    </el-form-item>

    <el-form-item :label="t('debugNetwork.saveConfig')">
      <el-switch v-model="connectForm.save_config" />
    </el-form-item>

    <el-collapse v-model="advancedOpen" class="mb-12">
      <el-collapse-item :title="t('debugNetwork.advanced')" name="adv">
        <el-form-item :label="t('wifi.priorityLabel')">
          <el-input-number v-model="connectForm.priority" :min="0" :max="100" :step="1" />
        </el-form-item>

        <el-form-item :label="t('wifi.lockBssid')">
          <el-switch v-model="connectForm.lock_bssid" />
          <div class="muted ml-8" v-if="connectForm.lock_bssid">
            {{ selectedNetwork.bssid ?? t('wifi.bssidUnavailable') }}
          </div>
        </el-form-item>
      </el-collapse-item>
    </el-collapse>

    <el-form-item>
      <el-button
        type="primary"
        :loading="loading"
        :disabled="connectDisabled"
        @click="emit('connect')"
      >
        {{ t('wifi.connect') }}
      </el-button>

      <el-button :disabled="loading" @click="emit('reset')">
        {{ t('common.reset') }}
      </el-button>
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { WiFiNetwork } from '@/services/wifi'

/**
 * The connect form, presentational: the page owns its state, its checks and the
 * confirmation, and renders this form in exactly one place for the current tier.
 */
withDefaults(
  defineProps<{
    selectedNetwork: WiFiNetwork
    requiresPsk: boolean
    loading: boolean
    connectDisabled: boolean
    labelWidth?: string
    labelPosition?: 'left' | 'right' | 'top'
  }>(),
  { labelWidth: '120px', labelPosition: 'right' },
)

const connectForm = defineModel<{
  psk: string
  save_config: boolean
  priority: number | undefined
  lock_bssid: boolean
}>('connectForm', { required: true })
const advancedOpen = defineModel<string[]>('advancedOpen', { required: true })

const emit = defineEmits<{ connect: []; reset: [] }>()

const { t } = useI18n()
</script>

<style scoped>
.muted {
  color: #6b7280;
  font-size: 12px;
}

.mb-12 {
  margin-bottom: 12px;
}
.ml-8 {
  margin-left: 8px;
}
</style>
