import { describe, expect, it } from 'vitest'
import { matchBusForEdit, resolveSerialSettings } from '@/utils/device_serial_port'

// The settings Talos settles on for a device, and the bus with the same ones.

const PORT = '/dev/ttyUSB0'
const BUSES = {
  rtu0: { name: 'rtu0', port: PORT, baudrate: 9600, timeout: 1 },
  twin: { name: 'twin', port: PORT, baudrate: 9600, timeout: 1 },
  fast: { name: 'fast', port: PORT, baudrate: 19200, timeout: 0.5 },
}
const NONE = { port: null, bus: null, baudrate: null, timeout: null }

describe('resolveSerialSettings', () => {
  it.each([
    [
      'its own port, everything set',
      { ...NONE, port: '/dev/x', baudrate: 4800, timeout: 2 },
      { port: '/dev/x', baudrate: 4800, timeout: 2 },
    ],
    [
      'its own port, missing values: the defaults',
      { ...NONE, port: '/dev/x' },
      { port: '/dev/x', baudrate: 9600, timeout: 1 },
    ],
    [
      'its own port and a bus: the bus is ignored',
      { ...NONE, port: '/dev/x', bus: 'fast' },
      { port: '/dev/x', baudrate: 9600, timeout: 1 },
    ],
    [
      'its own port with 0: kept',
      { ...NONE, port: '/dev/x', baudrate: 0, timeout: 0 },
      { port: '/dev/x', baudrate: 0, timeout: 0 },
    ],
    [
      'a bus only: its settings',
      { ...NONE, bus: 'fast' },
      { port: PORT, baudrate: 19200, timeout: 0.5 },
    ],
    [
      'a bus and own values: the own values win',
      { ...NONE, bus: 'fast', baudrate: 4800, timeout: 2 },
      { port: PORT, baudrate: 4800, timeout: 2 },
    ],
    [
      'a bus with 0: not set',
      { ...NONE, bus: 'fast', baudrate: 0, timeout: 0 },
      { port: PORT, baudrate: 19200, timeout: 0.5 },
    ],
    [
      'an empty port and a bus: not set',
      { ...NONE, port: '', bus: 'fast' },
      { port: PORT, baudrate: 19200, timeout: 0.5 },
    ],
    ['an unknown bus', { ...NONE, bus: 'gone', baudrate: 9600 }, null],
    ['neither', NONE, null],
    ['an empty port and no bus', { ...NONE, port: '' }, null],
  ])('%s', (_, device, settings) => {
    expect(resolveSerialSettings(device, BUSES)).toEqual(settings)
  })
})

describe('matchBusForEdit', () => {
  it.each([
    ['a bus only', { ...NONE, bus: 'fast' }, { kind: 'named', busName: 'fast' }],
    [
      'its own port, missing values',
      { ...NONE, port: PORT },
      { kind: 'replacesPort', busName: 'rtu0', port: PORT },
    ],
    [
      'its own port, where the named bus matches too and wins over the first',
      { ...NONE, port: PORT, bus: 'twin' },
      { kind: 'named', busName: 'twin' },
    ],
    [
      'its own port, where the named bus has other settings',
      { ...NONE, port: PORT, bus: 'fast' },
      { kind: 'replacesPort', busName: 'rtu0', port: PORT },
    ],
    [
      'its own port and an unknown bus: the port decides',
      { ...NONE, port: PORT, bus: 'gone' },
      { kind: 'replacesPort', busName: 'rtu0', port: PORT },
    ],
    [
      'a bus and own values that another bus has',
      { ...NONE, bus: 'rtu0', baudrate: 19200, timeout: 0.5 },
      { kind: 'replacesBus', busName: 'fast', namedBus: 'rtu0' },
    ],
    [
      'a bus and 0 values: still the named bus',
      { ...NONE, bus: 'fast', baudrate: 0, timeout: 0 },
      { kind: 'named', busName: 'fast' },
    ],
    [
      'the port of a bus, with another baud rate',
      { ...NONE, port: PORT, baudrate: 4800 },
      { kind: 'noMatch', settings: { port: PORT, baudrate: 4800, timeout: 1 } },
    ],
    [
      'the port of a bus, with another timeout',
      { ...NONE, port: PORT, timeout: 3 },
      { kind: 'noMatch', settings: { port: PORT, baudrate: 9600, timeout: 3 } },
    ],
    ['an unknown bus', { ...NONE, bus: 'gone' }, { kind: 'unknownBus', namedBus: 'gone' }],
    ['neither', NONE, { kind: 'noSerialSettings' }],
  ])('%s', (_, device, match) => {
    expect(matchBusForEdit(device, BUSES)).toEqual(match)
  })
})
