import { defineStore } from 'pinia'
import { ref } from 'vue'
import { pinMappingApi, type PinMappingConfig, type PinMappingModelInfo } from '@/api/pinMapping'

export const usePinMappingStore = defineStore('pinMapping', () => {
  const models = ref<PinMappingModelInfo[]>([])
  const currentConfig = ref<PinMappingConfig | null>(null)
  const currentModel = ref<string | null>(null)
  const currentSource = ref<'override' | 'template' | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)

  const fetchModels = async () => {
    isLoading.value = true
    try {
      const data = await pinMappingApi.list()
      models.value = data.models
    } finally {
      isLoading.value = false
    }
  }

  const fetchPinMapping = async (model: string) => {
    isLoading.value = true
    try {
      const data = await pinMappingApi.getByModel(model)
      currentConfig.value = data.config
      currentModel.value = model
      currentSource.value = data.source
    } finally {
      isLoading.value = false
    }
  }

  const fetchTemplate = async (model: string) => {
    isLoading.value = true
    try {
      const { config } = await pinMappingApi.getTemplate(model)
      return config
    } finally {
      isLoading.value = false
    }
  }

  return {
    models,
    currentConfig,
    currentModel,
    currentSource,
    isLoading,
    isSaving,
    fetchModels,
    fetchPinMapping,
    fetchTemplate,
  }
})
