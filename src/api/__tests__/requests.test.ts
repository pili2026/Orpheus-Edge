import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import api from '@/api/client'
import { backupsApi } from '@/api/backups'
import { configIoApi } from '@/api/configIo'
import { constraintsApi } from '@/api/constraints'
import { devicesApi } from '@/api/devices'
import { instanceConfigApi } from '@/api/instanceConfig'
import { modbusConfigApi } from '@/api/modbusConfig'
import { modbusDriversApi } from '@/api/modbusDrivers'
import { mqttApi } from '@/api/mqtt'
import { parametersApi } from '@/api/parameters'
import { pinMappingApi } from '@/api/pinMapping'
import { provisionApi } from '@/api/provision'
import { systemConfigApi } from '@/api/systemConfig'
import { wifiApi } from '@/api/wifi'

// What each endpoint sends: method, full URL, timeout and body. The real client runs; only its
// adapter is replaced. Timeout 0 means no limit, which is deliberate for the writes that have
// it: a write that timed out may still have been applied.

const sent: InternalAxiosRequestConfig[] = []
const originalAdapter = api.defaults.adapter

beforeAll(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  api.defaults.adapter = async (config) => {
    sent.push(config)
    return { data: { status: 'success' }, status: 200, statusText: '', headers: {}, config }
  }
})
afterAll(() => {
  api.defaults.adapter = originalAdapter
  vi.restoreAllMocks()
})
beforeEach(() => {
  sent.length = 0
})

const onlyRequest = (): InternalAxiosRequestConfig => {
  expect(sent).toHaveLength(1)
  return sent[0]!
}

const BUS = { port: '/dev/ttyUSB0', baudrate: 9600, timeout: 1 }
const DEVICE = { model: 'M', type: 'inverter', model_file: 'f', slave_id: 3, bus: 'b', modes: {} }
const WIFI_NETWORK = { ssid: 'a b', security: 'WPA2', psk: 'secret-psk' } as const
const SYSTEM = { monitor_interval_seconds: 1, device_id_series: 2 }

type Row = [request: string, timeout: number, body: unknown, call: () => Promise<unknown>]

const ROWS: Row[] = [
  ['GET /api/devices/?include_status=false', 10000, undefined, () => devicesApi.list()],
  ['GET /api/devices/D1', 10000, undefined, () => devicesApi.getById('D1')],
  [
    'GET /api/devices/D1?include_status=true',
    10000,
    undefined,
    () => devicesApi.getById('D1', { includeStatus: true }),
  ],
  ['POST /api/devices/refresh', 0, undefined, () => devicesApi.refresh()],
  ['GET /api/constraints/D1', 10000, undefined, () => constraintsApi.getByDevice('D1')],
  [
    'POST /api/parameters/read',
    10000,
    { device_id: 'D1', parameter: 'HZ' },
    () => parametersApi.read('D1', 'HZ'),
  ],
  [
    'POST /api/parameters/read-multiple',
    10000,
    { device_id: 'D1', parameters: ['HZ'] },
    () => parametersApi.readMultiple('D1', ['HZ']),
  ],
  [
    'POST /api/parameters/write',
    10000,
    { device_id: 'D1', parameter: 'HZ', value: 5, force: false },
    () => parametersApi.write('D1', 'HZ', 5),
  ],
  ['GET /api/provision/config', 10000, undefined, () => provisionApi.getConfig()],
  [
    'POST /api/provision/config',
    10000,
    { hostname: 'h', reverse_port: 9 },
    () => provisionApi.setConfig('h', 9),
  ],
  ['POST /api/provision/reboot', 10000, undefined, () => provisionApi.reboot()],
  ['POST /api/provision/service/restart', 0, undefined, () => provisionApi.restartService()],
  ['GET /api/provision/config', 2000, undefined, () => provisionApi.probe()],
  ['GET /api/mqtt/config', 10000, undefined, () => mqttApi.getConfig()],
  [
    'PATCH /api/mqtt/config',
    10000,
    { enabled: true },
    () => mqttApi.patchConfig({ enabled: true }),
  ],
  ['GET /api/mqtt/status', 10000, undefined, () => mqttApi.getStatus()],
  ['POST /api/mqtt/restart', 10000, undefined, () => mqttApi.restart()],
  ['POST /api/mqtt/test-orion', 10000, undefined, () => mqttApi.testOrion()],
  ['POST /api/mqtt/register-gateway', 10000, undefined, () => mqttApi.registerGateway()],
  ['GET /api/wifi/interfaces', 15000, undefined, () => wifiApi.listInterfaces()],
  ['GET /api/wifi/status', 15000, undefined, () => wifiApi.status()],
  ['GET /api/wifi/networks', 15000, undefined, () => wifiApi.listConfiguredNetworks()],
  [
    'GET /api/wifi/scan?ifname=wlan0&group_by_ssid=true',
    20000,
    undefined,
    () => wifiApi.scan('wlan0'),
  ],
  ['POST /api/wifi/networks', 45000, WIFI_NETWORK, () => wifiApi.saveNetwork(WIFI_NETWORK)],
  [
    'POST /api/wifi/connect?ifname=wlan0',
    45000,
    WIFI_NETWORK,
    () => wifiApi.connect(WIFI_NETWORK, 'wlan0'),
  ],
  ['DELETE /api/wifi/networks/3?ssid=a+b', 45000, undefined, () => wifiApi.deleteNetwork(3, 'a b')],
  ['GET /api/config/modbus', 10000, undefined, () => modbusConfigApi.get()],
  ['POST /api/config/modbus/buses/b', 0, BUS, () => modbusConfigApi.saveBus('b', BUS)],
  ['DELETE /api/config/modbus/buses/b', 0, undefined, () => modbusConfigApi.deleteBus('b')],
  ['POST /api/config/modbus/devices', 0, DEVICE, () => modbusConfigApi.saveDevice(DEVICE)],
  [
    'DELETE /api/config/modbus/devices/M/3',
    0,
    undefined,
    () => modbusConfigApi.deleteDevice('M', 3),
  ],
  ['GET /api/config/modbus_drivers', 10000, undefined, () => modbusDriversApi.list()],
  ['GET /api/config/modbus_drivers/M', 10000, undefined, () => modbusDriversApi.getByModel('M')],
  ['GET /api/config/instance', 10000, undefined, () => instanceConfigApi.get()],
  [
    'PUT /api/config/instance/M',
    0,
    { config: { instances: {} } },
    () => instanceConfigApi.saveDevice('M', { instances: {} }),
  ],
  [
    'PUT /api/config/instance/M/3',
    0,
    { pins: null },
    () => instanceConfigApi.saveInstance('M', '3', { pins: null }),
  ],
  ['GET /api/config/pin_mapping', 10000, undefined, () => pinMappingApi.list()],
  ['GET /api/config/pin_mapping/M', 10000, undefined, () => pinMappingApi.getByModel('M')],
  [
    'GET /api/config/pin_mapping/M/template',
    10000,
    undefined,
    () => pinMappingApi.getTemplate('M'),
  ],
  ['GET /api/config/system', 10000, undefined, () => systemConfigApi.get()],
  ['POST /api/config/system', 0, SYSTEM, () => systemConfigApi.save(SYSTEM)],
  [
    'GET /api/config/backups/pin_mapping?model=a%2Bb',
    10000,
    undefined,
    () => backupsApi.list('pin_mapping', 'a+b'),
  ],
  [
    'GET /api/config/backups/modbus_device/a%20b.yml',
    10000,
    undefined,
    () => backupsApi.getDetail('modbus_device', 'a b.yml'),
  ],
  [
    'POST /api/config/backups/modbus_device/a%20b.yml/restore',
    0,
    undefined,
    () => backupsApi.restore('modbus_device', 'a b.yml'),
  ],
]

describe('requests', () => {
  it.each(ROWS)('%s, timeout %i', async (request, timeout, body, call) => {
    await call()

    const config = onlyRequest()
    expect(`${config.method!.toUpperCase()} ${api.getUri(config)}`).toBe(request)
    expect(config.timeout).toBe(timeout)
    expect(config.data === undefined ? undefined : JSON.parse(config.data)).toEqual(body)
  })

  it('sends X-User-Email on a Modbus write only when it is given', async () => {
    await modbusConfigApi.saveBus('b', BUS, 'web-user')
    await modbusConfigApi.saveBus('b', BUS)

    expect(sent.map((config) => config.headers.get('X-User-Email'))).toEqual([
      'web-user',
      undefined,
    ])
  })
})

describe('config import and export', () => {
  it('sends the file as multipart, not as JSON', async () => {
    const file = new File(['a: 1'], 'modbus.yml')
    await configIoApi.importFile('modbus_device', file)

    const config = onlyRequest()
    expect(api.getUri(config)).toBe('/api/config/import/modbus_device')
    expect(config.timeout).toBe(0)
    expect(config.data).toBeInstanceOf(FormData)
    expect((config.data as FormData).get('file')).toBe(file)
  })

  it('names the model in the query', async () => {
    await configIoApi.importFile('pin_mapping', new File([''], 'x.yml'), 'M')

    expect(api.getUri(onlyRequest())).toBe('/api/config/import/pin_mapping?model=M')
  })

  it('gives the export link its full path', () => {
    expect(configIoApi.exportUrl('modbus_device')).toBe('/api/config/export/modbus_device')
    expect(configIoApi.exportUrl('pin_mapping', 'M')).toBe('/api/config/export/pin_mapping?model=M')
  })
})
