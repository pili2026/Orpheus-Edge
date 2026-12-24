import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import ConnectionControl from '@/components/ConnectionControl.vue'
import { installMatchMedia, type MatchMediaStub } from '@/test-utils/matchMedia'
import type { DeviceDetails } from '@/types'

// The monitoring page reads the selected device's limits again every minute, so a time
// window that starts or ends while the page is open shows its limits without a device switch.

const { getAllDevices, getDeviceConstraints } = vi.hoisted(() => ({
  getAllDevices: vi.fn(async () => ({ devices: [] })),
  getDeviceConstraints: vi.fn<(deviceId: string) => Promise<unknown>>(async () => null),
}))

vi.mock('@/api/devices', () => ({ devicesApi: { list: getAllDevices, getById: vi.fn() } }))
vi.mock('@/api/constraints', () => ({ constraintsApi: { getByDevice: getDeviceConstraints } }))
vi.mock('@/composables/useWebSocket', () => ({
  useWebSocket: () => ({
    isConnected: ref(false),
    connectionState: ref('idle'),
    failure: ref(null),
    connectionConfig: ref(null),
    stats: ref({}),
    connect: vi.fn(),
    disconnect: vi.fn(),
  }),
}))

enableAutoUnmount(afterEach)

let media: MatchMediaStub

beforeAll(() => {
  media = installMatchMedia(1366)
})

afterAll(() => {
  media.uninstall()
})

const REFRESH_MS = 60_000

const limits = (deviceId: string, maxHz: number): DeviceDetails => ({
  device_id: deviceId,
  constraints: { RW_HZ: { min: 30, max: maxHz } },
})

const mountControl = () => mount(ConnectionControl, { global: { plugins: [ElementPlus] } })

/** The component keeps the selection in script-setup state; the select itself is Element Plus's. */
const selectDevice = async (wrapper: ReturnType<typeof mountControl>, deviceId: string) => {
  const setupState = wrapper.vm as unknown as { form: { deviceId: string } }
  setupState.form.deviceId = deviceId
  await nextTick()
  await flushPromises()
}

describe('ConnectionControl constraints refresh', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reads the selected device limits again after a minute and shows the new values', async () => {
    getDeviceConstraints.mockResolvedValueOnce(limits('INV_1', 50))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')
    expect(wrapper.text()).toContain('50')

    getDeviceConstraints.mockResolvedValueOnce(limits('INV_1', 45))
    await vi.advanceTimersByTimeAsync(REFRESH_MS)
    await flushPromises()

    expect(getDeviceConstraints).toHaveBeenCalledTimes(2)
    expect(getDeviceConstraints).toHaveBeenLastCalledWith('INV_1')
    expect(wrapper.text()).toContain('45')
    expect(wrapper.text()).not.toContain('50')
  })

  it('does not read before the interval has passed', async () => {
    getDeviceConstraints.mockResolvedValue(limits('INV_1', 50))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')

    await vi.advanceTimersByTimeAsync(REFRESH_MS - 1)

    expect(getDeviceConstraints).toHaveBeenCalledTimes(1)
  })

  it('refreshes only the newly selected device after a switch', async () => {
    getDeviceConstraints.mockImplementation(async (deviceId: string) => limits(deviceId, 50))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')
    await selectDevice(wrapper, 'INV_2')
    getDeviceConstraints.mockClear()

    await vi.advanceTimersByTimeAsync(REFRESH_MS)

    expect(getDeviceConstraints.mock.calls).toEqual([['INV_2']])
  })

  it('stops refreshing when no device is selected', async () => {
    getDeviceConstraints.mockResolvedValue(limits('INV_1', 50))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')
    await selectDevice(wrapper, '')
    getDeviceConstraints.mockClear()

    await vi.advanceTimersByTimeAsync(REFRESH_MS * 2)

    expect(getDeviceConstraints).not.toHaveBeenCalled()
  })

  it('stops refreshing on unmount', async () => {
    getDeviceConstraints.mockResolvedValue(limits('INV_1', 50))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')
    wrapper.unmount()
    getDeviceConstraints.mockClear()

    await vi.advanceTimersByTimeAsync(REFRESH_MS * 2)

    expect(getDeviceConstraints).not.toHaveBeenCalled()
  })

  it('ignores a reply for a device that is no longer selected', async () => {
    let resolveFirst: (details: DeviceDetails) => void = () => undefined
    getDeviceConstraints.mockImplementationOnce(
      () => new Promise((resolve) => (resolveFirst = resolve)),
    )
    getDeviceConstraints.mockResolvedValueOnce(limits('INV_2', 42))
    const wrapper = mountControl()
    await selectDevice(wrapper, 'INV_1')
    await selectDevice(wrapper, 'INV_2')

    resolveFirst(limits('INV_1', 58))
    await flushPromises()

    expect(wrapper.text()).toContain('42')
    expect(wrapper.text()).not.toContain('58')
  })
})
