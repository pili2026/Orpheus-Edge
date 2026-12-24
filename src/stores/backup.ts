import { ref } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import i18n from '@/i18n'
import { backupsApi, type BackupDetail, type BackupInfo } from '@/api/backups'
import { isAxiosError } from '@/api/errors'
import type { ConfigType } from '@/types/config'

type ApiErrorBody = {
  detail?: string
}

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (isAxiosError(err)) {
    const data = err.response?.data as ApiErrorBody | undefined
    if (data?.detail && typeof data.detail === 'string') return data.detail
    return fallback
  }
  if (err instanceof Error && err.message) return err.message
  return fallback
}

const normalizeError = (err: unknown, fallback: string): Error => {
  const msg = getErrorMessage(err, fallback)
  return err instanceof Error ? err : new Error(msg)
}

export const useBackupStore = defineStore('backup', () => {
  const backups = ref<BackupInfo[]>([])
  const total = ref(0)
  const currentDetail = ref<BackupDetail | null>(null)

  const isLoading = ref(false)
  const isLoadingDetail = ref(false)

  let detailReqSeq = 0

  const fetchBackups = async (configType: ConfigType, model?: string) => {
    isLoading.value = true
    try {
      const resp = await backupsApi.list(configType, model)
      backups.value = resp.backups
      total.value = resp.total
    } catch (err: unknown) {
      console.error(`Failed to fetch backups for ${configType}:`, err)
      const msg = getErrorMessage(err, i18n.global.t('config.backup.loadListFailed'))
      ElMessage.error(msg)
      throw normalizeError(err, msg)
    } finally {
      isLoading.value = false
    }
  }

  const fetchBackupDetail = async (configType: ConfigType, filename: string, model?: string) => {
    isLoadingDetail.value = true
    const seq = ++detailReqSeq

    try {
      const resp = await backupsApi.getDetail(configType, filename, model)

      if (seq !== detailReqSeq) return

      currentDetail.value = {
        filename: resp.filename,
        metadata: resp.metadata,
        content: resp.content,
      }
    } catch (err: unknown) {
      if (seq !== detailReqSeq) return

      console.error('Failed to fetch backup detail:', err)
      const msg = getErrorMessage(err, i18n.global.t('config.backup.loadContentFailed'))
      ElMessage.error(msg)
      currentDetail.value = null
      throw normalizeError(err, msg)
    } finally {
      if (seq === detailReqSeq) isLoadingDetail.value = false
    }
  }

  const restoreBackup = async (configType: ConfigType, filename: string, model?: string) => {
    isLoading.value = true
    try {
      await backupsApi.restore(configType, filename, model)
      ElMessage.success(i18n.global.t('config.backup.restoreDone'))
      await fetchBackups(configType, model)
    } catch (err: unknown) {
      console.error('Failed to restore backup:', err)
      const msg = getErrorMessage(err, i18n.global.t('config.backup.restoreError'))
      ElMessage.error(msg)
      throw normalizeError(err, msg)
    } finally {
      isLoading.value = false
    }
  }

  const clearDetail = () => {
    currentDetail.value = null
  }

  return {
    backups,
    total,
    currentDetail,
    isLoading,
    isLoadingDetail,
    fetchBackups,
    fetchBackupDetail,
    restoreBackup,
    clearDetail,
  }
})
