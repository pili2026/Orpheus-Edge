import type { ModbusBus, ModbusBusRequest, ModbusDevice } from '@/api/modbusConfig'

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

type SerialFields = Pick<ModbusDevice, 'port' | 'bus' | 'baudrate' | 'timeout'>

/** What a device gets for a setting it lacks when it has its own port; from the same Talos rule. */
const DEFAULT_BAUDRATE = 9600
const DEFAULT_TIMEOUT_S = 1

/**
 * The port, baud rate and timeout Talos settles on for a device; null when it finds no port. The
 * rule is the one getDeviceSerialSource names, which treats a 0 differently in its two branches:
 * with its own port only a missing value is "not set", on a bus a 0 is "not set" too.
 */
export function resolveSerialSettings(
  device: SerialFields,
  buses: Record<string, ModbusBus>,
): ModbusBusRequest | null {
  const source = getDeviceSerialSource(device)
  if (!source) return null
  switch (source.kind) {
    case 'port':
      return {
        port: source.port,
        baudrate: device.baudrate ?? DEFAULT_BAUDRATE,
        timeout: device.timeout ?? DEFAULT_TIMEOUT_S,
      }
    case 'bus': {
      const bus = buses[source.busName]
      if (!bus) return null
      return {
        port: bus.port,
        baudrate: device.baudrate || bus.baudrate,
        timeout: device.timeout || bus.timeout,
      }
    }
    default: {
      const unhandled: never = source
      return unhandled
    }
  }
}

/** The bus an edited device is saved with, and how that differs from what the device sets now. */
export type EditBusMatch =
  /** The bus the device names. */
  | { kind: 'named'; busName: string }
  /** Another bus, in place of the device's own port. */
  | { kind: 'replacesPort'; busName: string; port: string }
  /** Another bus, in place of the named one and the device's own baud rate or timeout. */
  | { kind: 'replacesBus'; busName: string; namedBus: string }
  | { kind: 'noMatch'; settings: ModbusBusRequest }
  | { kind: 'unknownBus'; namedBus: string }
  | { kind: 'noSerialSettings' }

/**
 * Finds the bus with the settings a device has. Talos stores an edited device with a bus name only,
 * and refuses the edit when that changes the settings (create_or_update_device in its
 * src/api/service/modbus_config_service.py). The named bus wins when several match.
 */
export function matchBusForEdit(
  device: SerialFields,
  buses: Record<string, ModbusBus>,
): EditBusMatch {
  const source = getDeviceSerialSource(device)
  if (source?.kind === 'bus' && !buses[source.busName]) {
    return { kind: 'unknownBus', namedBus: source.busName }
  }
  const settings = resolveSerialSettings(device, buses)
  if (!source || !settings) return { kind: 'noSerialSettings' }

  const matches = Object.keys(buses).filter((name) => hasSettings(buses[name], settings))
  const busName = matches.find((name) => name === device.bus) ?? matches[0]
  if (busName === undefined) return { kind: 'noMatch', settings }
  if (busName === device.bus) return { kind: 'named', busName }

  switch (source.kind) {
    case 'port':
      return { kind: 'replacesPort', busName, port: source.port }
    case 'bus':
      return { kind: 'replacesBus', busName, namedBus: source.busName }
    default: {
      const unhandled: never = source
      return unhandled
    }
  }
}

const hasSettings = (bus: ModbusBus | undefined, settings: ModbusBusRequest): boolean =>
  bus?.port === settings.port &&
  bus.baudrate === settings.baudrate &&
  bus.timeout === settings.timeout
