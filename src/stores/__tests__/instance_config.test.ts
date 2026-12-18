import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useInstanceConfigStore,
  type InstanceConfigRequest,
  type InstanceConfigResponse,
} from '@/stores/instance_config'
import { scheduledLocked, scheduledNoFindings } from '@/test-utils/scheduledConstraints'

// ==================== The store keeps Talos's time-window limits ====================
//
// Both PUT responses carry `scheduled_constraints` in the GET's shape (Jira AT-853 AC4),
// and the store replaces its config with the response without a refetch. So after a
// save the instance still has its windows, and the list keeps its tag (AT-854 AC4).

const { axiosGet, axiosPut } = vi.hoisted(() => ({
  axiosGet: vi.fn<(url: string) => Promise<{ data: unknown }>>(),
  axiosPut: vi.fn<(url: string, body: unknown) => Promise<{ data: unknown }>>(),
}))
vi.mock('axios', () => ({ default: { get: axiosGet, put: axiosPut } }))
vi.mock('element-plus', () => ({ ElMessage: { error: vi.fn(), success: vi.fn() } }))

/** A Talos response with INV1 slave 1 carrying the given windows. */
const responseWith = (
  scheduled: ReturnType<typeof scheduledLocked>,
  generation: number,
): InstanceConfigResponse => ({
  status: 'ok',
  global_defaults: null,
  devices: {
    INV1: {
      instances: {
        '1': {
          initialization: { startup_frequency: 50, auto_turn_on: false },
          constraints: { RW_HZ: { min: 35, max: 55 } },
          use_default_constraints: false,
          pins: null,
          scheduled_constraints: scheduled,
        },
      },
    },
  },
  generation,
  checksum: `c${generation}`,
  modified_at: null,
})

const windowsOf = (store: ReturnType<typeof useInstanceConfigStore>) =>
  store.config?.devices.INV1?.instances['1']?.scheduled_constraints

describe('instance_config store: scheduled_constraints across a save', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('fetchConfig keeps scheduled_constraints from the GET', async () => {
    axiosGet.mockResolvedValueOnce({ data: responseWith(scheduledNoFindings(), 1) })
    const store = useInstanceConfigStore()

    await store.fetchConfig()

    expect(windowsOf(store)).toEqual(scheduledNoFindings())
  })

  it('updateInstance sends the body as given and takes the PUT response, windows included', async () => {
    axiosGet.mockResolvedValueOnce({ data: responseWith(scheduledNoFindings(), 1) })
    const response = responseWith(scheduledLocked(), 2)
    axiosPut.mockResolvedValueOnce({ data: response })
    const store = useInstanceConfigStore()
    await store.fetchConfig()

    const body: InstanceConfigRequest = {
      initialization: { startup_frequency: 50, auto_turn_on: false },
      constraints: { RW_HZ: { min: 35, max: 55 } },
      use_default_constraints: false,
    }
    await store.updateInstance('INV1', '1', body)

    expect(axiosPut).toHaveBeenCalledTimes(1)
    expect(axiosPut.mock.calls[0]![0]).toBe('/api/config/instance/INV1/1')
    expect(axiosPut.mock.calls[0]![1]).toStrictEqual(body)
    // No refetch: the PUT response is the new config, and its windows are kept.
    expect(axiosGet).toHaveBeenCalledTimes(1)
    expect(store.config).toStrictEqual(response)
    expect(windowsOf(store)).toStrictEqual(scheduledLocked())
  })

  it('updateDevice takes the PUT response, windows included', async () => {
    const response = responseWith(scheduledLocked(), 3)
    axiosPut.mockResolvedValueOnce({ data: response })
    const store = useInstanceConfigStore()

    await store.updateDevice('INV1', { instances: { '1': { pins: null } } })

    expect(store.config).toStrictEqual(response)
    expect(windowsOf(store)).toStrictEqual(scheduledLocked())
  })
})
