import { computed, onMounted, onUnmounted, ref, type ComputedRef, type Ref } from 'vue'
import { modbusConfigApi, type ModbusConfig } from '@/api/modbusConfig'
import { resolveDevicePort } from '@/utils/device_serial_port'

/** The model and slave id a device reports, which identify it in the Modbus configuration. */
export interface ReportedDevice {
  model: string
  slaveId?: number
}

/**
 * The serial port the Modbus configuration gives a device; null while it is not known. The
 * configuration is read once per mount, apart from the store of the settings page, whose
 * loading state and error message belong to that page.
 */
export function useConfiguredDevicePort(
  device: Readonly<Ref<ReportedDevice | undefined>>,
): ComputedRef<string | null> {
  const config = ref<ModbusConfig | null>(null)
  let isUnmounted = false

  const loadConfig = async () => {
    try {
      const loaded = await modbusConfigApi.get()
      if (!isUnmounted) config.value = loaded
    } catch {
      // Safe to ignore: the port is extra information on a page that lives from the dashboard
      // stream. Without it the port stays unknown and is shown as such, and the API client has
      // logged the failure.
    }
  }

  onMounted(loadConfig)
  onUnmounted(() => {
    isUnmounted = true
  })

  return computed(() => {
    const reported = device.value
    if (!config.value || !reported) return null
    // Both must match. Talos reports the model its driver file names, so a row edited by hand
    // to another name is not found; the slave id alone could belong to a device on another bus.
    const configured = config.value.devices.find(
      (row) => row.model === reported.model && row.slave_id === reported.slaveId,
    )
    return configured ? resolveDevicePort(configured, config.value.buses) : null
  })
}
