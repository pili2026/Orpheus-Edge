import { defineStore } from 'pinia'
import { ref } from 'vue'
import { configIoApi } from '@/api/configIo'
import type { ConfigType } from '@/types/config'

export const useConfigIOStore = defineStore('configIO', () => {
  const isImporting = ref(false)

  const exportConfig = (configType: ConfigType, model?: string) => {
    const link = document.createElement('a')
    link.href = configIoApi.exportUrl(configType, model)
    link.click()
  }

  const importConfig = async (
    configType: ConfigType,
    file: File,
    model?: string,
  ): Promise<void> => {
    isImporting.value = true
    try {
      await configIoApi.importFile(configType, file, model)
    } catch (error) {
      console.error('Import failed:', error)
      throw error
    } finally {
      isImporting.value = false
    }
  }

  return { isImporting, exportConfig, importConfig }
})
