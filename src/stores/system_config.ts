import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'
import {
  systemConfigApi,
  type SystemConfigInfo,
  type SystemConfigUpdateRequest,
} from '@/api/systemConfig'

export const useSystemConfigStore = defineStore('systemConfig', () => {
  const currentConfig = ref<SystemConfigInfo | null>(null)
  const isLoading = ref(false)

  const fetchConfig = async () => {
    isLoading.value = true
    try {
      const response = await systemConfigApi.get()
      currentConfig.value = response.config
    } catch (error) {
      console.error('Failed to fetch system config:', error)
      ElMessage.error(i18n.global.t('systemConfig.loadFailed'))
    } finally {
      isLoading.value = false
    }
  }

  const updateConfig = async (req: SystemConfigUpdateRequest) => {
    try {
      await systemConfigApi.save(req)
      await fetchConfig()
    } catch (error) {
      console.error('Failed to update system config:', error)
      ElMessage.error(i18n.global.t('systemConfig.updateFailed'))
      throw error
    }
  }

  return {
    currentConfig,
    isLoading,
    fetchConfig,
    updateConfig,
  }
})
