import { useI18n } from 'vue-i18n'

/** The name of a device type, the same on every page that shows one. */
export function useDeviceTypeLabel() {
  const { t, te } = useI18n()

  const getDeviceTypeLabel = (type: string): string => {
    // The type comes from Talos; one this build has no name for is shown as sent.
    const key = `config.device.types.${type}`
    return te(key) ? t(key) : type
  }

  return { getDeviceTypeLabel }
}
