import type { ModbusBus, ModbusDevice } from '@/api/modbusConfig'

/** Where a device's serial port comes from; null when it has no port and names no bus. */
export type DeviceSerialSource =
  | { kind: 'port'; port: string }
  | { kind: 'bus'; busName: string }
  | null

/**
 * A device's own port wins over the bus it names, whose settings are then not used.
 * The rule is Talos's: ModbusDeviceFileConfig.resolve_device_bus_settings in its
 * src/core/schema/modbus_device_schema.py.
 */
export function getDeviceSerialSource({
  port,
  bus,
}: Pick<ModbusDevice, 'port' | 'bus'>): DeviceSerialSource {
  if (port) return { kind: 'port', port }
  if (bus) return { kind: 'bus', busName: bus }
  return null
}

/** The serial port a device is on; null when the configuration does not tell. */
export function resolveDevicePort(
  device: Pick<ModbusDevice, 'port' | 'bus'>,
  buses: Record<string, ModbusBus>,
): string | null {
  const source = getDeviceSerialSource(device)
  if (!source) return null
  switch (source.kind) {
    case 'port':
      return source.port
    case 'bus':
      return buses[source.busName]?.port ?? null
    default: {
      const unhandled: never = source
      return unhandled
    }
  }
}
