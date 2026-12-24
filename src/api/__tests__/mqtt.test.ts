import { describe, it, expect, vi } from 'vitest'

vi.mock('@/api/client', () => ({
  default: {
    get: vi.fn(async () => ({ data: { ok: true } })),
    patch: vi.fn(async () => ({ data: { ok: true } })),
    post: vi.fn(async () => ({ data: { ok: true } })),
  },
}))

import api from '@/api/client'
import { mqttApi } from '@/api/mqtt'

describe('mqtt service', () => {
  it('calls mqtt APIs', async () => {
    await mqttApi.getConfig()
    await mqttApi.getStatus()
    await mqttApi.patchConfig({ enabled: true })
    await mqttApi.restart()
    await mqttApi.testOrion()
    await mqttApi.registerGateway()

    expect(api.get).toHaveBeenCalledWith('/mqtt/config')
    expect(api.get).toHaveBeenCalledWith('/mqtt/status')
    expect(api.patch).toHaveBeenCalledWith('/mqtt/config', { enabled: true })
    expect(api.post).toHaveBeenCalledWith('/mqtt/restart')
    expect(api.post).toHaveBeenCalledWith('/mqtt/test-orion')
    expect(api.post).toHaveBeenCalledWith('/mqtt/register-gateway')
  })
})
