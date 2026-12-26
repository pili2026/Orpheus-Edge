import { describe, expect, it } from 'vitest'
import { getDeviceSerialSource, resolveDevicePort } from '@/utils/device_serial_port'

const BUSES = { rtu0: { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 } }

describe('the serial port of a device', () => {
  it.each([
    {
      name: 'its own port',
      device: { port: '/dev/ttyUSB1', bus: null },
      source: { kind: 'port', port: '/dev/ttyUSB1' },
      port: '/dev/ttyUSB1',
    },
    {
      name: 'a bus',
      device: { port: null, bus: 'rtu0' },
      source: { kind: 'bus', busName: 'rtu0' },
      port: '/dev/ttyUSB0',
    },
    {
      name: 'both, where its own port wins',
      device: { port: '/dev/ttyUSB1', bus: 'rtu0' },
      source: { kind: 'port', port: '/dev/ttyUSB1' },
      port: '/dev/ttyUSB1',
    },
    { name: 'neither', device: { port: null, bus: null }, source: null, port: null },
    {
      name: 'a bus that is not in the configuration',
      device: { port: null, bus: 'rtu9' },
      source: { kind: 'bus', busName: 'rtu9' },
      port: null,
    },
  ])('$name', ({ device, source, port }) => {
    expect(getDeviceSerialSource(device)).toEqual(source)
    expect(resolveDevicePort(device, BUSES)).toBe(port)
  })
})
