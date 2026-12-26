import type { Page } from '@playwright/test'
import type { ModbusConfig } from '../../src/api/modbusConfig'
import type { InstanceConfigResponse } from '../../src/api/instanceConfig'
import type { PinMappingModelInfo } from '../../src/api/pinMapping'
import { scheduledHasFindings, scheduledLocked } from '../../src/test-utils/scheduledConstraints'

// Settings endpoints that /config/modbus and /config/instance read, for e2e runs without
// a Talos backend. Register them after the blanket 503 stub: Playwright tries the newest
// route first. Values are long where the field can be: a by-id serial port, a named device,
// a DI remark, and instances carrying time-window tags, so a phone card has to wrap them.

/** A by-id serial port path, as udev names a USB adapter: the longest port a bus shows. */
export const LONG_PORT = '/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A10KXYZ1-if00-port0'

export const modbusConfigResponse: ModbusConfig = {
  metadata: {
    generation: 12,
    source: 'edge',
    last_modified: '2026-12-18T09:30:00+08:00',
    last_modified_by: 'web-user',
    checksum: '3f1c9a7be2d04c58a1e6f0b2c9d7e4a1',
    applied_at: null,
    cloud_sync_id: null,
  },
  buses: {
    rtu0: { name: 'rtu0', port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 },
    rtu1: { name: 'rtu1', port: LONG_PORT, baudrate: 115200, timeout: 0.5 },
  },
  devices: [
    {
      model: 'TECO_VFD',
      type: 'inverter',
      model_file: 'driver/teco_vfd.yml',
      slave_id: 2,
      bus: 'rtu0',
      port: null,
      baudrate: null,
      timeout: null,
      modes: { name: 'Cooling tower fan, west', purpose: 'fan' },
    },
    {
      model: 'TECO_VFD',
      type: 'inverter',
      model_file: 'driver/teco_vfd.yml',
      slave_id: 3,
      bus: 'rtu0',
      port: null,
      baudrate: null,
      timeout: null,
      modes: {},
    },
    {
      model: 'IMA_C',
      type: 'ai_module',
      model_file: 'driver/ima_c.yml',
      slave_id: 4,
      bus: 'rtu1',
      port: null,
      baudrate: null,
      timeout: null,
      modes: {},
    },
    {
      model: 'SD400',
      type: 'di_module',
      model_file: 'driver/sd400.yml',
      slave_id: 5,
      bus: 'rtu1',
      port: null,
      baudrate: null,
      timeout: null,
      modes: {},
    },
  ],
}

export const modbusDriversResponse = {
  drivers: [
    { model: 'TECO_VFD', type: 'inverter', available_parameters: ['RW_HZ', 'RW_ON_OFF'] },
    { model: 'IMA_C', type: 'ai_module', available_parameters: ['AIn01', 'AIn02'] },
    { model: 'SD400', type: 'di_module', available_parameters: ['DIn01', 'DIn02'] },
    { model: 'DAE_PM210', type: 'power_meter', available_parameters: [] },
  ],
}

export const instanceConfigResponse: InstanceConfigResponse = {
  status: 'ok',
  global_defaults: null,
  devices: {
    TECO_VFD: {
      default_constraints: { RW_HZ: { min: 30, max: 60 } },
      instances: {
        '2': {
          initialization: { startup_frequency: 45, auto_turn_on: true },
          constraints: { RW_HZ: { min: 35, max: 55 } },
          pins: null,
          scheduled_constraints: scheduledHasFindings(),
        },
        '3': {
          initialization: { startup_frequency: 50, auto_turn_on: false },
          constraints: null,
          pins: null,
          scheduled_constraints: scheduledLocked(),
        },
      },
    },
    IMA_C: {
      instances: {
        '4': {
          initialization: null,
          constraints: null,
          pins: { AIn01: { remark: null }, AIn02: { remark: null } },
        },
      },
    },
    SD400: {
      instances: {
        '5': {
          initialization: null,
          constraints: null,
          pins: {
            DIn01: { remark: 'Cooling tower fan overload trip' },
            DIn02: { remark: 'Emergency stop' },
          },
        },
      },
    },
  },
  generation: 7,
  checksum: '9b2e4d1c7a3f8e60b5c1d2e3f4a5b6c7',
  modified_at: '2026-12-18T09:30:00+08:00',
}

export const pinMappingListResponse: { models: PinMappingModelInfo[] } = {
  models: [
    { model: 'TECO_VFD', has_override: true, source: 'override' },
    { model: 'IMA_C', has_override: false, source: 'template' },
    { model: 'SD400', has_override: false, source: 'template' },
  ],
}

/** GET /api/config/modbus and /api/config/modbus_drivers, which both settings pages read. */
export async function serveModbusConfig(page: Page) {
  await page.route(
    (url) => url.pathname === '/api/config/modbus',
    (route) => route.fulfill({ json: modbusConfigResponse }),
  )
  await page.route(
    (url) => url.pathname === '/api/config/modbus_drivers',
    (route) => route.fulfill({ json: modbusDriversResponse }),
  )
}

/** serveModbusConfig, plus GET /api/config/instance and the pin-mapping model list. */
export async function serveInstanceConfig(page: Page) {
  await serveModbusConfig(page)
  await page.route(
    (url) => url.pathname === '/api/config/instance',
    (route) => route.fulfill({ json: instanceConfigResponse }),
  )
  await page.route(
    (url) => url.pathname === '/api/config/pin_mapping',
    (route) => route.fulfill({ json: pinMappingListResponse }),
  )
}
