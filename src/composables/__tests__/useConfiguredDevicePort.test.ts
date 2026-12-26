import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, type ComputedRef } from 'vue'
import { useConfiguredDevicePort, type ReportedDevice } from '@/composables/useConfiguredDevicePort'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/client', () => ({ default: { get } }))

const row = (model: string, slaveId: number, port: string) => ({
  model,
  type: 'inverter',
  model_file: 'driver/m.yml',
  slave_id: slaveId,
  bus: null,
  port,
  baudrate: 9600,
  timeout: 1,
  modes: {},
})
const configOf = (...devices: ReturnType<typeof row>[]) => ({ data: { buses: {}, devices } })

function mountWith(device: ReportedDevice | undefined) {
  const reported = ref(device)
  let port!: ComputedRef<string | null>
  const wrapper = mount(
    defineComponent({
      setup() {
        port = useConfiguredDevicePort(reported)
        return () => h('div')
      },
    }),
  )
  return { wrapper, reported, port }
}

beforeEach(() => {
  get.mockReset()
})

it('finds the row by model and slave id, with one request however often the device changes', async () => {
  get.mockResolvedValue(
    configOf(row('A', 2, '/dev/a2'), row('A', 3, '/dev/a3'), row('B', 2, '/dev/b2')),
  )
  const { reported, port } = mountWith(undefined)
  await flushPromises()
  expect(port.value).toBeNull()

  reported.value = { model: 'B', slaveId: 2 }
  expect(port.value).toBe('/dev/b2')
  reported.value = { model: 'A', slaveId: 3 }
  expect(port.value).toBe('/dev/a3')
  await flushPromises()
  expect(get.mock.calls.map(([url]) => url)).toEqual(['/config/modbus'])
})

it('does not guess by slave id when the model differs', async () => {
  get.mockResolvedValue(configOf(row('RENAMED', 2, '/dev/a2')))
  const { port } = mountWith({ model: 'A', slaveId: 2 })
  await flushPromises()
  expect(port.value).toBeNull()
})

it('knows no port when the configuration cannot be read', async () => {
  get.mockRejectedValue(new Error('503'))
  const { port } = mountWith({ model: 'A', slaveId: 2 })
  await flushPromises()
  expect(get).toHaveBeenCalledTimes(1)
  expect(port.value).toBeNull()
})

it('ignores an answer that arrives after the page is left', async () => {
  let answer!: (config: ReturnType<typeof configOf>) => void
  get.mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const { wrapper, port } = mountWith({ model: 'A', slaveId: 2 })
  await flushPromises()
  wrapper.unmount()

  answer(configOf(row('A', 2, '/dev/a2')))
  await flushPromises()
  expect(port.value).toBeNull()
})
