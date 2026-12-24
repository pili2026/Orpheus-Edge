import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import api from '@/api/client'
import { provisionApi } from '@/api/provision'

// The real client; only its adapter is replaced, so both interceptors run.

const originalAdapter = api.defaults.adapter
let logged: ReturnType<typeof vi.spyOn>

const failWith = (status: number | null, data: unknown = {}) => {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const response =
      status === null ? undefined : { status, data, statusText: '', headers: {}, config }
    throw new AxiosError('failed', undefined, config, {}, response)
  }
}

beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  api.defaults.adapter = originalAdapter
  logged.mockRestore()
})

describe('api client', () => {
  it('logs a failed request and rejects with the original error', async () => {
    failWith(404, { message: 'no such device' })

    await expect(api.get('/x')).rejects.toMatchObject({
      response: { status: 404, data: { message: 'no such device' } },
    })
    expect(logged).toHaveBeenCalledTimes(1)
    expect(logged).toHaveBeenCalledWith('Not Found:', 'no such device')
  })

  it('logs a request that got no response', async () => {
    failWith(null)

    await expect(api.get('/x')).rejects.toBeInstanceOf(AxiosError)
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it.each([502, null])('skipErrorLog: rejects and logs nothing (status %s)', async (status) => {
    failWith(status)

    await expect(api.get('/x', { skipErrorLog: true })).rejects.toBeInstanceOf(AxiosError)
    expect(logged).not.toHaveBeenCalled()
  })

  it.each([502, null])('a failed restart poll logs nothing (status %s)', async (status) => {
    failWith(status)

    await expect(provisionApi.probe()).rejects.toBeInstanceOf(AxiosError)
    expect(logged).not.toHaveBeenCalled()
  })
})
